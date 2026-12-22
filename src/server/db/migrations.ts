// Versioned schema migrations. Append only: never edit a migration that
// has run in production; add a new one instead.

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'orders, consents, tokens, events, email outbox',
    sql: /* sql */ `
      CREATE TABLE orders (
        id                INTEGER PRIMARY KEY,
        ref               TEXT    NOT NULL UNIQUE,
        idempotency_key   TEXT    NOT NULL UNIQUE,
        lines_hash        TEXT    NOT NULL,
        status            TEXT    NOT NULL CHECK (status IN (
                            'pending_verification', 'verified', 'payment_pending', 'paid',
                            'fulfilled', 'in_progress', 'expired', 'cancelled', 'refunded', 'disputed')),
        checkout_mode     TEXT    NOT NULL,
        locale            TEXT    NOT NULL,
        name              TEXT    NOT NULL,
        email             TEXT    NOT NULL,
        email_lc          TEXT    NOT NULL,
        country           TEXT    NOT NULL,
        company           TEXT,
        notes             TEXT,
        currency          TEXT    NOT NULL,
        total_minor       INTEGER NOT NULL CHECK (total_minor >= 0),
        catalog_version   TEXT    NOT NULL,
        created_at        TEXT    NOT NULL,
        created_ip        TEXT,
        created_ua        TEXT,
        expires_at        TEXT    NOT NULL,
        email_verified_at TEXT,
        verified_ip       TEXT,
        verified_ua       TEXT,
        updated_at        TEXT    NOT NULL
      );
      CREATE INDEX orders_dedupe ON orders (email_lc, lines_hash, status);
      CREATE INDEX orders_expiry ON orders (status, expires_at);

      CREATE TABLE order_lines (
        id               INTEGER PRIMARY KEY,
        order_id         INTEGER NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
        product_id       TEXT    NOT NULL,
        option_id        TEXT    NOT NULL,
        kind             TEXT    NOT NULL CHECK (kind IN ('digital', 'service')),
        title_snapshot   TEXT    NOT NULL,
        option_snapshot  TEXT    NOT NULL,
        unit_price_minor INTEGER NOT NULL CHECK (unit_price_minor > 0),
        quantity         INTEGER NOT NULL CHECK (quantity > 0),
        line_total_minor INTEGER NOT NULL CHECK (line_total_minor > 0)
      );
      CREATE INDEX order_lines_order ON order_lines (order_id);

      -- Exactly what the customer agreed to, with the wording on screen.
      CREATE TABLE consents (
        id            INTEGER PRIMARY KEY,
        order_id      INTEGER NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
        consent_key   TEXT    NOT NULL,
        version       TEXT    NOT NULL,
        text_snapshot TEXT    NOT NULL,
        accepted_at   TEXT    NOT NULL,
        ip            TEXT,
        ua            TEXT,
        UNIQUE (order_id, consent_key)
      );

      -- Single-purpose secrets (email verification now, downloads later).
      -- Only the SHA-256 hash is stored; the raw token exists in the email.
      CREATE TABLE tokens (
        hash       TEXT    PRIMARY KEY,
        order_id   INTEGER NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
        purpose    TEXT    NOT NULL CHECK (purpose IN ('verify', 'download')),
        line_id    INTEGER REFERENCES order_lines (id),
        created_at TEXT    NOT NULL,
        expires_at TEXT    NOT NULL,
        max_uses   INTEGER NOT NULL CHECK (max_uses > 0),
        uses       INTEGER NOT NULL DEFAULT 0 CHECK (uses >= 0),
        revoked_at TEXT
      );
      CREATE INDEX tokens_order ON tokens (order_id, purpose);

      -- Evidence trail. Append-only, enforced by the triggers below.
      CREATE TABLE order_events (
        id       INTEGER PRIMARY KEY,
        order_id INTEGER NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
        type     TEXT    NOT NULL,
        at       TEXT    NOT NULL,
        ip       TEXT,
        ua       TEXT,
        data     TEXT    NOT NULL DEFAULT '{}'
      );
      CREATE INDEX order_events_order ON order_events (order_id, id);
      CREATE TRIGGER order_events_no_update BEFORE UPDATE ON order_events
        BEGIN SELECT RAISE(ABORT, 'order_events is append-only'); END;
      CREATE TRIGGER order_events_no_delete BEFORE DELETE ON order_events
        BEGIN SELECT RAISE(ABORT, 'order_events is append-only'); END;

      -- Transactional outbox: an email is queued in the same transaction
      -- as the change that causes it, then delivered (with retries) by
      -- the worker. The rendered content is kept as a record of what was sent.
      CREATE TABLE email_outbox (
        id                  INTEGER PRIMARY KEY,
        order_id            INTEGER REFERENCES orders (id) ON DELETE RESTRICT,
        kind                TEXT    NOT NULL,
        to_address          TEXT    NOT NULL,
        subject             TEXT    NOT NULL,
        text_body           TEXT    NOT NULL,
        html_body           TEXT    NOT NULL,
        status              TEXT    NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
        attempts            INTEGER NOT NULL DEFAULT 0,
        next_attempt_at     TEXT    NOT NULL,
        claimed_at          TEXT,
        provider_message_id TEXT    UNIQUE,
        last_error          TEXT,
        created_at          TEXT    NOT NULL,
        sent_at             TEXT
      );
      CREATE INDEX email_outbox_due ON email_outbox (status, next_attempt_at);

      -- Webhook idempotency: each provider event is processed once.
      CREATE TABLE processed_webhooks (
        provider    TEXT NOT NULL,
        event_id    TEXT NOT NULL,
        received_at TEXT NOT NULL,
        PRIMARY KEY (provider, event_id)
      );
    `,
  },
  {
    version: 2,
    name: 'payments, download tickets, deliverable keys',
    sql: /* sql */ `
      -- One row per hosted payment page (an order can need several if the
      -- customer abandons one). Card details are only what the provider
      -- reports for evidence; no card numbers ever reach this server.
      CREATE TABLE payments (
        id                INTEGER PRIMARY KEY,
        order_id          INTEGER NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
        provider          TEXT    NOT NULL,
        session_id        TEXT    NOT NULL UNIQUE,
        status            TEXT    NOT NULL CHECK (status IN ('open', 'paid', 'expired')),
        checkout_url      TEXT    NOT NULL,
        amount_minor      INTEGER NOT NULL,
        currency          TEXT    NOT NULL,
        created_at        TEXT    NOT NULL,
        expires_at        TEXT    NOT NULL,
        payment_intent_id TEXT    UNIQUE,
        charge_id         TEXT,
        paid_amount_minor INTEGER,
        three_ds_result   TEXT,
        three_ds_version  TEXT,
        card_brand        TEXT,
        card_last4        TEXT,
        card_country      TEXT,
        risk_level        TEXT,
        paid_at           TEXT
      );
      CREATE INDEX payments_order ON payments (order_id);

      -- Which file a download token is for.
      ALTER TABLE tokens ADD COLUMN file_key TEXT;

      -- Short-lived, single-use tickets exchanged for a file. Issued only
      -- when a person presses Download, so link scanners never consume
      -- downloads or appear in the evidence.
      CREATE TABLE download_tickets (
        hash       TEXT    PRIMARY KEY,
        token_hash TEXT    NOT NULL REFERENCES tokens (hash) ON DELETE RESTRICT,
        created_at TEXT    NOT NULL,
        expires_at TEXT    NOT NULL,
        used_at    TEXT
      );
    `,
  },
];
