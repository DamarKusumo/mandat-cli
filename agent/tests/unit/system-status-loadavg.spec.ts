import { describe, it, expect, vi } from 'vitest';

function makeRes() {
  const json = vi.fn();
  return { json } as unknown as { json: (body: unknown) => void };
}

describe('getSystemStatus - loadavg missing', () => {
  it('uses 0 when loadavg[0] is undefined', async () => {
    vi.resetModules();
    vi.doMock('node:os', () => ({
      default: {
        totalmem: () => 1000,
        freemem: () => 250,
        loadavg: () => [],
        cpus: () => [{}, {}],
      },
    }));

    const { getSystemStatus } = await import('../../../agent/src/routes/system-status.js');

    const res = makeRes();
    getSystemStatus({} as Record<string, unknown>, res as Record<string, unknown>);

    expect(res.json).toHaveBeenCalled();
    const payload = (res.json as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0] as Record<string, unknown>;
    expect(payload.cpu.load_average_1m).toBe(0);
    expect(payload.cpu.cores).toBe(2);
  });
});
