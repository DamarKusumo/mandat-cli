import { describe, it, expect, vi } from 'vitest';

describe('ConfigService validation failure', () => {
  it('throws a descriptive error when schema validation fails', async () => {
    vi.resetModules();

    vi.doMock('ajv/dist/2020.js', () => ({
      Ajv2020: class {
        compile() {
          const fn = (() => false) as unknown as { errors: { instancePath: string; message: string }[] };
          fn.errors = [{ instancePath: '/commands', message: 'must be array' }];
          return fn;
        }
      },
    }));

    vi.doMock('node:fs', () => ({
      readFileSync: (_p: string) => JSON.stringify({}),
      statSync: (_p: string) => ({ mtimeMs: 1 }),
    }));

    vi.doMock('js-yaml', () => ({ default: { load: () => ({ commands: [] }) } }));

    const { ConfigService } = await import('../../../agent/src/config/config-service.js');

    const svc = new ConfigService();
    expect(() => svc.getConfig()).toThrow(/schema validation failed/);
  });
});
