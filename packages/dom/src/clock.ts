/**
 * Calls `onTick` at the start of every minute, so the now line and `data-past` change when the
 * clock does. Returns the function that stops it. Client only: a server never disposes it.
 */
export function createClock(onTick: () => void): () => void {
    let ticker: ReturnType<typeof setInterval> | undefined;
    const untilNextMinute = 60_000 - (Temporal.Now.instant().epochMilliseconds % 60_000);
    const aligner = setTimeout(() => {
        onTick();
        ticker = setInterval(onTick, 60_000);
    }, untilNextMinute);

    return () => {
        clearTimeout(aligner);
        clearInterval(ticker);
    };
}
