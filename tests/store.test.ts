import { expect, test, vi } from "vitest";
import { chain, store } from "../src";
import { delay, mapper } from "./utils";

let res: string = "";
const handler = (p: string) => (r: any) => {
  res = (res + ` ${p}-${r}`).trim();
};

test("store types", () => {
  const $store = store(1);
  const act = chain<number>();
  expect($store.watch).toBeInstanceOf(Function);
  expect($store.subscribe).toBeInstanceOf(Function);
  expect($store.set).toBeInstanceOf(Function);
  expect($store.get).toBeInstanceOf(Function);
  expect($store.on).toBeInstanceOf(Function);
  expect($store.off).toBeInstanceOf(Function);
  expect($store.map).toBeInstanceOf(Function);
  expect($store.on(act)).toBe($store);
  expect($store.off(act)).toBe($store);
  expect($store.off()).toBe($store);

  let dispose = $store.watch(() => void 0);
  expect(dispose).toBeInstanceOf(Function);
  expect(dispose()).toBeUndefined();

  dispose = $store.subscribe(() => void 0);
  expect(dispose).toBeInstanceOf(Function);
  expect(dispose()).toBeUndefined();

  const $part = $store.map((n) => n);
  expect($part.map).toBeInstanceOf(Function);
  expect($part.off).toBeInstanceOf(Function);
  expect($part.watch).toBeInstanceOf(Function);
  expect($part.subscribe).toBeInstanceOf(Function);
  expect($part.off()).toBeUndefined();
  //@ts-expect-error
  expect($part.on).toBeUndefined();
  //@ts-expect-error
  expect($part.set).toBeUndefined();
});

test("store", async () => {
  res = "";
  const fn1 = chain<number>();
  const act1 = fn1.task(mapper(2));
  const $store = store(0);

  $store.on(fn1, (state, n) => state + n).on(act1.done, (_, result) => result);
  $store.watch(handler("s"));

  fn1(0);
  expect(res).toBe("");
  expect($store.get()).toBe(0);

  fn1(1);
  expect(res).toBe("s-1");
  expect($store.get()).toBe(1);

  fn1(5);
  expect(res).toBe(`s-1 s-6`);
  expect($store.get()).toBe(6);

  $store.off(fn1);

  fn1(10);
  expect(res).toBe(`s-1 s-6`);
  expect($store.get()).toBe(6);

  await delay();
  await delay(300);

  expect(res).toBe(`s-1 s-6 s-0 s-2 s-10 s-20`);
  expect($store.get()).toBe(20);

  res = "";
  $store.set(100);
  expect(res).toBe("s-100");
  expect($store.get()).toBe(100);
});

test("store unwatch", async () => {
  res = "";
  const fn1 = chain();
  const $store = store(0);
  $store.on(fn1, (state) => state + 1);
  const unwatch = $store.subscribe((s) => {
    handler("s")(s);
    if (s === 2) unwatch();
  });
  fn1();
  expect(res).toBe("s-0 s-1");
  fn1();
  expect(res).toBe("s-0 s-1 s-2");
  fn1();
  expect(res).toBe("s-0 s-1 s-2");

  $store.watch((s) => {
    handler("s")(s);
    if (s === 2) unwatch();
  });

  res = "";
  fn1();
  expect(res).toBe("s-4");
  $store.off(fn1);
  fn1();
  expect(res).toBe("s-4");
});

test("store off()", () => {
  res = "";
  const fn1 = chain<number>();
  const fn2 = chain<string>();
  const $store = store({ n: 0, s: "x" })
    .on(fn1, (state, n) => ({ ...state, n }))
    .on(fn2, (state, s) => ({ ...state, s }));

  $store.watch(({ n, s }) => handler("s")(`${n}:${s}`));

  fn1(5);
  fn2("test");

  expect(res).toBe(`s-5:x s-5:test`);
  $store.off();
  fn1(10);
  expect(res).toBe(`s-5:x s-5:test`);

  res = "";
  $store.set({ n: 100, s: "store" });
  expect(res).toBe(`s-100:store`);
});

test("store mutability", async () => {
  res = "";
  type User = { name: string };
  type State = { user: User };
  const state = chain<State>();
  const user = chain<User>();
  const name = chain<string>();

  const $store = store<State>({ user: { name: "aleks" } });

  $store
    .on(state, (_, state) => state)
    .on(user, (state, user: User) => {
      state.user = user;
      return state;
    })
    .on(name, (state: State, name: string) => {
      state.user.name = name;
      return state;
    });

  $store.watch(() => handler("state")("change"));

  const $user = $store.map((state) => state.user);
  $user.watch(() => handler("user")("change"));
  $user.map((state) => state.name).watch(() => handler("name")("change"));

  user({ name: "test" });
  expect(res).toBe(`user-change name-change`);

  res = "";
  name("aleks");
  expect(res).toBe(`name-change`);

  res = "";
  user({ name: "aleks" });
  expect(res).toBe(`user-change`);

  res = "";
  user($user.get());
  expect(res).toBe("");

  res = "";
  state({ user: $user.get() });
  expect(res).toBe(`state-change`);

  res = "";
  state({ user: { name: "aleks" } });
  expect(res).toBe(`state-change user-change`);

  res = "";
  state($store.get());
  expect(res).toBe("");

  res = "";
  $store.set({ user: $user.get() });
  expect(res).toBe("state-change");

  res = "";
  $store.set($store.get());
  expect(res).toBe("");

  $store.set({ user: { name: "aleks" } });
  expect(res).toBe("state-change user-change");
});

test("store subscription", async () => {
  res = "";
  const $name = store("aleks");
  const $user = store({ name: $name.get() });

  const name = chain<string>();
  $name.on(name, (_, name) => name);

  $user.on($name, (state, name) => {
    return { ...state, name };
  });

  name("john");
  expect($name.get()).toEqual("john");
  expect($user.get()).toEqual({ name: "john" });
});

test("store types", async () => {
  res = "";
  const $fn = store(() => handler("s1")("run"));
  const $fnm = $fn.map((s) => s);
  $fnm.get()();

  expect(typeof $fnm.get()).toBe("function");
  expect(res).toBe("s1-run");

  const $num = store(10);
  const $numm = $num.map((s) => s);
  expect(typeof $numm.get()).toBe("number");

  const $arr = store([10]);
  const $arrm = $arr.map((s) => s);
  expect(Array.isArray($arrm.get())).toBe(true);

  const $date = store(new Date());
  const $datem = $date.map((s) => s);
  expect($datem.get() instanceof Date).toBe(true);
  expect(typeof $datem.get()).toBe("object");

  const $void = store(undefined);
  const $voidm = $void.map((s) => s);
  expect($voidm.get()).toBe(undefined);
  expect(typeof $voidm.get()).toBe("undefined");

  const $null = store(null);
  const $nullm = $null.map((s) => s);
  expect($nullm.get()).toBe(null);
  expect(typeof $nullm.get()).toBe("object");
});

test("part stores", async () => {
  res = "";
  const $store = store({ name: "aleks" });

  const mapper = vi.fn((user: { name: string }) => user.name);
  const $name = $store.map(mapper);
  expect(mapper).toHaveBeenCalledTimes(1);
  $store.set({ name: "joe" });
  expect(mapper).toHaveBeenCalledTimes(2);
  $name.off();
  $store.set({ name: "john" });
  expect(mapper).toHaveBeenCalledTimes(2);
});

test("store life cycle", () => {
  const $store = store({ value: 1 });
  $store.watch((state) => expect(state).toBe($store.get()));

  $store.set({ value: 2 });
});
