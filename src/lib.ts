import { Blocker } from "./types.js";

export type External = [(result: unknown) => void, (error?: Error) => void];
export type Queue = [head: number, ...configs: (() => void)[]];

export type Config = [
  undefined | number,
  undefined | ((params: any, blocker: Blocker) => Promise<any> | any),
  undefined | Emitter,
  undefined | Map<Promise<unknown>, External[]>,
  ...(Config | Emitter)[],
];

export type Watcher = (...args: unknown[]) => void;

export interface Emitter extends Watcher {
  l: Set<Watcher>;
}

export const subscriber = (emitter: Emitter[], key = 0) => ({
  watch: (fn: Watcher) => {
    if (!emitter[key]) {
      emitter[key] = function (this: unknown, ...args: unknown[]) {
        emitter[key].l.forEach((watcher) => watcher.call(this, ...args));
      } as Emitter;
      emitter[key].l = new Set<Watcher>();
    }
    emitter[key].l.add(fn);
    return () => {
      emitter[key].l.delete(fn);
    };
  },
});

const resolver = <Result>(
  response: Promise<Result> | Result,
  callback: (result: Result | Error, failed?: number) => void,
) =>
  response instanceof Promise
    ? response.then(callback, (e) => callback(e, 1))
    : callback(response);

const blocker = () => Object.assign(new Error(), { name: "ChainBlock" });

export const invoke = <P, T = P>(
  payload: P | Error | undefined,
  config: Config,
  queue: Queue,
  init: Config,
  external?: External[],
  aborted?: number,
) => {
  const [task, fn, emt, , ...rest] = config;
  let response: Promise<T> | T;
  let block: Error;

  const forward = (result: T | unknown, aborted = block ? 1 : 0) =>
    task
      ? init === config &&
        external?.forEach((ext) => ext?.[aborted]((block ?? result) as Error))
      : (!aborted && emt?.(result),
        (rest as Config[]).forEach((config) =>
          queue.push(() =>
            invoke(block ?? result, config, queue, init, external, aborted),
          ),
        ),
        rest.forEach(() => (queue[queue[0]++] as () => void)()));

  try {
    aborted
      ? forward(payload as T | Error, aborted)
      : (task && emt?.(payload),
        (response = fn
          ? fn(payload, (() => (block = blocker())) as Blocker)
          : payload),
        config[3]
          ?.get(response as Promise<T>)
          ?.push(external?.[0] as External) ??
          (response instanceof Promise &&
            (config[3] = config[3] ?? new Map()).set(response, external),
          task
            ? resolver(Promise.resolve(response), (result, index) => {
                config[3]?.delete(response as Promise<T>);
                !block && (rest[index ?? 0] as Emitter)?.(result, payload);
                !block && (rest[2] as Emitter)?.(payload);
                forward(result, index);
              })
            : resolver(response, forward)));
  } catch (err) {
    forward(err, 1);
  }
};
