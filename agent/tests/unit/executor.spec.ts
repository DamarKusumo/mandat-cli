import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

function makeEvents() {
  return {
    onChunk: vi.fn(),
    onDone: vi.fn(),
  };
}

describe('executeCommand', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('emits chunks and onDone when process closes with code 0', async () => {
    let spawnedChild: Record<string, unknown> | null = null;

    vi.doMock('node:child_process', () => ({
      spawn: () => spawnedChild,
    }));

    // Prepare a fake child that captures listeners
    const stdoutListeners: ((chunk: Buffer) => void)[] = [];
    const stderrListeners: ((chunk: Buffer) => void)[] = [];
    let closeListener: ((code?: number) => void) | null = null;

    spawnedChild = {
      stdout: { on: (ev: string, fn: (chunk: Buffer) => void) => ev === 'data' && stdoutListeners.push(fn) },
      stderr: { on: (ev: string, fn: (chunk: Buffer) => void) => ev === 'data' && stderrListeners.push(fn) },
      on: (ev: string, fn: (code?: number) => void) => ev === 'close' && (closeListener = fn),
      kill: vi.fn(),
    };

    const { executeCommand } = await import('../../../agent/src/services/executor.js');

    const events = makeEvents();
    const result = executeCommand({ script: 'echo hi' } as Record<string, unknown>, events as Record<string, unknown>);

    // simulate stdout/stderr data
    stdoutListeners.forEach((fn) => fn(Buffer.from('out')));
    stderrListeners.forEach((fn) => fn(Buffer.from('err')));

    // simulate close with code 0
    closeListener?.(0);

    expect(events.onChunk).toHaveBeenCalledWith('stdout', 'out');
    expect(events.onChunk).toHaveBeenCalledWith('stderr', 'err');
    expect(events.onDone).toHaveBeenCalledWith(0, true);
    expect(result.executionId).toBeTruthy();
  });

  it('handles undefined close code and default timeout_seconds', async () => {
    let spawnedChild: Record<string, unknown> | null = null;

    vi.doMock('node:child_process', () => ({
      spawn: () => spawnedChild,
    }));

    let closeListener: ((code?: number) => void) | null = null;
    spawnedChild = {
      stdout: { on: () => {} },
      stderr: { on: () => {} },
      on: (ev: string, fn: (code?: number) => void) => ev === 'close' && (closeListener = fn),
      kill: vi.fn(),
    };

    // Use fake timers so the timeout is scheduled but won't wait
    vi.useFakeTimers();

    const { executeCommand } = await import('../../../agent/src/services/executor.js');

    const events = makeEvents();
    executeCommand({ script: 'sleep' } as Record<string, unknown>, events as Record<string, unknown>);

    // simulate close with undefined code
    closeListener?.(undefined);

    expect(events.onDone).toHaveBeenCalledWith(-1, false);
  });
});
