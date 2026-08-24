import { describe, expect, it } from 'vitest';
import { loadConfig } from './index.js';

describe('loadConfig', () => {
  it('rejects missing required secrets', () => {
    expect(() => loadConfig({ NODE_ENV: 'test' })).toThrow();
  });

  it('uses the default Indian delivery pincode', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD: 'secret',
      SESSION_SECRET: '12345678901234567890123456789012',
      DATABASE_URL: 'postgres://localhost/price_monitor',
      REDIS_URL: 'redis://localhost:6379',
    });

    expect(config.defaultPincode).toBe('395007');
  });
});
