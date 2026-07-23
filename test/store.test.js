import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load, save } from "../src/store.js";
import { TodoList } from "../src/todo.js";

async function withTempDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), "todolist-test-"));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("load returns an empty list when the file is missing", async () => {
  await withTempDir(async (dir) => {
    const list = await load(join(dir, "does-not-exist.json"));
    assert.equal(list.list().length, 0);
  });
});

test("load returns an empty list for an empty file", async () => {
  await withTempDir(async (dir) => {
    const path = join(dir, "empty.json");
    await writeFile(path, "   \n");
    const list = await load(path);
    assert.equal(list.list().length, 0);
  });
});

test("save then load round-trips the data", async () => {
  await withTempDir(async (dir) => {
    const path = join(dir, "todos.json");
    const list = new TodoList();
    list.add("first");
    const second = list.add("second");
    list.complete(second.id);

    await save(path, list);
    const reloaded = await load(path);

    assert.deepEqual(
      reloaded.list().map((t) => ({ title: t.title, done: t.done })),
      [
        { title: "first", done: false },
        { title: "second", done: true },
      ],
    );
    // nextId must survive so new ids don't collide.
    assert.equal(reloaded.add("third").id, 3);
  });
});

test("save creates missing parent directories", async () => {
  await withTempDir(async (dir) => {
    const path = join(dir, "nested", "deep", "todos.json");
    const list = new TodoList();
    list.add("x");
    await save(path, list);
    const reloaded = await load(path);
    assert.equal(reloaded.list().length, 1);
  });
});

test("save writes pretty JSON with a trailing newline", async () => {
  await withTempDir(async (dir) => {
    const path = join(dir, "todos.json");
    const list = new TodoList();
    list.add("x");
    await save(path, list);
    const raw = await readFile(path, "utf8");
    assert.equal(raw.endsWith("\n"), true);
    assert.match(raw, /\n {2}"todos"/); // indented => pretty printed
  });
});

test("load throws a helpful error on corrupt JSON", async () => {
  await withTempDir(async (dir) => {
    const path = join(dir, "corrupt.json");
    await writeFile(path, "{ not valid json ");
    await assert.rejects(() => load(path), /Corrupt todo file/);
  });
});
