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

export const subscriber = (emitter: Emitter[], key: number) => ({
  watch: (fn: Watcher) =>
    (
      emitter[key]?.l ??
      ((emitter[key] = function (this: unknown, ...args: unknown[]) {
        emitter[key].l.forEach((watcher) => watcher.call(this, ...args));
      } as Emitter).l = new Set<Watcher>())
    ).add(fn) &&
    (() => {
      emitter[key].l.delete(fn);
    }),
});

export const invoke = <P, T = P>(
  payload: P | Error | undefined,
  config: Config,
  queue: Queue,
  init: Config,
  external: External[],
  fail?: number,
) => {
  const [task, fn, emt, , ...rest] = config;
  let response: Promise<T> | T;
  let block: Error;

  const resolve = (result: T | Error, index = block ? 1 : 0, call = 1) => {
    config[3]?.delete(response as Promise<T>);
    task
      ? (call &&
          !block &&
          ((rest[index] as Emitter)?.(result, payload),
          (rest[2] as Emitter)?.(payload)),
        init === config &&
          external.forEach((ext) => ext[index]((block ?? result) as Error)))
      : (!index && emt?.(result),
        (rest as Config[]).forEach((config) =>
          queue.push(() =>
            invoke(block ?? result, config, queue, init, external, index),
          ),
        ),
        rest.forEach(() => (queue[queue[0]++] as () => void)()));
  };

  try {
    fail
      ? resolve(payload as T | Error, fail, 0)
      : (task && emt?.(payload),
        (response = fn
          ? fn(
              payload,
              (() => ((block = new Error()).name = "ChainBlock")) as Blocker,
            )
          : payload),
        config[3]?.get(response as Promise<T>)?.push(external[0] as External) ??
          (response instanceof Promise &&
            (config[3] = config[3] ?? new Map()).set(response, external),
          response instanceof Promise || task
            ? Promise.resolve(response).then(resolve, (e) => resolve(e, 1))
            : resolve(response)));
  } catch (e) {
    resolve(e as Error, 1, 0);
  }
};
