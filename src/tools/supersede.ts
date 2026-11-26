import type { Blocker } from "chain-store";

export const supersede = <Result, Params>(
  request: (params: Params, init: { signal: AbortSignal }) => Promise<Result>,
) => {
  let abortController: AbortController | undefined;
  return (params: Params, blocker: Blocker) => {
    abortController?.abort();
    abortController = new AbortController();

    const res = request(params, { signal: abortController.signal });

    if (!(res instanceof Promise)) {
      abortController = void 0;
      return res;
    }

    return new Promise<Result>((resolve, reject) => {
      res.then(resolve).catch((error: Error) => {
        if (error && error.name === "AbortError") resolve(blocker());
        reject(error);
      });
    });
  };
};
