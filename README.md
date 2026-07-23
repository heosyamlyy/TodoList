# TodoList

A small, dependency-free todo list app — a pure core library, file-backed
persistence, and a CLI. Requires only Node.js (>= 20); there is nothing to
`npm install`.

## Usage

```bash
node src/cli.js add "buy milk"
node src/cli.js list
node src/cli.js done 1
node src/cli.js list active
node src/cli.js clear
node src/cli.js help
```

Data is stored as JSON at `$TODO_FILE` (default: `~/.todolist.json`).

### Commands

| Command | Description |
| --- | --- |
| `add <title...>` | Add a new todo |
| `list [all\|active\|done]` | List todos (default: `all`) |
| `done <id>` | Mark a todo complete |
| `undone <id>` | Mark a todo active again |
| `toggle <id>` | Toggle completion |
| `remove <id>` | Delete a todo |
| `clear` | Remove all completed todos |
| `help` | Show help |

## Development

```bash
npm run build   # syntax-check all source files
npm test        # run the test suite (node --test)
```

## Layout

```
src/todo.js   Pure domain logic (TodoList class), no I/O
src/store.js  Atomic JSON persistence
src/cli.js    Command line interface
test/         Unit + end-to-end tests (node:test)
```
