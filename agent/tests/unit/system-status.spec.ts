import { describe, it, expect, vi } from 'vitest';
import { getSystemStatus } from '../../../agent/src/routes/system-status.js';

function makeRes() {
  const json = vi.fn();
  return { json } as unknown as { json: (body: unknown) => void };
}

describe('getSystemStatus', () => {
  it('returns cpu and memory payload', () => {
    const req = {} as Record<string, unknown>;
    const res = makeRes();

    getSystemStatus(req, res as Record<string, unknown>);

    expect(res.json).toHaveBeenCalled();
    const payload = (res.json as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0] as Record<string, unknown>;

    expect(payload).toHaveProperty('cpu');
    expect(payload).toHaveProperty('memory');
    expect(typeof payload.cpu.cores).toBe('number');
    expect(typeof payload.memory.total_bytes).toBe('number');
    expect(typeof payload.memory.free_bytes).toBe('number');
    expect(typeof payload.memory.used_bytes).toBe('number');
  });
});
