import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/server/env';

describe('server environment', () => {
  it('has safe development defaults', () => {
    const env = parseEnv({});
    expect(env.MAIL_TRANSPORT).toBe('log');
    expect(env.siteOrigin).toBe('http://localhost:4321');
  });

  it('refuses an unsafe production configuration, listing every problem', () => {
    expect(() => parseEnv({ NODE_ENV: 'production', SITE_URL: 'http://x.test', SHOP_DATABASE_PATH: ':memory:' })).toThrowError(
      /MAIL_TRANSPORT must be postmark[\s\S]*https[\s\S]*POSTMARK_WEBHOOK_USER[\s\S]*:memory:/,
    );
    expect(() => parseEnv({ MAIL_TRANSPORT: 'postmark' })).toThrow(/POSTMARK_SERVER_TOKEN is required/);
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
