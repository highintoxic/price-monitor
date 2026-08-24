import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('compose topology', () => {
  it('keeps stateful services private', () => {
    const compose = readFileSync('docker-compose.yml', 'utf8');
    const services = compose.split(/^  (?=[a-z-]+:\n)/m);
    const postgres = services.find((service) => service.startsWith('postgres:')) ?? '';
    const redis = services.find((service) => service.startsWith('redis:')) ?? '';
    const openwa = services.find((service) => service.startsWith('openwa:')) ?? '';
    expect(postgres).not.toContain('\n    ports:');
    expect(redis).not.toContain('\n    ports:');
    expect(openwa).not.toContain('\n    ports:');
    expect(compose).toContain('caddy:');
  });
});
