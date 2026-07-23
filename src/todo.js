/**
 * Core todo list domain logic.
 *
 * This module is intentionally free of any I/O so it can be unit tested in
 * isolation. Persistence lives in store.js and the user interface in cli.js.
 */

/**
 * @typedef {Object} Todo
 * @property {number} id        Stable, unique identifier.
 * @property {string} title     Human readable description.
 * @property {boolean} done      Completion state.
 * @property {string} createdAt  ISO-8601 timestamp.
 */

export class TodoList {
  /**
   * @param {{ todos?: Todo[], nextId?: number, now?: () => Date }} [options]
   */
  constructor({ todos = [], nextId, now = () => new Date() } = {}) {
    /** @type {Todo[]} */
    this.todos = todos.map((t) => ({ ...t }));
    this._now = now;
    // Derive nextId from existing todos unless one was provided explicitly.
    this.nextId =
      nextId ?? this.todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
  }

  /**
   * Add a new todo.
   * @param {string} title
   * @returns {Todo} the created todo
   */
  add(title) {
    const trimmed = String(title ?? "").trim();
    if (!trimmed) {
      throw new Error("Todo title must not be empty");
    }
    /** @type {Todo} */
    const todo = {
      id: this.nextId++,
      title: trimmed,
      done: false,
      createdAt: this._now().toISOString(),
    };
    this.todos.push(todo);
    return todo;
  }

  /**
   * Look up a todo by id.
   * @param {number} id
   * @returns {Todo | undefined}
   */
  get(id) {
    return this.todos.find((t) => t.id === id);
  }

  /**
   * Mark a todo complete (or incomplete).
   * @param {number} id
   * @param {boolean} [done=true]
   * @returns {Todo} the updated todo
   */
  complete(id, done = true) {
    const todo = this._require(id);
    todo.done = Boolean(done);
    return todo;
  }

  /**
   * Toggle a todo's completion state.
   * @param {number} id
   * @returns {Todo}
   */
  toggle(id) {
    const todo = this._require(id);
    todo.done = !todo.done;
    return todo;
  }

  /**
   * Remove a todo by id.
   * @param {number} id
   * @returns {Todo} the removed todo
   */
  remove(id) {
    const index = this.todos.findIndex((t) => t.id === id);
    if (index === -1) {
      throw new Error(`No todo with id ${id}`);
    }
    return this.todos.splice(index, 1)[0];
  }

  /**
   * List todos, optionally filtered by completion state.
   * @param {{ filter?: "all" | "active" | "done" }} [options]
   * @returns {Todo[]} a copy of the matching todos
   */
  list({ filter = "all" } = {}) {
    return this.todos
      .filter((t) => {
        if (filter === "active") return !t.done;
        if (filter === "done") return t.done;
        return true;
      })
      .map((t) => ({ ...t }));
  }

  /**
   * Remove all completed todos.
   * @returns {number} how many were cleared
   */
  clearCompleted() {
    const before = this.todos.length;
    this.todos = this.todos.filter((t) => !t.done);
    return before - this.todos.length;
  }

  /**
   * Summary counts.
   * @returns {{ total: number, active: number, done: number }}
   */
  stats() {
    const done = this.todos.filter((t) => t.done).length;
    return { total: this.todos.length, active: this.todos.length - done, done };
  }

  /**
   * Serialize to a plain object suitable for JSON persistence.
   */
  toJSON() {
    return { nextId: this.nextId, todos: this.todos };
  }

  /**
   * Rebuild a TodoList from serialized state.
   * @param {{ nextId?: number, todos?: Todo[] }} data
   * @param {{ now?: () => Date }} [options]
   */
  static fromJSON(data, options = {}) {
    return new TodoList({
      todos: Array.isArray(data?.todos) ? data.todos : [],
      nextId: typeof data?.nextId === "number" ? data.nextId : undefined,
      ...options,
    });
  }

  /**
   * @private
   * @param {number} id
   * @returns {Todo}
   */
  _require(id) {
    const todo = this.get(id);
    if (!todo) {
      throw new Error(`No todo with id ${id}`);
    }
    return todo;
  }
}
