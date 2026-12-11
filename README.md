<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/chain-store-dark.svg?sanitize=true"/>
  <img src="./docs/chain-store-light.svg?sanitize=true#gh-light-mode" />
</picture>


#### Event-based state manager.<br/>Tiny in size. Big on capabilities.
- Actions with pre-bound chains of transformations and filters;
- Asynchronous tasks for business logic;
- Granular stores that can be watched in full or in part;
- Customizable synchronization between stores, actions, and tasks;
- Separate adapters for **React**, **Preact**, **Solid**, **Vue**, and **Angular**; built-in support for **Svelte**;
- Small: **678 bytes** minified & brotlied, with zero dependencies.
- Tools to **sync** stores across tabs, **log** state changes, and more.

## Overview

The main goal of chain-store is to move application logic into actions. A chain of transformations and filters lets you handle complex operations in a single call, before fetching data from a server or updating the page.

Everything in chain-store works through events. Calling a chain and updating a store are both events, and you can watch either of them to run any logic. A store update can trigger a chain, and a chain can update stores. 

Watchers can be started and stopped at any time, and you can watch a whole store or just a part of it. This lets independent parts of an application stay connected as the logic grows.

```ts
import { chain, store } from "chain-store";

const $counter = store({ count: 0 });
const change = chain((n: number) => $counter.get().count + n);

$counter.on(change, (state, count: number) => ({ ...state, count }))

$counter.map(state => state.count)
  .watch((count) => console.log(`Count is: ${count}`));

change(1); //=> "Count is: 1"
```


### Installation

```sh
npm install chain-store
```

### Table of contents
- [**Action**](#action)
- [**Task**](#task)
- [**Store**](#store)
- **Frameworks**: [React (Preact)](#react-preact) • [Solid](#solid) • [Vue](#vue) • [Svelte](#svelte) • [Angular](#angular)</small><br/>
- [**Chain life cycle**](#chain-life-cycle)<br/>
- [**Types summary**](#types-summary)<br/>
- [**Tools**](#tools)  `sync` `log` `dedupe` `supersede` `throttle` `debounce`

<br/>

## Action

An **action** takes an `Input` and transforms it into an `Output` using a callback function.
The callback is optional. If not provided, the action passes its input through as its output.


```ts
import { chain, type Action } from "chain-store";

const parse: Action<string, number> = chain((val: string) => +val);
const same: Action<number, number> = chain<number>();

parse.watch((parsed: number) => console.log(parsed));
same.watch((value: number) => console.log(value));

parse("5");  //=> 5
same(5);    //=> 5
```

### Chaining

You can transform the input further by chaining action with the `.map` method. It accepts a callback like the one passed to chain and transforms the value produced by the previous action.

```ts
// Action<number, string[]>
const action = chain((value: number) => value * 2)
  .map((doubled: number) => doubled.toString())
  .map((value: string) => [value]);
```

You can keep the entire chain in one action or save intermediate actions as separate references and subscribe to any of them.
All actions in a chain refer to the same complete chain. Calling any action in the chain runs every command from the beginning and produces the same final result.


```ts
const double = chain((n) => n * 2);
const toString = double.map((n) => n.toString());

double.watch((output) => console.log(`double is: ${output}`));
toString.watch((output) => console.log(output));

toString(10);   //=> 20
                //=> "20"
```
If you want one-way connection create separate chains and connect one to another with `.watch`.

```ts
const source = chain<number>();
const target = chain((n: number) => n * 2);

/** Calling source will trigger target,
 *  but calling target won't trigger source*/
source.watch(target);
```

### Blocking

A command can also stop the chain. Each command receives a `Blocker` function as second argument. Call it to prevent the action from emitting a value or executing any further.

```ts
const filter = chain((value: number, block: Blocker) => {
  if (value < 0) block();
  return value;
});

filter.watch(console.log)

filter(10);    //-> 10
filter(-10);   /* No output */
```

### Async commands

A chain can include asynchronous callbacks. A returned promise is resolved before its result is passed down the chain. If a callback throws an error or its promise is rejected, execution stops.
If a callback returns the same promise instance (`===`) as one already in flight, the duplicate is opted out.

```ts
const action = chain()
  .map(async (n: number) => n.toString());
```

<br/>

## Task

A task is the logical endpoint of a chain and is designed for business logic. Create a task by extending the chain with `.task` method.

```ts
import { chain, type Task } from "chain-store";
import { fetchUsers, type User } from "./api";

const loadUsers: Task<number, string, User[]> = chain<number>()
  .map((page: number) => `/users/?page=${page}`)
  .task(fetchUsers);
```

Task works exactly as an Action but always runs asynchronously, even with a synchronous callback, 
and it has a different emission mechanism that gives you full control over its execution. 


```ts
task: Task<Input, Params, Result>;

/* Emits on call */
task.watch((params: Params) => {...});

/* Emits on success */
task.done.watch((result: Result, params: Params) => {...});

/* Emits on failure */
task.done.watch((error: Error, params: Params) => {...});

/* Emits on settling */
task.end.watch((params: Params) => {...});
```


### Task call 

Calling a task also returns a `Promise<Result>`, so you can track its execution at the call site.
Unlike emissions, which can be skipped when a call is filtered, deduplicated, or fails inside a chain, the returned Promise always settles, either with success or with an error.

```ts
try {
  const users: User[] = await loadUsers(1);
} catch (err) {
  console.error(err);
}
```

<br/>

## Store

Store is designed to be small and granular. They can hold any type of data—objects, arrays,
functions, or anything else. 

When creating a store, you must specify its initial state. Use the `.set(nextState)` method to set a new state and `.get()` to read it.
```ts
import { store } from "chain-store";

type User = { name: string };
const $user = store<User>({ name: "Adam" });

$user.set({ name: "Eve"});
console.log($user.get());         //=> { name: "Eve" }
```

Store changes are emitted the same way actions and tasks emit. Use the `.watch` method to watch store changes.
```ts
$user.watch((state: User) => {
  console.log(state.name);      
});
```

A store also have `.subscribe` method differs from `.watch` only by immediate
invoking subscription callback with current state value.

---

### Subscription updates

A store can be updated by actions, tasks, or other stores with `.on`/`.off` methods.

```ts
type Data = { name: string };

const $data = store<Data>({ name: "chain" });
const $state = store<{ data: Data }>({ data: $data.get() });

$state.on($data, (state, data) => {
  return { ...state, data };
});

/** Update the store from a task */
const task = chain<string>().task(
  (name: string) => ({ name: name.toUpperCase() })
);

$data
  .on(task, (state: Data, name: string) => ({ ...state, name }))
  .on(task.done, (_, result: Data) => result);

$state.watch(state => {
  console.log(state.data.name);
});

$data.set({ name: "store" });             //=> "store"

task("test");                             //=> "test"
                                          // => "TEST"

/** Unsubscribe */
$state.off($data);
$data.off(); /* Removes all subscriptions */
```


### Partial Stores

Use `.map` on a store to get part of its state. Partial stores are read-only and
cannot be updated directly.

```ts
const $store = store({ data: { name: "part" } });
const $partial = $store.map(state => state.data);

console.log($partial.get());              //=> { name: "part" }

$partial.watch((part: { name: string }) => {
  console.log(part.name);
});

$store.set({ data: { name: "test" } });   //=> "test"
$store.set({ data: $partial.get() });     /* No output: the partial state hasn't changed */
```

Before nullifying a partial store, make sure to call its `.off()` method to dispose of its subscriptions.

---

### Mutability

Stores let you mutate state within updater callbacks while notifying watchers only when the watched value changes. Changes are detected using strict equality (`===`).

```ts
import { chain, store } from "chain-store";

type Data = { name: string };

const setUser = chain<Data>();
const setName = chain<string>();

const $store = store<Data>({ name: "chain" });

$store
  .on(setUser, (_, data: Data) => data)
  .on(setName, (state: Data, name: string) => {
    state.name = name;                    /* Mutate the state */
    return state;                         /* A return value is still required */
  });

$store.watch(data => console.log("data changed"));
$store.map(user => user.name).watch(() => console.log("name changed"));

setUser({ name: "store" });               //=> "data changed"
                                          //=> "name changed"
setName("test");                          //=> "name changed"
setUser({ name: "test" });                //=> "data changed"
setUser($store.get());                    /* No output: nothing changed */
```

<br/>

## Frameworks

<span id="react-preact"/>

### React<small><sup> `v16.8+`</sup></small> / Preact<small><sup> `v10+`</sup></small>

```shell
npm install chain-store @chain-store/react

npm install chain-store @chain-store/preact
```
React and Preact adapters re-export the core API and types extending `store` with **.use()** hook.

```tsx
import { chain, store, type Store } from "@chain-store/react";

/* Store */
const $counter: Store<number> = store({ count: 0 });

const change = chain<number>()
  .map((inc: number) => $counter.get().count + inc)
  .map((total: number, block: Blocker) => total < 0 ? block() : total);

$counter.on(change, (state, count: number) => {
  return {...state, count }
});

/* App */
const App = () => {
  const count = $counter.use(state => state.count);

  return <>
    <button onClick={() => change(-1)}>Decrement</button>
    <strong>Counter: {count}</strong>
    <button onClick={() => change(1)}>Increment</button>
  </>;
};
```

The `use` hook accepts two optional arguments: a state mapper and
a dependency array to control subscription.

- **use**`<R = State>`(map?: `(state: State) => R`, deps?: `DependencyList`): `R`

---
<span id="solid"/>

### Solid<small><sup> `v1.x`</sup></small>

```shell
npm install chain-store @chain-store/solid
```

Solid adapter re-export the core API and types extending `store` with **.use()** hook.

```tsx
import { chain, store, type Store } from "@chain-store/solid";

/* Store */
const $counter: Store<number> = store({ count: 0 });

const change = chain<"plus" | "minus">()
  .map(val => val === "plus" ? 1 : -1)
  .map((val: number) => $counter.get().count + val)
  .map((count: number, block: Blocker) => count < 0 ? block() : count);

$counter.on(change, (state, count: number) => {
  return {...state, count }
});

/* App */
const App = () => {
  const count = $counter.use(state => state.count)

  return <>
    <button onClick={() => change("minus")}>Decrement</button>
    <strong>Counter: {count()}</strong>
    <button onClick={() => change("plus")}>Increment</button>
  </>;
};
```

The `use` hook accepts optional state mapper.

- **use**`<R = State>`(map?: `(state: State) => R`): `Accessor<R>`

---

<span id="vue"/>

### Vue<small><sup> `v3.3+`</sup></small>

```shell
npm install chain-store @chain-store/vue
```

Vue adapter re-export the core API and types extending `store` with **.use()** hook.

```vue
<script lang="ts">
  import { chain, store, type Store } from "@chain-store/vue";

  /* Store */
  const $counter: Store<number> = store({ count: 0 });

  const change = chain<"plus" | "minus">()
    .map(val => val === "plus" ? 1 : -1)
    .map((val: number) => $counter.get().count + val)
    .map((count: number, block: Blocker) => count < 0 ? block() : count);

  $counter.on(change, (state, count: number) => {
    return {...state, count }
  });
</script>

<script setup lang="ts">
  const count = $counter.use(state => state.count);
</script>

<template>
  <button :click="() => change('minus')">Decrement</button>
  <strong>Counter: {{ count }}</strong>
  <button :click="() => change('plus')">Increment</button>
</template>
```

The `use` hook accepts two optional arguments: a state mapper and
a dependency array to control subscription.

- **use**`<R = State>`(map?: `(state: State) => R`, deps?:  `WatchSource<unknown>[]`): `DeepReadonly<Ref<R>>`



---
<span id="svelte"/>

### Svelte<small><sup> `v4+`</sup></small>

Svelte works out of the box because `chain-store` implements Svelte’s store contract.

```svelte
<script lang="ts">
  import { store, chain } from "chain-store";
  
  const counter: Store<number> = store({ count: 0 });

  const change = chain<"plus" | "minus">()
    .map(val => val === "plus" ? 1 : -1)
    .map((val: number) => counter.get().count + val)
    .map((count: number, block: Blocker) => count < 0 ? block() : count);
  
  counter.on(change, (state, count: number) => {
    return {...state, count }
  });
  
  const count = counter.map(state => state.count);
</script>

<button onclick={() => change("plus")}>Increment</button>
<strong>Counter: {$count}</strong>
<button onclick={() => change("minus")}>Decrement</button>
```
---

<span id="angular"/>

### Angular<small><sup> `v16+`</sup></small>

```shell
npm install chain-store @chain-store/angular
```

Angular adapter re-export the core API and types extending `store` with **.use()** hook.

```ts
import { chain, store, type Store } from "@chain-store/angular";
import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";

/* Store */
const $counter: Store<number> = store({ count: 0 });

const change = chain<"plus" | "minus">()
  .map(val => val === "plus" ? 1 : -1)
  .map((val: number) => $counter.get().count + val)
  .map((count: number, block: Blocker) => count < 0 ? block() : count);

$counter.on(change, (state, count: number) => {
  return {...state, count }
});

/* App */
@Component({
  selector: "app-root",
  standalone: true,
  template: `
    <button (click)="decrement()">Decrement</button>
    <strong>Counter: {{ count() }}</strong>
    <button (click)="increment()">Increment</button>
  `,
})

export class AppComponent {
  readonly count = $counter.use((state) => state.count);

  decrement(): void {
    change("minus");
  }

  increment(): void {
    change("plus");
  }
}
```

The `use` hook accepts optional state mapper.

- **use**`<R = State>`(map?: `(state: State) => R`): `Signal<R>`

<br/>

## Chain life cycle

Every chain has a queue of callbacks. Each `.map` or `.task` method adds a callback to the queue. 
Actions with fewer callbacks run and emit earlier. Task's `.done`, `.fail` and `.end` are asynchronous and emit at the end. 

```js
const act1 = chain();                     // 0 commands 
const act2 = act1.map().map();            // 2 commands 
const act3 = act1.map()                   // 1 command 
const task1 = act3.task()                 // 2 commands 
const act4 = act2.map()                   // 3 commands 

/* act1 -> act3 -> act2 -> task1 -> act4 -> task1.done -> task1.end */
```

Every action in the chain emits its output *before* passing it down the chain. As a result, all watchers are notified before the next command runs.

```@ts
const act1 = chain<number>();
const $store = store<number>(0).on(act1, (_, n) => n);

const act2 = act1.map(() => $store.get());  /* returns act1 output value */
```

<br/>

## Types summary

**Call**`<Input, Output = void>: (input: Promise<Input> | Input) => Output`<br/>

---

**Unit**`<Param, Ext = void>`
- **watch**:`(fn: (param: Param, ext: Ext) => void): Disposer`<br/>
  Subscribes `fn` to the unit's emitter and returns a `Disposer`: a void function
  that removes the subscription.

---
### Action`<Input, Output>`<br/>

- extends **Call**`<Input, void>`<br/>


- extends **Unit**`<Output>`<br/>
  Emits `Output` when the action completes.


- **map**:`(fn?: <Mapped>(param: Output, block: Blocker) => Promise<Mapped> | Mapped): Action<Input, Mapped>`<br/>
  Creates a new action that transforms `Output` into `Mapped`.


- **task**:`(fn?: <Result>(param: Output, block: Blocker) => Promise<Result>): Task<Input, Output, Result>`<br/>
  Creates a `Task` with the provided asynchronous command.

---

### **Task**`<Input, Params, Result>`<br/>
- extends **Call**`<Input, Promise<Result>>`<br/>
  Returns a `Promise<Result>` when called.


- extends **Unit**`<Param>`<br/>
  Emits `Params` when the command is called.


- **done**:`Unit<Result, Params>`<br/>
  Emits `Result` and `Params` when the task's promise resolves.


- **fail**:`Unit<Error, Params>`<br/>
  Emits `Error` and `Params` when the task's promise rejects.


- **end**: `Unit<Params>`<br/>
  Emits `Params` when the task's promise settles.

---

### **Store**`<State>`
- extends **Unit**`<State>`<br/>
  Emits `State` when the state changes, as determined by strict equality (`===`).


- **get**:`() => State`<br/>
  Returns the current state.


- **set**:`(next: State) => void`<br/>
  Sets the store's state.


- **on**:`<P, X = void>(unit: Unit<P, X>, fn: (state: State, params: P, ext: X) => State): Store<State>`<br/>
  Subscribes the store to a unit's emitter. `fn` must return the next state. Only one subscription per unit is allowed at a time. If unit emits `State`, you don't need to specify second parameter.


- **off**:`(unit?: Unit): Store<State>`<br/>
  Unsubscribes the store from a unit. If no unit provided, all store's subscriptions will be disposed.


- **map**: `(mapper: <Mapped>(state: State) => Mapped): StorePart<Mapped>`<br/>
  Creates a read-only store (without `.on`, or `.set`) that holds the mapped value and updates automatically when the parent store changes.<br/>


- **subscribe**:`(fn: (state: State) => void): Disposer`<br/>
  Like `.watch`,  but immediately invokes the callback with the current state value.

<br/>

## Tools

```shell
npm install @chain-store/tools
```

### sync`(stores, match?, compare?, scope?)`
Synchronizes stores across browser tabs using `BroadcastChannel`.

```ts
import { sync } from "@chain-store/tools";

const $name = store("Ada");
const $items = store([]);

sync({ $name, $items });
```

[**Full specs**](https://github.com/graverok/chain-store/tree/main/src/tools/README.md#sync)

---

### log`(stores, units, scope?)`
Logs chain emissions and store updates to `Redux DevTools`.


```ts
import { log } from "@chain-store/tools";

const action = chain();
const $store = store().on(action);

log({ $store }, { action });
```

[**Full specs**](https://github.com/graverok/chain-store/tree/main/src/tools/README.md#log)

---

### dedupe`(request, compare?)`
Deduplicates in-flight requests.


```ts
import { dedupe } from "@chain-store/tools";
import { request } from "./api";

const deduped = chain<number>().task(dedupe(request));
```

[**Full specs**](https://github.com/graverok/chain-store/tree/main/src/tools/README.md#dedupe)

---

### supersede`(request)`
Supersedes any previous in-flight request.


```ts
import { supersede } from "@chain-store/tools";
import { request } from "./api";

const superseded = chain<number>().task(supersede(request));
```

[**Full specs**](https://github.com/graverok/chain-store/tree/main/src/tools/README.md#supersede)

---

### throttle/debounce`(delay, command)`
Throttles or debounces `chain` callbacks.


```ts
import { throttle, debounce } from "@chain-store/tools";

const action = chain<number>();
const throttled = action.map(throttle(200, (n) => n * 2));
const debounced = action.map(debounce(200, (n) => n * 2));
```

[**Full specs**](https://github.com/graverok/chain-store/tree/main/src/tools/README.md#throttle-debounce)
