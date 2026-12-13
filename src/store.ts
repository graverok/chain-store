import { subscriber, type Emitter, type Watcher } from "./lib.js";
import type { Disposer, Store, StorePart, Unit } from "./types.js";

const createStore = <State, Parent extends unknown | void = void>(
  state: State,
  propagate?: (set: (state: State) => void) => { off: () => void },
): Parent extends void ? Store<State> : StorePart<State> => {
  const emt = [] as Emitter[];
  let maps: Map<(m: any) => void, (s: State) => any>;
  let ons: Map<Unit<unknown, unknown>, Disposer> | null;

  const set = (next: State, ...args: unknown[]) => {
    state !== next && ((state = next), emt[0]?.call(args, state));
    maps?.forEach((mapper, set) => set(mapper(state)));
  };

  const store = {
    ...subscriber(emt, 0),
    subscribe: (watcher: Watcher) => (watcher(state), store.watch(watcher)),
    get: () => state,
    map: <Selector>(fn: (state: State) => Selector) =>
      createStore<Selector, State>(
        fn(state),
        (set) => (
          (maps = maps ?? new Map()).set(set, fn),
          {
            off() {
              maps.delete(set);
            },
          }
        ),
      ),
    ...(propagate?.(set) ?? {
      off: (unit?: Unit) => (
        unit
          ? (ons?.get(unit)?.(), ons?.delete(unit))
          : (ons?.forEach((off) => off()), (ons = null)),
        store
      ),
      on: <P extends State, X>(
        unit: Unit<P, X>,
        fn: (state: State, payload: P, ext: X) => State = (_, payload) =>
          payload as State,
      ) => (
        ons?.get(unit)?.(),
        (ons = ons ?? new Map()).set(
          unit,
          unit.watch((...args) => set(fn(state, ...args), unit, ...args)),
        ),
        store
      ),
      set,
    }),
  } as unknown as Parent extends void ? Store<State> : StorePart<State>;

  return store;
};

export const store = <State>(initial: State) => createStore<State>(initial);
