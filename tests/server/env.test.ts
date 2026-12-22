import { describe, expect, it } from 'vitest';
import { COMMERCE } from '../../src/data/commerce';
import { parseEnv } from '../../src/server/env';

const setMode = (mode: string) => ((COMMERCE as { checkoutMode: string }).checkoutMode = mode);

describe('server environment', () => {
  it('has safe development defaults', () => {
    const env = parseEnv({});
    expect(env.MAIL_TRANSPORT).toBe('log');
    expect(env.siteOrigin).toBe('http://localhost:4321');
  });

  it('refuses an unsafe production configuration, listing every problem', () => {
    setMode('enquiry');
    expect(() => parseEnv({ NODE_ENV: 'production', SITE_URL: 'http://x.test', SHOP_DATABASE_PATH: ':memory:' })).toThrowError(
      /MAIL_TRANSPORT must be postmark[\s\S]*https[\s\S]*POSTMARK_WEBHOOK_USER[\s\S]*:memory:/,
    );
    expect(() => parseEnv({ MAIL_TRANSPORT: 'postmark' })).toThrow(/POSTMARK_SERVER_TOKEN is required/);
  });

  it('lets a closed shop run in production without email, but still requires https', () => {
    setMode('closed');
    expect(() => parseEnv({ NODE_ENV: 'production', SITE_URL: 'https://x.test', MAIL_TRANSPORT: 'postmark' })).not.toThrow();
    expect(() => parseEnv({ NODE_ENV: 'production', SITE_URL: 'http://x.test' })).toThrow(/https/);
    setMode('enquiry');
    expect(() => parseEnv({ NODE_ENV: 'production', SITE_URL: 'https://x.test', MAIL_TRANSPORT: 'postmark' })).toThrow(/POSTMARK_SERVER_TOKEN/);
  });

  it('accepts a complete production configuration', () => {
    const env = parseEnv({
      NODE_ENV: 'production',
      SITE_URL: 'https://nexttechnologygate.com',
      MAIL_TRANSPORT: 'postmark',
      POSTMARK_SERVER_TOKEN: 't',
      POSTMARK_WEBHOOK_USER: 'u',
      POSTMARK_WEBHOOK_PASSWORD: 'p',
      SHOP_DATABASE_PATH: '/var/lib/ntg/shop.db',
    });
    expect(env.siteOrigin).toBe('https://nexttechnologygate.com');
  });
});

describe('payment configuration', () => {
  it('refuses live Stripe keys unless explicitly allowed', () => {
    expect(() => parseEnv({ STRIPE_SECRET_KEY: 'sk_live_x', STRIPE_WEBHOOK_SECRET: 'whsec_x' })).toThrow(/live key/);
    expect(() => parseEnv({ STRIPE_SECRET_KEY: 'sk_live_x', STRIPE_WEBHOOK_SECRET: 'whsec_x', STRIPE_ALLOW_LIVE_KEYS: '1' })).not.toThrow();
    expect(() => parseEnv({ STRIPE_SECRET_KEY: 'sk_test_x' })).toThrow(/STRIPE_WEBHOOK_SECRET is required/);
  });
});
