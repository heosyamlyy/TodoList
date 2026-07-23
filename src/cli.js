#!/usr/bin/env node
/**
 * Command line interface for the todo list.
 *
 * Usage:
 *   todo add <title...>        Add a new todo
 *   todo list [all|active|done] List todos (default: all)
 *   todo done <id>             Mark a todo complete
 *   todo undone <id>           Mark a todo active again
 *   todo toggle <id>           Toggle completion
 *   todo remove <id>           Delete a todo
 *   todo clear                 Remove all completed todos
 *   todo help                  Show this help
 *
 * Data is stored in JSON at $TODO_FILE, defaulting to ~/.todolist.json.
 */

import { homedir } from "node:os";
import { join } from "node:path";
import { load, save } from "./store.js";

const HELP = `todo — a tiny todo list

Usage:
  todo add <title...>          Add a new todo
  todo list [all|active|done]  List todos (default: all)
  todo done <id>               Mark a todo complete
  todo undone <id>             Mark a todo active again
  todo toggle <id>             Toggle completion
  todo remove <id>             Delete a todo
  todo clear                   Remove all completed todos
  todo help                    Show this help

Environment:
  TODO_FILE   Path to the data file (default: ~/.todolist.json)
`;

/**
 * Render a single todo line.
 * @param {import("./todo.js").Todo} t
 */
function formatTodo(t) {
  return `  ${t.done ? "[x]" : "[ ]"} ${t.id}. ${t.title}`;
}

/**
 * Parse and validate an integer id argument.
 * @param {string | undefined} raw
 * @returns {number}
 */
function parseId(raw) {
  const id = Number.parseInt(raw ?? "", 10);
  if (!Number.isInteger(id)) {
    throw new Error(`Expected a numeric id, got: ${raw ?? "(none)"}`);
  }
  return id;
}

/**
 * Run the CLI.
 * @param {string[]} argv        Arguments after `node cli.js`.
 * @param {{ file?: string, out?: (s: string) => void }} [deps]
 * @returns {Promise<number>} process exit code
 */
export async function run(argv, deps = {}) {
  const out = deps.out ?? ((s) => process.stdout.write(s + "\n"));
  const file =
    deps.file ?? process.env.TODO_FILE ?? join(homedir(), ".todolist.json");

  const [command, ...rest] = argv;
  const list = await load(file);

  switch (command) {
    case undefined:
    case "help":
    case "-h":
    case "--help": {
      out(HELP.trimEnd());
      return 0;
    }

    case "add": {
      const title = rest.join(" ");
      const todo = list.add(title);
      await save(file, list);
      out(`Added #${todo.id}: ${todo.title}`);
      return 0;
    }

    case "list": {
      const filter = rest[0] ?? "all";
      if (!["all", "active", "done"].includes(filter)) {
        out(`Unknown filter: ${filter}`);
        return 1;
      }
      const items = list.list({ filter });
      if (items.length === 0) {
        out(filter === "all" ? "No todos yet." : `No ${filter} todos.`);
      } else {
        items.forEach((t) => out(formatTodo(t)));
      }
      const { total, active, done } = list.stats();
      out(`  — ${total} total, ${active} active, ${done} done`);
      return 0;
    }

    case "done":
    case "undone": {
      const id = parseId(rest[0]);
      const todo = list.complete(id, command === "done");
      await save(file, list);
      out(`${todo.done ? "Completed" : "Reopened"} #${todo.id}: ${todo.title}`);
      return 0;
    }

    case "toggle": {
      const id = parseId(rest[0]);
      const todo = list.toggle(id);
      await save(file, list);
      out(`${todo.done ? "Completed" : "Reopened"} #${todo.id}: ${todo.title}`);
      return 0;
    }

    case "remove":
    case "rm": {
      const id = parseId(rest[0]);
      const todo = list.remove(id);
      await save(file, list);
      out(`Removed #${todo.id}: ${todo.title}`);
      return 0;
    }

    case "clear": {
      const n = list.clearCompleted();
      await save(file, list);
      out(`Cleared ${n} completed todo${n === 1 ? "" : "s"}.`);
      return 0;
    }

    default: {
      out(`Unknown command: ${command}\n`);
      out(HELP.trimEnd());
      return 1;
    }
  }
}

// Only auto-run when executed directly, not when imported by tests.
const isMain =
  process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  run(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      process.stderr.write(`Error: ${err.message}\n`);
      process.exitCode = 1;
    });
}
