// In-memory token bucket per key (e.g. "orders:203.0.113.7"). The shop
// runs as one process, so memory is the right store; limits reset on
// restart, which is acceptable for abuse throttling.

export interface RateRule {
  /** Burst size. */
  capacity: number;
  /** Tokens regained per minute. */
  refillPerMinute: number;
}

export const RATE_RULES = {
  createOrder: { capacity: 5, refillPerMinute: 0.5 },
  verify: { capacity: 20, refillPerMinute: 2 },
  download: { capacity: 30, refillPerMinute: 5 },
  resendDownloads: { capacity: 3, refillPerMinute: 0.2 },
} as const satisfies Record<string, RateRule>;

const MAX_KEYS = 10_000;

export class RateLimiter {
  private readonly buckets = new Map<string, { tokens: number; updated: number }>();
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  /** Takes one token for `key`. Returns false when the bucket is empty. */
  take(key: string, rule: RateRule): boolean {
    const now = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: rule.capacity, updated: now };
    const refill = ((now - bucket.updated) / 60_000) * rule.refillPerMinute;
    bucket.tokens = Math.min(rule.capacity, bucket.tokens + refill);
    bucket.updated = now;
    const allowed = bucket.tokens >= 1;
    if (allowed) bucket.tokens -= 1;
    this.buckets.delete(key); // re-insert to keep Map order = recency
    this.buckets.set(key, bucket);
    if (this.buckets.size > MAX_KEYS) {
      // Evict the least recently used key to bound memory.
      const oldest = this.buckets.keys().next().value;
      if (oldest !== undefined) this.buckets.delete(oldest);
    }
    return allowed;
  }
}
