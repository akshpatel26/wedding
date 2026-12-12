#!/bin/sh
# Publish the Jepur (bride's side) invitation to https://wedding.aiverse.ovh/ (the server behind the ssh-my alias).
# It is a separate site from invitation.aiverse.ovh: its own files (/var/www/wedding), its own guest list API
# (wedding-api on 127.0.0.1:8092, run as user "wedding") and its own database (/var/lib/wedding/guests.db).
#
#   ./deploy-wedding.sh          the site (site-3d-jepur/)
#   ./deploy-wedding.sh --api    the site, plus its guest list API and the shared Caddy config (first time: sets it all up)
#
# Only site-3d-jepur/ and api/ are sent; nothing else in this folder leaves the computer.
set -e
cd "$(dirname "$0")"
KEY=${KEY:-$HOME/.ssh/dedirock}
HOST=${HOST:-root@192.227.173.22}
SSH="ssh -i $KEY -o BatchMode=yes $HOST"

# Each link to a script or style carries a fingerprint of the file (?v=…), so a changed file gets a new link
# and no browser pairs a new page with yesterday's copy.
python3 - <<'EOF'
import hashlib, pathlib, re
for page in ('site-3d-jepur/index.html', 'site-3d-jepur/admin/index.html'):
    p = pathlib.Path(page)
    html = p.read_text()
    stamp = lambda m: m[1] + '?v=' + hashlib.sha1((p.parent / m[1]).read_bytes()).hexdigest()[:8]
    new = re.sub(r'((?:\.\./)?assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=[\w-]+)?', stamp, html)
    if new != html:
        p.write_text(new)
        print('fingerprinted', page)
EOF

tar -C site-3d-jepur -czf - . | $SSH 'mkdir -p /var/www/wedding && tar -C /var/www/wedding -xzf - --no-same-owner &&
  find /var/www/wedding -type d -exec chmod 755 {} + && find /var/www/wedding -type f -exec chmod 644 {} +'
echo "site published"

if [ "$1" = "--api" ]; then
  tar -C api -czf - app.py Caddyfile wedding-api.service wedding-passwd | $SSH 'set -e
    mkdir -p /root/wedding-deploy && tar -C /root/wedding-deploy -xzf - --no-same-owner && cd /root/wedding-deploy
    id wedding >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin wedding
    install -d -m 755 /opt/wedding-api
    install -m 644 app.py /opt/wedding-api/app.py
    install -m 644 wedding-api.service /etc/systemd/system/wedding-api.service
    install -m 755 wedding-passwd /usr/local/bin/wedding-passwd
    caddy validate --config Caddyfile --adapter caddyfile >/dev/null 2>&1 || { echo "Caddyfile has an error; left the old one in place"; exit 1; }
    install -m 644 Caddyfile /etc/caddy/Caddyfile
    systemctl daemon-reload && systemctl enable --now wedding-api >/dev/null 2>&1 && systemctl restart wedding-api && systemctl reload caddy
    echo "wedding-api: $(systemctl is-active wedding-api), invitation-api: $(systemctl is-active invitation-api), caddy: $(systemctl is-active caddy)"'
fi
