import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "../src/cli.js";

/**
 * Drive the CLI against a throwaway data file, capturing stdout lines.
 */
async function withCli(fn) {
  const dir = await mkdtemp(join(tmpdir(), "todolist-cli-"));
  const file = join(dir, "todos.json");
  const lines = [];
  const out = (s) => lines.push(s);
  const exec = (argv) => run(argv, { file, out });
  try {
    return await fn({ exec, lines });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("help is shown with no arguments and exits 0", async () => {
  await withCli(async ({ exec, lines }) => {
    const code = await exec([]);
    assert.equal(code, 0);
    assert.match(lines.join("\n"), /Usage:/);
  });
});

test("add then list shows the todo and stats", async () => {
  await withCli(async ({ exec, lines }) => {
    assert.equal(await exec(["add", "buy", "milk"]), 0);
    assert.match(lines.at(-1), /Added #1: buy milk/);

    lines.length = 0;
    assert.equal(await exec(["list"]), 0);
    const text = lines.join("\n");
    assert.match(text, /\[ \] 1\. buy milk/);
    assert.match(text, /1 total, 1 active, 0 done/);
  });
});

test("done marks complete and persists across invocations", async () => {
  await withCli(async ({ exec, lines }) => {
    await exec(["add", "task one"]);
    await exec(["done", "1"]);

    lines.length = 0;
    await exec(["list", "done"]);
    assert.match(lines.join("\n"), /\[x\] 1\. task one/);

    lines.length = 0;
    await exec(["list", "active"]);
    assert.match(lines.join("\n"), /No active todos/);
  });
});

test("toggle and undone flip completion state", async () => {
  await withCli(async ({ exec, lines }) => {
    await exec(["add", "flip me"]);
    await exec(["toggle", "1"]);
    lines.length = 0;
    await exec(["list", "done"]);
    assert.match(lines.join("\n"), /\[x\] 1\. flip me/);

    await exec(["undone", "1"]);
    lines.length = 0;
    await exec(["list", "active"]);
    assert.match(lines.join("\n"), /\[ \] 1\. flip me/);
  });
});

test("remove deletes a todo", async () => {
  await withCli(async ({ exec, lines }) => {
    await exec(["add", "temp"]);
    assert.equal(await exec(["remove", "1"]), 0);
    assert.match(lines.at(-1), /Removed #1: temp/);

    lines.length = 0;
    await exec(["list"]);
    assert.match(lines.join("\n"), /No todos yet/);
  });
});

test("clear removes completed todos only", async () => {
  await withCli(async ({ exec, lines }) => {
    await exec(["add", "a"]);
    await exec(["add", "b"]);
    await exec(["done", "1"]);
    assert.equal(await exec(["clear"]), 0);
    assert.match(lines.at(-1), /Cleared 1 completed todo\./);

    lines.length = 0;
    await exec(["list"]);
    assert.match(lines.join("\n"), /\[ \] 2\. b/);
  });
});

test("unknown command exits 1 with help", async () => {
  await withCli(async ({ exec, lines }) => {
    const code = await exec(["frobnicate"]);
    assert.equal(code, 1);
    assert.match(lines.join("\n"), /Unknown command: frobnicate/);
  });
});

test("unknown list filter exits 1", async () => {
  await withCli(async ({ exec, lines }) => {
    const code = await exec(["list", "bogus"]);
    assert.equal(code, 1);
    assert.match(lines.join("\n"), /Unknown filter: bogus/);
  });
});

test("non-numeric id is rejected", async () => {
  await withCli(async ({ exec }) => {
    await assert.rejects(() => exec(["done", "abc"]), /Expected a numeric id/);
  });
});
