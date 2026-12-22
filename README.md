# nexttechnologygate-site

Corporate website for **NEXT TECHNOLOGY GATE LTD** — the parent entity behind NextLife AI.

Built to satisfy Apple Developer Program enrollment requirements (per `docs/NextTechnologyGate_Website_Plan.md`) and to host the App Store's Privacy Policy + Terms of Use URLs for NextLife AI.

## Stack

- **[Astro](https://astro.build/)** — static site generator; zero JS by default; MDX-friendly content collections for the legal documents.
- **Vanilla CSS** with design tokens (`src/styles/globals.css`) — no Tailwind, no CSS framework runtime.
- **No external fonts / images / analytics** — the site loads no third-party resources, which removes the cookie-consent-banner obligation entirely.
- **Output:** prerendered HTML/CSS served by nginx, plus a small Node API server (`/api/*`, SQLite) for orders.

## Run

```bash
pnpm install
pnpm dev             # http://localhost:4321
```

Alternative package managers work identically: `npm install && npm run dev` or `yarn && yarn dev`.

## Build

```bash
pnpm build           # → dist/
pnpm preview         # local preview of the production build
```

The `dist/` folder is a complete static site — deploy anywhere.

## Pages

| Route | Source | Purpose |
|---|---|---|
| `/` | `src/pages/index.astro` | Home — company intro + product teaser + statutory footer |
| `/about` | `src/pages/about.astro` | About — story + founder + values |
| `/nextlife` | `src/pages/nextlife.astro` | Product page — mirrors the design mockup |
| `/company` | `src/pages/company.astro` | Statutory info + Companies House link |
| `/contact` | `src/pages/contact.astro` | Email + address + data-request route |
| `/privacy` | `src/pages/privacy.astro` | Privacy Policy (EN) |
| `/tr/privacy` | `src/pages/tr/privacy.astro` | Gizlilik Politikası (TR) |
| `/terms` | `src/pages/terms.astro` | Terms of Use (EN) |
| `/tr/terms` | `src/pages/tr/terms.astro` | Kullanım Koşulları (TR) |
| `/cookies` | `src/pages/cookies.astro` | Cookie notice (bilingual) |
| `/products` | `src/pages/products/index.astro` | Products & Services catalogue (+ `/tr/products`) |
| `/products/[slug]` | `src/pages/products/[slug].astro` | One page per active product (+ `/tr/…`) |
| `/cart` | `src/pages/cart.astro` | Cart: browser-side, prices from the catalogue (+ `/tr/cart`) |
| `/checkout` | `src/pages/checkout.astro` | Checkout form → `POST /api/orders` (+ `/tr/checkout`) |

### Products & Services

Everything sold is configured in `src/data/catalog/` (products, options, prices in cents) and `src/data/commerce.ts` (store rules). Pages are generated from that config; setting a product's `status` to `'hidden'` removes its page, its cart eligibility, and (if it was the last one) its category. Consent wording lives in `src/data/consents.ts` and is versioned. Product images: see `src/data/image-prompts.ts` and run `pnpm images:prompts`. Full plan: `docs/commerce-plan.md`.

Legal content lives in `src/content/legal/*.md` and is mirrored from the source-of-truth under `../docs/legal/` in the main project. Update the source docs first, then `cp docs/legal/*.md nexttechnologygate-site/src/content/legal/`.

## Deploying to Hetzner

The build has two parts (Astro hybrid output):

- `dist/client/`: every page, prerendered. nginx serves these files directly.
- `dist/server/entry.mjs`: the small Node API server for `/api/*` (orders, email verification, Postmark webhook, health). It needs Node ≥ 22.18 and a writable directory for the SQLite database.

```bash
# on the Hetzner box (once)
sudo mkdir -p /var/www/nexttechnologygate /var/lib/ntg /etc/ntg
sudo chown deploy:deploy /var/www/nexttechnologygate /var/lib/ntg
sudo cp .env.example /etc/ntg/shop.env   # then edit: NODE_ENV=production, SITE_URL=https://nexttechnologygate.com,
                                         # SHOP_DATABASE_PATH=/var/lib/ntg/shop.db, MAIL_TRANSPORT=postmark, tokens, TRUST_PROXY=1
sudo chmod 600 /etc/ntg/shop.env
```

systemd unit, `/etc/systemd/system/ntg-shop.service`:

```ini
[Unit]
Description=Next Technology Gate shop API
After=network.target

[Service]
User=deploy
WorkingDirectory=/var/www/nexttechnologygate
EnvironmentFile=/etc/ntg/shop.env
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning server/entry.mjs
Restart=always
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/lib/ntg

[Install]
WantedBy=multi-user.target
```

nginx vhost, `/etc/nginx/sites-available/nexttechnologygate`:

```nginx
server {
  listen 443 ssl http2;
  server_name nexttechnologygate.com www.nexttechnologygate.com;

  root /var/www/nexttechnologygate/client;
  index index.html;

  ssl_certificate     /etc/letsencrypt/live/nexttechnologygate.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/nexttechnologygate.com/privkey.pem;
  include /etc/letsencrypt/options-ssl-nginx.conf;

  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()" always;
  add_header Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self';" always;

  location / {
    try_files $uri $uri/ $uri.html /404.html;
  }

  location /api/ {
    proxy_pass http://127.0.0.1:4322;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;   # the API trusts only this header (TRUST_PROXY=1)
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 300k;
  }

  location = /health {
    access_log off;
    return 200 "ok\n";
  }
}
```

Deploy from CI:

```bash
pnpm install --frozen-lockfile && pnpm test && pnpm build
# dist/ becomes client/ + server/; the server bundle resolves zod and the
# Astro runtime from node_modules, so ship the manifest too. node_modules
# on the box is excluded from --delete and rebuilt from the lockfile.
rsync -avz --delete --exclude node_modules dist/ package.json pnpm-lock.yaml deploy@hetzner:/var/www/nexttechnologygate/
ssh deploy@hetzner 'cd /var/www/nexttechnologygate && pnpm install --prod --frozen-lockfile && sudo systemctl restart ntg-shop'
```

Point the uptime monitor at `https://nexttechnologygate.com/api/health`: it checks the database and also nudges the email worker. Back up `/var/lib/ntg/shop.db` nightly (`sqlite3 /var/lib/ntg/shop.db ".backup '/backups/shop-$(date +%F).db'"`): it holds the order evidence.

TLS renewal is handled by `certbot renew` in a systemd timer — no site-side changes needed.

### Postmark

1. Verify the sending domain (DKIM + Return-Path) for `nexttechnologygate.com`.
2. Use a **Transactional** message stream; set `POSTMARK_SERVER_TOKEN`.
3. Add a webhook to `https://USER:PASSWORD@nexttechnologygate.com/api/webhooks/email` for **Delivery**, **Bounce**, **Spam complaint** and **Open**, with the same credentials as `POSTMARK_WEBHOOK_USER` / `POSTMARK_WEBHOOK_PASSWORD`.

### Stripe (payments)

The shop talks to Stripe through `src/server/payments/stripe.ts`. Card details are entered on Stripe's hosted page and never reach this server. 3-D Secure is requested for every payment.

1. In the Stripe dashboard, **test mode**: copy the secret key (`sk_test_…`) into `STRIPE_SECRET_KEY`.
2. Add a webhook endpoint `https://nexttechnologygate.com/api/webhooks/payments` for `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created` and `charge.dispute.closed`. Put its signing secret (`whsec_…`) in `STRIPE_WEBHOOK_SECRET`.
3. Put the product files in `DELIVERABLES_DIR` (layout: `src/data/catalog/products/*.ts` → `deliverables`), then run `pnpm deliverables:check`.
4. Set `checkoutMode: 'live'` in `src/data/commerce.ts`, rebuild and deploy.

Local testing: `stripe listen --forward-to localhost:4321/api/webhooks/payments` (the Stripe CLI prints a `whsec_…` secret to use), then pay with test card `4000 0027 6000 3184` to see a 3-D Secure challenge.

Going live later means swapping in live keys **and** setting `STRIPE_ALLOW_LIVE_KEYS=1`; the server refuses live keys otherwise.

### Operator commands

Run on the server with its environment, e.g. `node --env-file=/etc/ntg/shop.env scripts/orders.ts …`, or locally via pnpm:

| Command | Purpose |
|---|---|
| `pnpm orders:list [--status paid]` | Recent orders |
| `pnpm orders:evidence REF [--out pack.md]` | Dispute evidence pack: consents, verification, 3-D Secure, delivery and download log |
| `pnpm orders:deliver REF` | Retry a delivery that was held because product files were missing |
| `pnpm deliverables:check` | Check every active digital product's files are present |

The team inbox (`ORDERS_NOTIFY_EMAIL`) receives an email for every paid order and an `ACTION NEEDED` email for disputes, held deliveries, duplicate payments and amount mismatches.

## Development

```bash
pnpm dev     # pages + API on http://localhost:4321; emails are printed to the terminal (MAIL_TRANSPORT=log)
pnpm test    # Vitest: catalogue, cart, order service, API routes, legal-content consistency
```

The local database lives in `data/shop.db` (gitignored).

## Design tokens

All colours, radii, and spacing scales live in `src/styles/globals.css` under `:root`. Match the palette from the mobile app: primary blue `#3B82F6`, purple `#8B5CF6`, brand green `#22D3A6`, canvas `#050915`.

## Accessibility & compliance

- WCAG 2.1 AA target — 4.5:1 text contrast, keyboard-navigable, `alt` text on all imagery, `prefers-reduced-motion` respected.
- No cookies, no analytics, no third-party network calls from the browser. The API server sends email through Postmark.
- HTML validates against the W3C validator.

## Pre-launch checklist

See `docs/NextTechnologyGate_Website_Plan.md` §11 for the full handoff checklist. The load-bearing items:

- [ ] Domain resolves over HTTPS with valid TLS
- [ ] WHOIS shows Next Technology Gate Ltd or is privacy-protected
- [ ] All pages return 200 OK; no dead links
- [ ] Legal docs live and complete in both EN and TR
- [ ] Security headers score A on `securityheaders.com`
- [ ] Uptime monitor configured (UptimeRobot free tier suffices)
- [ ] Read the whole site as a first-time visitor before hitting "Submit for Review"
