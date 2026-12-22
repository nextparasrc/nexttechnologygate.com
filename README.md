# nexttechnologygate-site

Corporate website for **NEXT TECHNOLOGY GATE LTD** — the parent entity behind NextLife AI.

Built to satisfy Apple Developer Program enrollment requirements (per `docs/NextTechnologyGate_Website_Plan.md`) and to host the App Store's Privacy Policy + Terms of Use URLs for NextLife AI.

## Stack

- **[Astro](https://astro.build/)** — static site generator; zero JS by default; MDX-friendly content collections for the legal documents.
- **Vanilla CSS** with design tokens (`src/styles/globals.css`) — no Tailwind, no CSS framework runtime.
- **No external fonts / images / analytics** — the site loads no third-party resources, which removes the cookie-consent-banner obligation entirely.
- **Output:** pure static HTML/CSS deployed to a Hetzner nginx vhost.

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

The plan (`docs/NextTechnologyGate_Website_Plan.md` §3) targets an existing Hetzner VPS with nginx + certbot. Minimum viable deploy:

```bash
# on the Hetzner box
sudo mkdir -p /var/www/nexttechnologygate
sudo chown deploy:deploy /var/www/nexttechnologygate

# nginx vhost — /etc/nginx/sites-available/nexttechnologygate
server {
  listen 443 ssl http2;
  server_name nexttechnologygate.com www.nexttechnologygate.com;

  root /var/www/nexttechnologygate;
  index index.html;

  ssl_certificate     /etc/letsencrypt/live/nexttechnologygate.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/nexttechnologygate.com/privkey.pem;
  include /etc/letsencrypt/options-ssl-nginx.conf;

  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()" always;
  add_header Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self';" always;

  location / {
    try_files $uri $uri/ $uri.html /404.html;
  }

  location = /health {
    access_log off;
    return 200 "ok\n";
  }
}
```

Then deploy from CI:

```bash
pnpm build
rsync -avz --delete dist/ deploy@hetzner:/var/www/nexttechnologygate/
```

TLS renewal is handled by `certbot renew` in a systemd timer — no site-side changes needed.

## Design tokens

All colours, radii, and spacing scales live in `src/styles/globals.css` under `:root`. Match the palette from the mobile app: primary blue `#3B82F6`, purple `#8B5CF6`, brand green `#22D3A6`, canvas `#050915`.

## Accessibility & compliance

- WCAG 2.1 AA target — 4.5:1 text contrast, keyboard-navigable, `alt` text on all imagery, `prefers-reduced-motion` respected.
- No cookies, no analytics, no third-party network calls.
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
