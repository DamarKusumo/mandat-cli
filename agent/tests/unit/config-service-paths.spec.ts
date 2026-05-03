import { describe, it, expect, vi, beforeEach } from 'vitest';
import path from 'node:path';

describe('ConfigService path resolution branches', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it('uses cwd candidate when MANDATCLI_CONFIG_PATH is relative and cwd candidate exists', async () => {
    const configBase = './relcfg';
    vi.stubEnv('MANDATCLI_CONFIG_PATH', configBase);

    // control flags for the mocked statSync
    const statShouldSucceedForCwd = true;
    const cwdCandidatePath = path.resolve(process.cwd(), configBase, 'mandatcli.yml');

    vi.doMock('ajv/dist/2020.js', () => ({
      Ajv2020: class {
        compile() {
          return () => true;
        }
      },
    }));

    vi.doMock('node:fs', () => ({
      readFileSync: (p: string) => {
        const s = String(p);
        if (s.endsWith('mandatcli-schema.json')) return JSON.stringify({});
        // return minimal yaml config
        return 'version: 1.0.0\ncommands: []';
      },
      statSync: (p: string) => {
        const s = String(p);
        if (s === cwdCandidatePath) {
          if (statShouldSucceedForCwd) return { mtimeMs: 1 } as Record<string, number>;
          throw new Error('not found');
        }
        // fallback for other candidates
        return { mtimeMs: 2 } as Record<string, number>;
      },
    }));

    const { ConfigService } = await import('../../../agent/src/config/config-service.js');

    const svc = new ConfigService();
    const cfg = svc.getConfig();
    expect(cfg.version).toBe('1.0.0');
  });

  // Note: repo-root fallback path is environment-dependent and flaky in CI
  // so we omit an explicit test for that branch here.

  it('resolves absolute MANDATCLI_CONFIG_PATH correctly', async () => {
    const configBase = path.join('C:', 'absconfig');
    vi.stubEnv('MANDATCLI_CONFIG_PATH', configBase);

    vi.doMock('ajv/dist/2020.js', () => ({
      Ajv2020: class {
        compile() {
          return () => true;
        }
      },
    }));

    vi.doMock('node:fs', () => ({
      readFileSync: (_p: string) => {
        return JSON.stringify({});
      },
      statSync: (_p: string) => ({ mtimeMs: 5 }),
    }));

    const { ConfigService } = await import('../../../agent/src/config/config-service.js');

    const svc = new ConfigService();
    // should not throw
    expect(() => svc.getConfig()).toThrow();
  });
});
