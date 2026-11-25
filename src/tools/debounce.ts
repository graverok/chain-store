export const debounce = <Params, Result>(
  delay: number,
  fn: (params: Params, blocker: any) => Result,
) => {
  let resolve: ((result: Result) => void) | undefined;
  let promise: Promise<Result> | undefined;
  let tmr: number = 0;

  return (params: Params, blocker: any) => {
    tmr && clearTimeout(tmr);
    tmr = setTimeout(() => {
      resolve?.(fn(params, blocker));
      promise = void 0;
      resolve = void 0;
    }, delay) as unknown as number;

    return (
      promise ??
      new Promise<Result>((res) => {
        resolve = res;
      })
    );
  };
};
