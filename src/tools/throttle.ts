import type { Blocker } from "chain-store";

export const throttle = <Params, Result>(
  delay: number,
  fn: (params: Params, blocker: Blocker) => Result,
) => {
  let resolve: ((result: Result) => void) | undefined;
  let promise: Promise<Result> | undefined;
  let stored: Params;
  let tmr: number;

  return (params: Params, blocker: Blocker) => {
    if (tmr) {
      stored = params;
      return (
        promise ??
        new Promise<Result>((res) => {
          resolve = res;
        })
      );
    }

    tmr = setTimeout(() => {
      resolve?.(fn(stored as Params, blocker));
      resolve = undefined;
      promise = undefined;
      tmr = 0;
    }, delay) as unknown as number;

    return fn(params, blocker);
  };
};
