# Commerce plan: Products & Services catalogue + light backend

Status: **phases 1–4 built** (catalogue, pages, order API, email verification, Stripe payments in test mode, digital delivery, evidence export). Live sales need: legal review, real product files, Postmark and Stripe accounts, and `checkoutMode: 'live'`. Mockups: [`docs/mockups/shop-mockups.html`](mockups/shop-mockups.html).

## Decisions

| Topic | Decision |
|---|---|
| Hosting | Existing Hetzner VPS: nginx serves static pages, proxies `/api/*` to a Node process (systemd) |
| Payments | Provider-agnostic `PaymentProvider` interface; Stripe is the first implementation, **test mode** until sales open |
| Transactional email | Postmark (delivery webhooks kept as evidence) |
| Database | SQLite (WAL) on local disk, nightly backup; schema portable to Postgres |
| Catalogue language | English product content; Turkish pages fall back to English until translated. Site chrome stays bilingual |
| Video production | **Hidden for now.** Products stay in config with `status: 'hidden'`, and their category hides automatically. AI content production and video *templates* (digital products) stay live |
| Course content | Structure modelled on the Udemy reference course page; all copy original. No ratings or student counts |
| Prices | Placeholders until the client confirms |

## Architecture

```
Browser ──> nginx ──┬── /*      → dist/client (static, prerendered — unchanged behaviour)
                    └── /api/*  → node dist/server/entry.mjs (127.0.0.1:4322)
                                    ├── SQLite  (/var/lib/ntg/shop.db)
                                    ├── Postmark (outbound email + delivery webhooks)
                                    ├── Stripe   (hosted Checkout, webhooks)
                                    └── Files    (/var/lib/ntg/deliverables — outside web root)
```

- Astro `output: 'hybrid'` + `@astrojs/node` (standalone). Every existing page stays prerendered; only `src/pages/api/**` sets `prerender = false`.
- Stripe Checkout is a full-page redirect, so no third-party JS loads on our pages, the CSP stays as it is, and card data never touches our server (PCI SAQ-A).
- No cookies are introduced. The cart stays in `localStorage`.

## Code layout

```
src/data/commerce.ts            store rules (currency, checkoutMode, windows, limits)
src/data/catalog/               categories + products (config-driven, typed)
src/lib/catalog.ts              read-side helpers shared by pages and server
src/lib/cart-client.ts          browser cart store
src/components/shop/*           CatalogView, ProductView, CartView, CheckoutView, ProductCover, ProductCard
src/pages/{,tr/}products/...    thin page wrappers
src/pages/api/...               API routes (server-rendered)
src/server/env.ts               validated environment (fails fast on boot)
src/server/db/                  connection, versioned SQL migrations
src/server/orders/              order service + state machine
src/server/payments/            PaymentProvider interface, stripe.ts
src/server/email/               Mailer interface, postmark.ts, templates
src/server/tokens.ts            random tokens, stored as SHA-256 hashes
src/server/ratelimit.ts         per-IP token bucket (single process)
scripts/                        CLI: list orders, export evidence, resend delivery
```

## Images (prompt-driven, generated externally)

Image prompts live in one maintained file, **`src/data/image-prompts.ts`**, the source of truth for every image the shop needs:

- `PRODUCT_IMAGES`: one `{ subject, negative? }` brief per product id; `PAGE_IMAGES` holds site images such as `og-products`.
- `IMAGE_SLOTS`: the save folder and size for each kind of image (product covers 1600×1000 at 16:10; Open Graph 1200×630). The file name is the product id, so paths are never typed by hand.
- `STYLE`, `NEGATIVE` and `TONE_ACCENT`: a shared house style plus an accent colour per category tone, appended to every prompt so all images read as one set.

- `pnpm images:prompts` prints every prompt with the style block already appended, ready to paste into any image model. It flags which files are still missing.
- **No config edit to swap an image in.** Save the file at its `output` path. At build time the cover component uses it if it exists, and otherwise falls back to the generated SVG cover.
- At build time, any active product without a prompt entry produces a warning, so new products don't ship without an image brief.

Images needed for launch: 15 product covers and 1 Open Graph image for `/products`. Categories use icons, as in the mockups. Prompts for the 5 hidden video products are written too, so they are ready when video launches.

## Checkout modes (`COMMERCE.checkoutMode`)

| Mode | Behaviour |
|---|---|
| `closed` | Cart works; checkout shows "not open yet" |
| `enquiry` | Order recorded + email verified; no payment. The team follows up manually |
| `live` | Order recorded → email verified → payment → automatic delivery |

## Order flow

1. **`POST /api/orders`**: same-origin JSON, Origin check, honeypot, rate limit, zod validation.
   Server re-prices every line from the catalogue. If the total differs from what the client showed, it returns `409` with the new total and the client re-confirms.
   It stores the order (`pending_verification`), lines with title and price snapshots, consents with exact text and version, plus IP, user agent and timestamp, then emails a single-use verification link (expires in 24 h).
2. **Verification**: the email links to `/checkout/confirm/#token=…`. The token is in the URL fragment, so it never reaches any server log, and confirmation needs a button press (`POST /api/orders/verify`). Corporate link scanners such as SafeLinks fetch links automatically; with this flow they can't confirm an order, and the recorded IP and user agent are the customer's.
   The token is consumed inside a transaction (single use; a second click shows success again). `enquiry` → the order is `verified`, and the customer copy and team notification are queued. `live` (phase 4) → creates a payment session (Stripe: `request_three_d_secure: 'any'`) and redirects.
3. **`POST /api/webhooks/payments`**: verifies the raw-body signature. Idempotency comes from a unique `(provider, event_id)`, and every status change is a conditional `UPDATE … WHERE status = ?`.
   On payment success it stores the payment reference, amount and 3-DS outcome, then queues delivery. Disputes and refunds update the order status.
4. **Delivery** (digital): emails one link per file, to `/download/#token=…`. Pressing Download claims one use and returns a single-use, 2-minute ticket that streams the file, so link scanners never consume downloads or appear in the evidence. Links expire after 7 days and allow 5 downloads; customers can request fresh links (with a cooldown and a cap), always sent to the order's address. Every download is logged with IP, user agent and time. If a product's files are missing, nothing is sent: the order is held and the team alerted (`pnpm orders:deliver REF` after adding them). A second payment for the same order alerts the team to refund it; a full refund revokes download links.
   **Services**: the customer gets a scope-confirmation email (we respond within `serviceResponseBusinessDays`), and the team is notified.
5. **`POST /api/webhooks/email`**: Postmark Delivery, Bounce and Open events, protected by basic auth, are appended as order events.

Stripe can redirect the customer back before its webhook arrives. To handle that, `/checkout/complete` is a static page with generic copy ("payment received — your files are on their way by email"). Order state only ever comes from the webhook, never from the redirect.

## Data model (SQLite)

- `orders`: ref (unique, `NTG-YYYYMMDD-XXXX`), status, email, name, country, company, notes, locale, currency, total_minor, catalog_version, created_ip, created_ua, created_at, email_verified_at, payment_provider, payment_ref, paid_at, three_ds_result
- `order_lines`: order_id, product_id, option_id, kind, title_snapshot, option_snapshot, unit_price_minor, qty
- `consents`: order_id, key, text_snapshot, text_version, accepted_at, ip, ua
- `tokens`: hash (PK), order_id, purpose (`verify`/`download`), line_id, expires_at, max_uses, uses
- `order_events`: **append-only**, enforced by triggers that reject UPDATE/DELETE: order_id, type, at, ip, ua, data (JSON)
- `processed_webhooks`: provider, event_id (PK), received_at
- `email_outbox`: transactional outbox. Emails are queued in the same transaction as the change that causes them, then delivered by an in-process worker with exponential backoff. The rendered content is kept as a record of what was sent.

Status machine: `pending_verification → verified → payment_pending → paid → fulfilled | in_progress`, plus `expired`, `cancelled`, `refunded`, `disputed`.

## Evidence export

`pnpm orders:evidence NTG-…` produces one document with the full timeline for an order: order creation (IP/UA), each consent with its exact text, email verification (IP/UA), the 3-DS result, Postmark delivery confirmation, and each download (IP/UA/time). This is the pack to attach to a chargeback response.

## Security notes

- Secrets only in `/etc/ntg/shop.env` (systemd `EnvironmentFile`), never in the repo.
- Client IP comes from `X-Real-IP`, set by nginx, and only when `TRUST_PROXY=1`.
- Tokens: 32 random bytes, stored hashed, compared in constant time.
- Deliverables are served by streaming through the API from a directory nginx doesn't expose.

## Legal / content follow-ups (needs client + counsel)

- New **Sales Terms** page (refunds, delivery, cancellation waiver, service scope), drafted and marked for legal review.
- **Privacy Policy** must be updated. The site will now collect name, email, IP and order data, and uses Stripe and Postmark as processors. The current policy and README say "no third-party calls".
- Company details switch to the US entity when available (config-driven, one place).

## Out of scope (this phase)

Student dashboard, progress tracking, certificates, accounts/logins, coupons, subscriptions, tax calculation (Stripe Tax can be enabled later), web admin UI (CLI scripts instead).
