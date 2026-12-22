#!/usr/bin/env bash
# Run as root ON THE SERVER after nexttechnologygate.com and www point here.
# Obtains a Let's Encrypt certificate and switches nginx to the HTTPS site.
# Renewal is automatic (certbot's systemd timer).

set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
EMAIL="${CERT_EMAIL:-contact@nexttechnologygate.com}"

[[ $EUID -eq 0 ]] || { echo "run as root"; exit 1; }

certbot certonly --webroot -w /var/www/letsencrypt \
  -d nexttechnologygate.com -d www.nexttechnologygate.com \
  --email "$EMAIL" --agree-tos --no-eff-email --non-interactive --keep-until-expiring

# certbot's recommended TLS settings (created by the nginx plugin package).
[[ -f /etc/letsencrypt/options-ssl-nginx.conf ]] || \
  cp /usr/lib/python3/dist-packages/certbot_nginx/_internal/tls_configs/options-ssl-nginx.conf /etc/letsencrypt/

install -m 644 "$HERE/nginx/site.conf" /etc/nginx/sites-available/nexttechnologygate
nginx -t
systemctl reload nginx
# Reload nginx after each renewal so it serves the new certificate.
install -d /etc/letsencrypt/renewal-hooks/deploy
printf '#!/bin/sh\nsystemctl reload nginx\n' > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx

echo "HTTPS enabled: https://nexttechnologygate.com"
