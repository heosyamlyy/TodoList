import { test } from "node:test";
import assert from "node:assert/strict";
import { TodoList } from "../src/todo.js";

// A deterministic clock so createdAt timestamps are predictable in tests.
const fixedNow = () => new Date("2026-07-23T18:00:00.000Z");

test("add creates an incrementing, non-done todo", () => {
  const list = new TodoList({ now: fixedNow });
  const a = list.add("write tests");
  const b = list.add("ship it");

  assert.equal(a.id, 1);
  assert.equal(b.id, 2);
  assert.equal(a.title, "write tests");
  assert.equal(a.done, false);
  assert.equal(a.createdAt, "2026-07-23T18:00:00.000Z");
});

test("add trims whitespace and rejects empty titles", () => {
  const list = new TodoList();
  assert.equal(list.add("  spaced  ").title, "spaced");
  assert.throws(() => list.add("   "), /must not be empty/);
  assert.throws(() => list.add(""), /must not be empty/);
  assert.throws(() => list.add(null), /must not be empty/);
});

test("complete, undone, and toggle change state", () => {
  const list = new TodoList();
  const t = list.add("task");

  assert.equal(list.complete(t.id).done, true);
  assert.equal(list.complete(t.id, false).done, false);
  assert.equal(list.toggle(t.id).done, true);
  assert.equal(list.toggle(t.id).done, false);
});

test("mutations on unknown ids throw", () => {
  const list = new TodoList();
  assert.throws(() => list.complete(99), /No todo with id 99/);
  assert.throws(() => list.toggle(99), /No todo with id 99/);
  assert.throws(() => list.remove(99), /No todo with id 99/);
});

test("remove returns and deletes the todo", () => {
  const list = new TodoList();
  list.add("keep");
  const gone = list.add("remove me");
  const removed = list.remove(gone.id);

  assert.equal(removed.id, gone.id);
  assert.equal(list.list().length, 1);
  assert.equal(list.get(gone.id), undefined);
});

test("list filters by state and returns copies", () => {
  const list = new TodoList();
  list.add("a");
  const b = list.add("b");
  list.complete(b.id);

  assert.equal(list.list({ filter: "all" }).length, 2);
  assert.deepEqual(
    list.list({ filter: "active" }).map((t) => t.title),
    ["a"],
  );
  assert.deepEqual(
    list.list({ filter: "done" }).map((t) => t.title),
    ["b"],
  );

  // Mutating the returned copy must not affect internal state.
  const copy = list.list()[0];
  copy.title = "mutated";
  assert.equal(list.get(copy.id).title !== "mutated", true);
});

test("clearCompleted removes only done todos and reports the count", () => {
  const list = new TodoList();
  const a = list.add("a");
  list.add("b");
  const c = list.add("c");
  list.complete(a.id);
  list.complete(c.id);

  assert.equal(list.clearCompleted(), 2);
  assert.deepEqual(
    list.list().map((t) => t.title),
    ["b"],
  );
});

test("stats counts totals correctly", () => {
  const list = new TodoList();
  list.add("a");
  const b = list.add("b");
  list.complete(b.id);

  assert.deepEqual(list.stats(), { total: 2, active: 1, done: 1 });
});

test("toJSON / fromJSON round-trips and preserves nextId", () => {
  const list = new TodoList();
  list.add("a");
  list.add("b");
  list.remove(1);

  const restored = TodoList.fromJSON(JSON.parse(JSON.stringify(list)));
  assert.deepEqual(restored.list().map((t) => t.id), [2]);

  // New adds must not collide with previously-used ids.
  const next = restored.add("c");
  assert.equal(next.id, 3);
});

test("fromJSON tolerates missing / malformed data", () => {
  assert.equal(TodoList.fromJSON(undefined).list().length, 0);
  assert.equal(TodoList.fromJSON({}).list().length, 0);
  assert.equal(TodoList.fromJSON({ todos: "nope" }).list().length, 0);
});

test("nextId is derived from existing todos when not provided", () => {
  const list = new TodoList({ todos: [{ id: 5, title: "x", done: false }] });
  assert.equal(list.add("y").id, 6);
});
