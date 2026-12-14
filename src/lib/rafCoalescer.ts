export type FrameScheduler = (callback: () => void) => number;
export type FrameCanceller = (frameId: number) => void;

/** 合併同一影格內的多次更新，只把最新值交給畫面更新函式。 */
export function createRafCoalescer<T>(
  consume: (value: T) => void,
  scheduleFrame: FrameScheduler,
  cancelFrame: FrameCanceller,
): { push: (value: T) => void; cancel: () => void } {
  let frameId: number | null = null;
  let pendingValue: T | undefined;
  let hasPendingValue = false;

  const flush = () => {
    frameId = null;
    if (!hasPendingValue) return;
    const value = pendingValue as T;
    pendingValue = undefined;
    hasPendingValue = false;
    consume(value);
  };

  return {
    push(value) {
      pendingValue = value;
      hasPendingValue = true;
      if (frameId !== null) return;
      frameId = scheduleFrame(flush);
    },
    cancel() {
      if (frameId !== null) cancelFrame(frameId);
      frameId = null;
      pendingValue = undefined;
      hasPendingValue = false;
    },
  };
}
