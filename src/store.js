/**
 * File-backed persistence for a TodoList.
 *
 * Kept separate from the domain logic so the core stays pure and testable.
 * Uses an atomic write (temp file + rename) so an interrupted save never
 * corrupts the existing data file.
 */

import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname } from "node:path";
import { TodoList } from "./todo.js";

/**
 * Load a TodoList from disk. Returns an empty list if the file is absent.
 * @param {string} path
 * @returns {Promise<TodoList>}
 */
export async function load(path) {
  if (!existsSync(path)) {
    return new TodoList();
  }
  const raw = await readFile(path, "utf8");
  if (raw.trim() === "") {
    return new TodoList();
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Corrupt todo file at ${path}: ${err.message}`);
  }
  return TodoList.fromJSON(data);
}

/**
 * Persist a TodoList to disk atomically.
 * @param {string} path
 * @param {TodoList} list
 * @returns {Promise<void>}
 */
export async function save(path, list) {
  const dir = dirname(path);
  if (dir && !existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }
  const tmp = `${path}.tmp`;
  await writeFile(tmp, JSON.stringify(list.toJSON(), null, 2) + "\n", "utf8");
  await rename(tmp, path);
}
