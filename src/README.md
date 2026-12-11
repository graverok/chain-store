# ![chain-store](https://graverok.github.io/chain-store/docs/chain-store-light.svg)

#### Event-based state manager.<br/>Tiny in size. Big on capabilities.
- Actions with pre-bound chains of transformations and filters;
- Asynchronous tasks for business logic;
- Independent stores that can be watched in full or in part;
- Customizable synchronization between stores, actions, and tasks;
- Separate adapters for [**React**](https://www.npmjs.com/package/@chain-store/react), [**Preact**](https://www.npmjs.com/package/@chain-store/preact), [**Solid**](https://www.npmjs.com/package/@chain-store/solid), [**Vue**](https://www.npmjs.com/package/@chain-store/vue), and [**Angular**](https://www.npmjs.com/package/@chain-store/angular); built-in support for **Svelte**;
- Small: **678 bytes** minified & brotlied, with zero dependencies.
- [**Tools**](https://www.npmjs.com/package/@chain-store/tools) to **sync** stores across tabs, **log** state changes, and more.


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

[**More information**](https://github.com/graverok/chain-store)
