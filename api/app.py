#!/usr/bin/env python3
"""Guest list for the Mit & Disha invitation (site-3d/).

Every guest gets a short random id, so their link is https://<site>/<id> instead of ?to=Name.
The invitation asks GET /api/guest/<id> for the name while it loads; /admin/ (password
protected) adds, renames and removes guests. Standard library only, so the server needs
nothing installed. Caddy serves the site and passes /api/* to this process.

  python3 app.py serve [--port 8091] [--db guests.db]       run the API
  python3 app.py serve --dev --static ../site-3d             local testing: also serves the site over plain HTTP
  python3 app.py passwd [--db guests.db] [--stdin]           set the admin password (signs everyone out)
"""
import argparse
import getpass
import hashlib
import hmac
import ipaddress
import json
import mimetypes
import re
import secrets
import sqlite3
import sys
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os
import mimetypes


ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'   # no 0/o or 1/i/l, so a link can be read out over the phone
ID_LEN = 6
ID_RE = re.compile(r'[23456789abcdefghjkmnpqrstuvwxyz]{6}')
RESERVED = {'assets', 'robots'}               # real paths on the site
NAME_MAX = 40                                 # what fits on the envelope
SESSION_DAYS = 30
PBKDF2_ROUNDS = 600_000
MAX_BODY = 64 * 1024
# control characters, angle brackets and bidi overrides; ZWJ/ZWNJ stay because Gujarati needs them
JUNK = re.compile('[\x00-\x1f\x7f-\x9f<>‎‏‪-‮⁦-⁩]')

SCHEMA = '''
CREATE TABLE IF NOT EXISTS guests (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  created    INTEGER NOT NULL,
  opens      INTEGER NOT NULL DEFAULT 0,
  first_open INTEGER,
  last_open  INTEGER
);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
'''


class Oops(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


# ---------------------------------------------------------------- storage

def connect(path):
    db = sqlite3.connect(path, timeout=10, isolation_level=None)   # autocommit; batches use BEGIN
    db.row_factory = sqlite3.Row
    return db


def setup(db):
    db.executescript(SCHEMA)
    if not meta_get(db, 'secret'):
        meta_set(db, 'secret', secrets.token_hex(32))


def meta_get(db, k):
    row = db.execute('SELECT v FROM meta WHERE k = ?', (k,)).fetchone()
    return row['v'] if row else None


def meta_set(db, k, v):
    db.execute('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', (k, v))


def clean_name(s):
    if not isinstance(s, str):
        return ''
    return ' '.join(JUNK.sub('', s).split())[:NAME_MAX].strip()


def new_id():
    while True:
        gid = ''.join(secrets.choice(ALPHABET) for _ in range(ID_LEN))
        if gid not in RESERVED:
            return gid


GUEST_COLS = 'id, name, created, opens, first_open, last_open'


# ---------------------------------------------------------------- password and session

def hash_password(pw):
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac('sha256', pw.encode(), salt, PBKDF2_ROUNDS)
    return f'pbkdf2_sha256${PBKDF2_ROUNDS}${salt.hex()}${dk.hex()}'


def check_password(pw, stored):
    try:
        algo, rounds, salt, want = stored.split('$')
        dk = hashlib.pbkdf2_hmac('sha256', pw.encode(), bytes.fromhex(salt), int(rounds))
    except (ValueError, AttributeError):
        return False
    return algo == 'pbkdf2_sha256' and hmac.compare_digest(dk.hex(), want)


def sign(secret, exp):
    return hmac.new(secret.encode(), f'admin:{exp}'.encode(), hashlib.sha256).hexdigest()


def new_token(secret):
    exp = int(time.time()) + SESSION_DAYS * 86400
    return f'{exp}.{sign(secret, exp)}'


def token_ok(secret, token):
    try:
        exp_s, sig = token.split('.', 1)
        exp = int(exp_s)
    except (ValueError, AttributeError):
        return False
    return exp > time.time() and hmac.compare_digest(sig, sign(secret, exp))


class Throttle:
    """At most `per_ip` wrong passwords per address in `window` seconds. There is no overall cap,
    so nobody can lock the couple out by guessing; checks run one at a time instead (see CHECKING)."""

    def __init__(self, per_ip=5, window=900):
        self.per_ip, self.window = per_ip, window
        self.fails = {}
        self.lock = threading.Lock()

    def _prune(self, now):
        for ip in list(self.fails):
            self.fails[ip] = [t for t in self.fails[ip] if now - t < self.window]
            if not self.fails[ip]:
                del self.fails[ip]

    def wait(self, ip):
        """Seconds to wait before this address may try again (0 = go ahead)."""
        now = time.time()
        with self.lock:
            self._prune(now)
            mine = self.fails.get(ip, [])
            if len(mine) >= self.per_ip:
                return int(self.window - (now - mine[-self.per_ip])) + 1
            return 0

    def fail(self, ip):
        with self.lock:
            self.fails.setdefault(ip, []).append(time.time())

    def clear(self, ip):
        with self.lock:
            self.fails.pop(ip, None)


THROTTLE = Throttle()
CHECKING = threading.Lock()   # one slow password check at a time, so a flood of guesses can't eat the CPU


# ---------------------------------------------------------------- HTTP

class Handler(BaseHTTPRequestHandler):
    server_version = 'invite'
    sys_version = ''
    protocol_version = 'HTTP/1.0'   # one request per connection: nothing idle for Caddy to reuse after we time it out
    timeout = 30

    def do_GET(self):
        self.route('GET')

    def do_POST(self):
        self.route('POST')

    def do_PATCH(self):
        self.route('PATCH')

    def do_DELETE(self):
        self.route('DELETE')

    def route(self, method):
        path = urlsplit(self.path).path
        self.raw = b''
        if method != 'GET':
            try:
                n = int(self.headers.get('Content-Length') or 0)
            except ValueError:
                n = -1
            if n < 0 or n > MAX_BODY:
                self.close_connection = True
                return self.reply(413, {'error': 'Too much at once'})
            self.raw = self.rfile.read(n) if n else b''

        if not path.startswith('/api/'):
            if self.server.static and method == 'GET':
                return self.static(path)
            return self.reply(404, {'error': 'Not found'})

        self.db = connect(self.server.db_path)
        try:
            self.api(method, path[len('/api/'):])
        except Oops as e:
            self.reply(e.status, {'error': str(e)})
        except Exception:
            traceback.print_exc()
            self.reply(500, {'error': 'Something went wrong on the server'})
        finally:
            self.db.close()

    def api(self, method, path):
        if method != 'GET' and not self.same_origin():
            raise Oops(403, 'Forbidden')

        m = re.fullmatch(r'guest/([^/]+)', path)
        if m and method == 'GET':
            return self.guest(m[1])
        if path == 'session' and method == 'GET':
            return self.reply(200, {'admin': self.is_admin()})
        if path == 'login' and method == 'POST':
            return self.login()
        if path == 'logout' and method == 'POST':
            return self.reply(200, {'ok': True}, cookies=[self.cookie('', 0)])

        if not self.is_admin():
            raise Oops(401, 'Please sign in again')
        if path == 'guests' and method == 'GET':
            rows = self.db.execute(f'SELECT {GUEST_COLS} FROM guests ORDER BY created DESC, rowid ASC').fetchall()
            return self.reply(200, {'guests': [dict(r) for r in rows]})
        if path == 'guests' and method == 'POST':
            return self.add()
        m = re.fullmatch(r'guests/([^/]+)', path)
        if m and method == 'PATCH':
            return self.rename(m[1])
        if m and method == 'DELETE':
            gone = self.db.execute('DELETE FROM guests WHERE id = ?', (m[1].lower(),)).rowcount
            if not gone:
                raise Oops(404, 'That guest is already gone')
            return self.reply(200, {'ok': True})
        raise Oops(404, 'Not found')

    # -- public: the invitation asks for its guest's name

    def guest(self, gid):
        gid = gid.lower()
        row = self.db.execute('SELECT name FROM guests WHERE id = ?', (gid,)).fetchone() if ID_RE.fullmatch(gid) else None
        if not row:
            raise Oops(404, 'Not found')
        if not self.is_admin():   # your own previews don't count as the guest opening it
            now = int(time.time())
            self.db.execute('UPDATE guests SET opens = opens + 1, last_open = ?, first_open = COALESCE(first_open, ?) WHERE id = ?',
                            (now, now, gid))
        return self.reply(200, {'name': row['name']})

    # -- admin

    def login(self):
        ip = self.client_ip()
        wait = THROTTLE.wait(ip)
        if wait:
            mins = max(1, round(wait / 60))
            return self.reply(429, {'error': f'Too many tries. Please wait {mins} minute{"s" if mins > 1 else ""}.'},
                              headers={'Retry-After': str(wait)})
        stored = meta_get(self.db, 'password')
        if not stored:
            raise Oops(503, 'No password has been set yet (run: app.py passwd)')
        pw = self.body().get('password')
        with CHECKING:
            right = isinstance(pw, str) and 0 < len(pw) <= 200 and check_password(pw, stored)
        if not right:
            THROTTLE.fail(ip)
            raise Oops(401, 'That password didn’t work')
        THROTTLE.clear(ip)
        return self.reply(200, {'ok': True}, cookies=[self.cookie(new_token(meta_get(self.db, 'secret')), SESSION_DAYS * 86400)])

    def add(self):
        names = self.body().get('names')
        if isinstance(names, str):
            names = names.splitlines()
        if not isinstance(names, list):
            raise Oops(400, 'Send a list of names')
        names = [n for n in (clean_name(x) for x in names[:500]) if n]
        if not names:
            raise Oops(400, 'Type at least one name')
        now, added = int(time.time()), []
        self.db.execute('BEGIN IMMEDIATE')
        try:
            for name in names:
                while True:
                    gid = new_id()
                    try:
                        self.db.execute('INSERT INTO guests (id, name, created) VALUES (?, ?, ?)', (gid, name, now))
                        break
                    except sqlite3.IntegrityError:
                        continue
                added.append({'id': gid, 'name': name, 'created': now, 'opens': 0, 'first_open': None, 'last_open': None})
            self.db.execute('COMMIT')
        except BaseException:
            self.db.execute('ROLLBACK')
            raise
        return self.reply(201, {'guests': added})

    def rename(self, gid):
        name = clean_name(self.body().get('name'))
        if not name:
            raise Oops(400, 'The name can’t be empty')
        gid = gid.lower()
        if not self.db.execute('UPDATE guests SET name = ? WHERE id = ?', (name, gid)).rowcount:
            raise Oops(404, 'That guest is gone')
        row = self.db.execute(f'SELECT {GUEST_COLS} FROM guests WHERE id = ?', (gid,)).fetchone()
        return self.reply(200, {'guest': dict(row)})

    # -- helpers

    def body(self):
        try:
            data = json.loads(self.raw or b'{}')
        except ValueError:
            raise Oops(400, 'Bad request')
        if not isinstance(data, dict):
            raise Oops(400, 'Bad request')
        return data

    def same_origin(self):
        """Writes must be JSON from this site's own pages (no forms or other sites)."""
        print('DEBUG', self.headers.get('Origin'), '|', self.headers.get('Host'), '|', self.headers.get('Sec-Fetch-Site'), '|', self.headers.get('Content-Type'), '|', os.environ.get('SITE_HOST'), flush=True)
        if (self.headers.get('Content-Type') or '').split(';')[0].strip().lower() != 'application/json':
            return False
        site = self.headers.get('Sec-Fetch-Site')
        if site and site not in ('same-origin', 'none'):
            return False
        origin = self.headers.get('Origin')
        allowed = {self.headers.get('Host'), os.environ.get('SITE_HOST')}
        return not origin or urlsplit(origin).netloc in allowed

    def cookie_name(self):
        return 'invadmin' if self.server.dev else '__Host-invadmin'

    def cookie(self, value, max_age):
        secure = '' if self.server.dev else '; Secure'
        return f'{self.cookie_name()}={value}; Path=/; Max-Age={max_age}; HttpOnly; SameSite=Strict{secure}'

    def is_admin(self):
        want = self.cookie_name() + '='
        for part in (self.headers.get('Cookie') or '').split(';'):
            part = part.strip()
            if part.startswith(want):
                return token_ok(meta_get(self.db, 'secret'), part[len(want):])
        return False

    def client_ip(self):
        # Caddy sets X-Client-IP (the visitor, even behind Cloudflare); this process only listens on localhost
        ip = (self.headers.get('X-Client-IP') or '').strip() or \
            (self.headers.get('X-Forwarded-For') or '').split(',')[-1].strip() or self.client_address[0]
        try:
            addr = ipaddress.ip_address(ip)
        except ValueError:
            return ip
        # one IPv6 home or phone has a whole /64 to hop around in, so count it as one address
        return str(ipaddress.ip_network(f'{addr}/64', strict=False)) if addr.version == 6 else str(addr)

    def reply(self, status, data, cookies=(), headers=None):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        for c in cookies:
            self.send_header('Set-Cookie', c)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    # -- local testing only (--static): what Caddy does on the server

    def static(self, path):
        root = self.server.static
        if ID_RE.fullmatch(path[1:].lower()):
            path = '/index.html'                       # a guest's link opens the invitation
        if path == '/links.html':
            return self.redirect('/admin/')
        file = (root / path.lstrip('/')).resolve()
        if file.is_dir():
            if not path.endswith('/'):
                return self.redirect(path + '/')
            file = file / 'index.html'
        if root not in file.parents or not file.is_file():
            return self.reply(404, {'error': 'Not found'})
        data = file.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        self.wfile.write(data)

    def redirect(self, to):
        self.send_response(308)
        self.send_header('Location', to)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write(f'{self.client_ip()} {fmt % args}\n')


# ---------------------------------------------------------------- commands

def serve(args):
    db = connect(args.db)
    setup(db)
    if not meta_get(db, 'password'):
        print('No admin password yet: run "app.py passwd" before signing in.', file=sys.stderr)
    db.close()
    mimetypes.add_type('font/woff2', '.woff2')
    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    srv.daemon_threads = True
    srv.db_path, srv.dev = args.db, args.dev
    srv.static = Path(args.static).resolve() if args.static else None
    print(f'Guest list API on http://{args.host}:{args.port}' + (' (dev)' if args.dev else ''), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


def passwd(args):
    if args.stdin:
        pw = sys.stdin.readline().rstrip('\r\n')
    else:
        pw = getpass.getpass('New admin password: ')
        if pw != getpass.getpass('Type it again: '):
            sys.exit('The two passwords differ; nothing changed.')
    if len(pw) < 8:
        sys.exit('Use at least 8 characters; nothing changed.')
    db = connect(args.db)
    setup(db)
    meta_set(db, 'password', hash_password(pw))
    meta_set(db, 'secret', secrets.token_hex(32))   # signs out every open session
    db.close()
    print('Password set. Anyone who was signed in has been signed out.')


def main():
    p = argparse.ArgumentParser(description='Guest list API for the invitation')
    sub = p.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('serve', help='run the API')
    s.add_argument('--host', default='127.0.0.1')
    s.add_argument('--port', type=int, default=8091)
    s.add_argument('--db', default='guests.db')
    s.add_argument('--dev', action='store_true', help='plain-HTTP cookie, for testing on this computer')
    s.add_argument('--static', help='also serve this folder (the site), like Caddy does')
    s.set_defaults(fn=serve)
    w = sub.add_parser('passwd', help='set the admin password')
    w.add_argument('--db', default='guests.db')
    w.add_argument('--stdin', action='store_true', help='read the password from standard input')
    w.set_defaults(fn=passwd)
    args = p.parse_args()
    args.fn(args)


if __name__ == '__main__':
    main()
