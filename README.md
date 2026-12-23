# nexttechnologygate-site

Corporate website and shop for **NEXT TECHNOLOGY GATE LTD**: software development, training and digital products.

Originally built for Apple Developer Program enrollment (per `docs/NextTechnologyGate_Website_Plan.md`); now also hosts the Products & Services shop (`docs/commerce-plan.md`).

## Stack

- **[Astro](https://astro.build/)** — static site generator; zero JS by default; MDX-friendly content collections for the legal documents.
- **Vanilla CSS** with design tokens (`src/styles/globals.css`) — no Tailwind, no CSS framework runtime.
- **No external fonts / images / analytics** — the site loads no third-party resources, which removes the cookie-consent-banner obligation entirely.
- **Output:** prerendered HTML/CSS served by nginx, plus a small Node API server (`/api/*`, SQLite) for orders. Hosted on a Hetzner Cloud server (see Deploying).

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
| `/` | `src/pages/index.astro` → `src/components/HomeView.astro` | Home: offer, featured products, categories, how we work (copy in `src/i18n/home.ts`) |
| `/about` | `src/pages/about.astro` | About — story + founder + values |
| ~~`/nextlife`~~ | `src/pages/_nextlife.astro` | NextLife AI, **unpublished** (the `_` prefix stops Astro building it; nginx redirects `/nextlife` home). Rename back to restore. |
| ~~`/company`~~ | `src/pages/_company.astro` | Statutory info, **unpublished** until the new registered address is confirmed (nginx redirects `/company` to `/about`). The company number and address shown site-wide come from `src/data/company.ts`; its header lists the steps to publish them again. |
| `/contact` | `src/pages/contact.astro` | Email + data-request route (+ postal address once set in `src/data/company.ts`) |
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

## Deploying

Production runs on a Hetzner Cloud server (Ubuntu 24.04): nginx serves the prerendered pages from `dist/client`, and a small Node service (`dist/server/entry.mjs`, systemd unit `ntg-shop`) handles `/api/*` with a SQLite database. Domain and DNS are at Hetzner. Everything needed is in [`deploy/`](deploy/):

| File | Purpose |
|---|---|
| `deploy/provision.sh` | One-time server setup, run as root: Node LTS, pnpm, nginx, certbot, firewall, `deploy` user, directories, systemd units, nightly DB backup, `ntg-orders` command |
| `deploy/deploy.sh` | Every deploy, run locally: test, build, upload a new release, switch atomically, health-check, automatic rollback |
| `deploy/enable-https.sh` | After DNS points at the server: Let's Encrypt certificate and the HTTPS nginx site |
| `deploy/shop.env.template` | The server environment (`/etc/ntg/shop.env`) |
| `deploy/nginx/`, `deploy/systemd/` | nginx site and snippets; shop service and backup timer |

**First time**

```bash
scp -r deploy root@SERVER:/root/ && ssh root@SERVER 'bash /root/deploy/provision.sh'
ssh root@SERVER 'nano /etc/ntg/shop.env'            # Postmark (+ Stripe) secrets
DEPLOY_HOST=deploy@SERVER deploy/deploy.sh          # site now at http://SERVER/
# Hetzner DNS: @ A → SERVER, @ AAAA → SERVER-IPv6, www CNAME → nexttechnologygate.com.
ssh root@SERVER 'bash /root/deploy/enable-https.sh'
```

Current production: `5.222.148.116` / `2a01:4f9:c018:35aa::1`. Keep the mail records (`MX 10 www731.your-server.de.`, SPF TXT, `autoconfig` CNAME): email is on Hetzner web hosting. If the site is ever put behind Cloudflare's proxy, nginx already restores the visitor's real IP from Cloudflare's headers, which matters because the shop records IPs as evidence.

**Every deploy:** `DEPLOY_HOST=deploy@SERVER deploy/deploy.sh` · **Undo:** `DEPLOY_HOST=deploy@SERVER deploy/deploy.sh rollback`

**On the server:** `ntg-orders list`, `ntg-orders evidence REF --out /var/backups/ntg/REF.md`, `ntg-orders deliver REF`, `ntg-orders check-files`. Logs: `journalctl -u ntg-shop`. The database is backed up nightly to `/var/backups/ntg/` (30 days); enable Hetzner server backups as well. Point an uptime monitor at `https://nexttechnologygate.com/api/health`.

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
