#!/usr/bin/env bash
# Deploys the committed code to the server. Run FROM YOUR MACHINE:
#
#   DEPLOY_HOST=deploy@SERVER-IP deploy/deploy.sh            # deploy HEAD
#   DEPLOY_HOST=deploy@SERVER-IP deploy/deploy.sh rollback   # back to the previous release
#
# Each deploy is a new directory under releases/; `current` is switched to it
# atomically and the shop restarted. If the health check fails, the previous
# release is restored automatically. The last 5 releases are kept.

set -euo pipefail
HOST="${DEPLOY_HOST:?set DEPLOY_HOST, e.g. DEPLOY_HOST=deploy@203.0.113.10}"
APP=/var/www/nexttechnologygate
KEEP=5

remote() { ssh -o BatchMode=yes "$HOST" "$@"; }

# Shared remote helpers: switch `current` atomically, restart, health-check.
REMOTE_LIB=$(cat <<'EOF'
APP=/var/www/nexttechnologygate
activate() {
  ln -sfn "$APP/releases/$1" "$APP/current.tmp" && mv -T "$APP/current.tmp" "$APP/current"
  sudo systemctl restart ntg-shop
}
healthy() {
  for _ in $(seq 1 20); do
    curl -fsS -o /dev/null http://127.0.0.1:4322/api/health && return 0
    sleep 1
  done
  return 1
}
EOF
)

if [[ "${1:-}" == "rollback" ]]; then
  remote bash -s <<EOF
set -euo pipefail
$REMOTE_LIB
current=\$(basename "\$(readlink -f "\$APP/current")")
previous=\$(ls -1 "\$APP/releases" | sort | awk -v c="\$current" '\$0 == c { print prev; exit } { prev = \$0 }')
[[ -n "\$previous" ]] || { echo "no release before \$current"; exit 1; }
activate "\$previous"
healthy && echo "rolled back to \$previous" || { echo "rolled back to \$previous but the health check fails"; exit 1; }
EOF
  exit 0
fi

# Deploy exactly what is committed.
git diff --quiet && git diff --cached --quiet || { echo "commit or stash your changes first"; exit 1; }
sha=$(git rev-parse --short HEAD)
release="$(date -u +%Y%m%dT%H%M%SZ)-$sha"

echo "==> test and build $sha"
pnpm install --frozen-lockfile
pnpm test
pnpm build

echo "==> upload $release"
remote "mkdir -p $APP/releases/$release"
# client/ + server/ from the build; scripts/ + src/ for the operator CLI (ntg-orders).
rsync -az --delete dist/client dist/server scripts src package.json pnpm-lock.yaml "$HOST:$APP/releases/$release/"

echo "==> install and switch"
remote bash -s <<EOF
set -euo pipefail
$REMOTE_LIB
cd "\$APP/releases/$release"
pnpm install --prod --frozen-lockfile --silent
previous=\$(basename "\$(readlink -f "\$APP/current" 2>/dev/null || true)")
activate "$release"
if healthy; then
  echo "live: $release"
else
  echo "health check failed for $release"
  sudo systemctl status ntg-shop --no-pager -n 20 || true
  if [[ -n "\$previous" && -d "\$APP/releases/\$previous" ]]; then
    activate "\$previous"
    echo "restored \$previous"
  fi
  exit 1
fi
# Keep the newest $KEEP releases (never the live one).
ls -1 "\$APP/releases" | sort | head -n -$KEEP | while read -r old; do
  [[ "\$old" == "$release" ]] || rm -rf "\$APP/releases/\$old"
done
EOF
