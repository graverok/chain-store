import {
  invoke,
  subscriber,
  type Config,
  type External,
  type Emitter,
} from "./lib.js";
import { type Action, Blocker } from "./types.js";

const createChain = <Input = void, Output = Input>(
  fn?: (params: any, blocker: Blocker) => Promise<any> | any,
  start?: Config,
  prev?: Config,
  task?: number,
) => {
  const config: Config = [task, fn, , ,];
  prev?.push(config);

  return Object.assign(
    (input: Input) => {
      let external: External[] = [];
      let promise: Promise<unknown> | undefined;
      task &&
        (promise = new Promise<unknown>(
          (...args) => (external = [args]),
        )).catch(() => {});
      invoke(input, start ?? config, [1], config, external);
      return promise;
    },
    subscriber(config as unknown as Emitter[], 2),
    task
      ? {
          done: subscriber(config as unknown as Emitter[], 4),
          fail: subscriber(config as unknown as Emitter[], 5),
          end: subscriber(config as unknown as Emitter[], 6),
        }
      : {
          map: <Result>(fn?: (params: Output) => Promise<Result> | Result) =>
            createChain<Input, typeof fn extends void ? Output : Result>(
              fn,
              start ?? config,
              config,
            ),
          task: <Result>(fn?: (params: Output) => Promise<Result> | Result) =>
            createChain<Input, typeof fn extends void ? Output : Result>(
              fn,
              start ?? config,
              config,
              1,
            ),
        },
  );
};

export const chain = <Input = void, Output = Input>(
  fn?: (params: Input, blocker: Blocker) => Promise<Output> | Output,
) => createChain<Input, Output>(fn) as Action<Input, Output>;
