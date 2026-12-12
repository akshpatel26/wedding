#!/bin/sh
# Publish the 3D invitation to https://invitation.aiverse.ovh/ (the server behind the ssh-my alias).
#
#   ./deploy.sh          the site (site-3d/)
#   ./deploy.sh --api    the site, plus the guest list API (api/app.py) and the Caddy config
#
# Only site-3d/ and api/ are sent; nothing else in this folder leaves the computer.
set -e
cd "$(dirname "$0")"
KEY=${KEY:-$HOME/.ssh/dedirock}
HOST=${HOST:-root@192.227.173.22}
SSH="ssh -i $KEY -o BatchMode=yes $HOST"

# Cloudflare keeps scripts and styles in visitors' browsers for 4 hours. Each link to one carries a
# fingerprint of the file (?v=…), so a changed file gets a new link and nobody runs yesterday's copy.
python3 - <<'EOF'
import hashlib, pathlib, re
for page in ('site-3d/index.html', 'site-3d/admin/index.html'):
    p = pathlib.Path(page)
    html = p.read_text()
    stamp = lambda m: m[1] + '?v=' + hashlib.sha1((p.parent / m[1]).read_bytes()).hexdigest()[:8]
    new = re.sub(r'((?:\.\./)?assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=[\w-]+)?', stamp, html)
    if new != html:
        p.write_text(new)
        print('fingerprinted', page)
EOF

tar -C site-3d -czf - . | $SSH 'tar -C /var/www/invitation -xzf - --no-same-owner &&
  find /var/www/invitation -type d -exec chmod 755 {} + && find /var/www/invitation -type f -exec chmod 644 {} +'
echo "site published"

if [ "$1" = "--api" ]; then
  tar -C api -czf - app.py Caddyfile invitation-api.service invitation-passwd | $SSH 'set -e
    mkdir -p /root/invitation-deploy && tar -C /root/invitation-deploy -xzf - --no-same-owner && cd /root/invitation-deploy
    install -m 644 app.py /opt/invitation-api/app.py
    install -m 644 invitation-api.service /etc/systemd/system/invitation-api.service
    install -m 755 invitation-passwd /usr/local/bin/invitation-passwd
    caddy validate --config Caddyfile --adapter caddyfile >/dev/null 2>&1 || { echo "Caddyfile has an error; left the old one in place"; exit 1; }
    install -m 644 Caddyfile /etc/caddy/Caddyfile
    systemctl daemon-reload && systemctl restart invitation-api && systemctl reload caddy
    echo "api: $(systemctl is-active invitation-api), caddy: $(systemctl is-active caddy)"'
fi
