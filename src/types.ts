export type Disposer = () => void;

export interface Unit<Params = any, Ext = void> {
  watch(watcher: (params: Params, ext: Ext) => void): Disposer;
}

export interface Call<Input, Output = void> {
  (params: Input | Promise<Input>): Output;
}

export type Blocker = () => never;

export interface Action<Input = void, Output = Input> extends Call<
  Input,
  void
> {
  watch<Param>(
    this: Action<Input, Promise<Param>>,
    watcher: (params: Param) => void,
  ): Disposer;
  watch(watcher: (params: Output) => void): Disposer;
  map<Param>(this: Action<Input, Promise<Param>>): Action<Input, Param>;
  map(): Action<Input, Output>;
  map<Mapped, Param>(
    this: Action<Input, Promise<Param>>,
    fn: (params: Param, blocker: Blocker) => Promise<Mapped> | Mapped,
  ): Action<Input, Mapped>;
  map<Mapped>(
    fn: (params: Output, blocker: Blocker) => Promise<Mapped> | Mapped,
  ): Action<Input, Mapped>;
  task<Result, Param>(
    this: Action<Input, Promise<Param>>,
  ): Task<Input, Param, Param>;
  task(): Task<Input, Output, Output>;
  task<Result, Param>(
    this: Action<Input, Promise<Param>>,
    fn: (params: Param, blocker: Blocker) => Promise<Result> | Result,
  ): Task<Input, Param, Result>;
  task<Result>(
    fn: (input: Output, blocker: Blocker) => Promise<Result> | Result,
  ): Task<Input, Output, Result>;
}

export interface Task<Input = void, Params = Input, Result = unknown>
  extends Call<Input, Promise<Result>>, Unit<Params> {
  done: Unit<Result, Params>;
  fail: Unit<Error, Params>;
  end: Unit<Params>;
}

export interface StorePart<State> extends Unit<State> {
  get(): State;
  map<Selected>(mapper: (state: State) => Selected): StorePart<Selected>;
  subscribe(watcher: (state: State) => void): Disposer;
  off: Disposer;
}

export interface Store<State> extends StorePart<State> {
  on<Params extends State, Ext = void>(unit: Unit<Params, Ext>): Store<State>;
  on<Params, Ext = void>(
    unit: Unit<Params, Ext>,
    fn: (state: State, params: Params, ext: Ext) => State,
  ): Store<State>;
  set(state: State): void;
  off(unit?: Unit): Store<State>;
}
