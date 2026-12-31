import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClock } from './clock.js';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('createClock', () => {
    it('ticks once within the first minute, then every minute, until stopped', () => {
        const tick = vi.fn();
        const stop = createClock(tick);

        expect(tick).not.toHaveBeenCalled();

        vi.advanceTimersByTime(60_000);
        expect(tick).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(60_000);
        expect(tick).toHaveBeenCalledTimes(2);

        stop();
        vi.advanceTimersByTime(180_000);
        expect(tick).toHaveBeenCalledTimes(2);
    });

    it('never ticks when stopped before the first minute', () => {
        const tick = vi.fn();

        createClock(tick)();
        vi.advanceTimersByTime(120_000);

        expect(tick).not.toHaveBeenCalled();
    });
});
