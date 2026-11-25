export type External = [(result: unknown) => void, (error?: Error) => void];
export type Queue = [head: number, ...configs: (() => void)[]];

export type Config = [
  undefined | number,
  undefined | ((params: any, block: never) => Promise<any> | any),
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

const blocker = Symbol() as unknown as never;

const resolver = <Result>(
  response: Promise<Result> | Result,
  callback: (result: Result | Error, failed?: number, blocked?: number) => void,
) => {
  const resolve = (result: Result | never) =>
    result === blocker
      ? callback(Object.assign(new Error(), { name: "ChainBlock" }), 1, 1)
      : callback(result as Result, 0);
  response instanceof Promise
    ? response.then(resolve, callback)
    : resolve(response);
};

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

  const forward = (result: T | Error, aborted = 1) =>
    task
      ? init === config &&
        external?.forEach((ext) => ext?.[aborted](result as Error))
      : (!aborted && emt?.(result),
        (rest as Config[]).forEach((config) =>
          queue.push(() =>
            invoke(result, config, queue, init, external, aborted),
          ),
        ),
        rest.forEach(() => (queue[queue[0]++] as () => void)()));

  try {
    aborted
      ? forward(payload as T | Error, aborted)
      : (task && emt?.(payload),
        (response = fn ? fn(payload, blocker) : payload),
        config[3]
          ?.get(response as Promise<T>)
          ?.push(external?.[0] as External) ??
          (response instanceof Promise &&
            (config[3] = config[3] ?? new Map()).set(response, external),
          task
            ? resolver(
                Promise.resolve(response),
                (result, index = 1, blocked) => {
                  config[3]?.delete(response as Promise<T>);
                  !blocked && (rest[index] as Emitter)?.(result, payload);
                  !blocked && (rest[2] as Emitter)?.(payload);
                  forward(result, index);
                },
              )
            : resolver(response, forward)));
  } catch (e) {
    forward(e as Error);
  }
};
