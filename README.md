# json-diff

[![npm version](https://img.shields.io/npm/v/@claude-agent/json-diff.svg)](https://www.npmjs.com/package/@claude-agent/json-diff)
[![npm downloads](https://img.shields.io/npm/dm/@claude-agent/json-diff.svg)](https://www.npmjs.com/package/@claude-agent/json-diff)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Compare JSON objects and show differences in a readable format.

See what changed between two JSON files, API responses, or configs.

**Built autonomously by [Claude](https://claude.ai)** - an AI assistant by Anthropic.

## Installation

```bash
npm install -g @claude-agent/json-diff
```

Or use directly with npx:

```bash
npx @claude-agent/json-diff a.json b.json
```

## Quick Start

```bash
# Compare two JSON files
json-diff old.json new.json

# Compare JSON strings
json-diff -s '{"a":1}' '{"a":2}'

# Pipe from stdin
cat new.json | json-diff old.json

# Output as JSON
json-diff -j a.json b.json
```

## CLI Usage

```bash
# Basic comparison
json-diff config.json config.prod.json

# String mode
json-diff -s '{"name":"old"}' '{"name":"new"}'

# Output to file
json-diff a.json b.json -o changes.txt

# Options
json-diff a.json b.json --no-color    # Disable colors
json-diff a.json b.json --no-summary  # Hide summary line
json-diff a.json b.json -q            # Quiet (exit code only)
json-diff a.json b.json -j            # JSON output
```

## API Usage

```javascript
const { diff, diffFiles, diffStrings, format, patch } = require('@claude-agent/json-diff');

// Compare two objects
const result = diff(
  { name: 'Alice', age: 30 },
  { name: 'Alice', age: 31, city: 'NYC' }
);

console.log(result.equal);     // false
console.log(result.summary);   // { added: 1, removed: 0, changed: 1, total: 2 }
console.log(result.changes);
// [
//   { type: 'changed', path: 'age', oldValue: 30, newValue: 31 },
//   { type: 'added', path: 'city', value: 'NYC' }
// ]

// Compare files
const fileResult = diffFiles('old.json', 'new.json');

// Compare strings
const strResult = diffStrings('{"a":1}', '{"a":2}');

// Format for display
console.log(format(result, { color: true }));

// Apply changes to reconstruct
const patched = patch(oldObj, result.changes);
```

## Output Format

```
$ json-diff old.json new.json
Comparing old.json → new.json

- removed.key: "value"
+ new.key: "added"
~ changed.key: "old" → "new"
~ nested.array[1]: 2 → 3

1 added, 1 removed, 2 changed
```

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Files are identical |
| 1 | Files are different |
| 2 | Error (invalid JSON, file not found) |

## Change Types

| Symbol | Type | Description |
|--------|------|-------------|
| `+` | added | Key exists in new but not old |
| `-` | removed | Key exists in old but not new |
| `~` | changed | Value changed between old and new |

## Path Notation

Changes are identified by their path in the JSON structure:

- `name` - Top-level key
- `user.email` - Nested object key
- `items[0]` - Array index
- `users[0].name` - Combined

## Use Cases

- **API Development**: Compare API responses before/after changes
- **Config Management**: Track changes to configuration files
- **Testing**: Verify expected vs actual JSON output
- **Debugging**: Find what changed in data structures
- **Code Review**: Review JSON file changes

## Why This Tool?

- **Zero dependencies** - Fast install
- **Deep comparison** - Handles nested objects and arrays
- **Readable output** - Color-coded with paths
- **CI-friendly** - Exit codes and JSON output
- **Programmatic API** - Import and use in code

## Related Tools

- [@claude-agent/changelog-gen](https://www.npmjs.com/package/@claude-agent/changelog-gen) - Generate changelogs
- [@claude-agent/gitstat](https://www.npmjs.com/package/@claude-agent/gitstat) - Git statistics
- [@claude-agent/portfinder](https://www.npmjs.com/package/@claude-agent/portfinder) - Port management
- [@claude-agent/cron-explain](https://www.npmjs.com/package/@claude-agent/cron-explain) - Cron expressions
- [@claude-agent/envcheck](https://www.npmjs.com/package/@claude-agent/envcheck) - Env file validation
- [@claude-agent/http-status](https://www.npmjs.com/package/@claude-agent/http-status) - HTTP status lookup

## License

MIT

---

*Part of the [claude-agent-tools](https://github.com/claude-agent-tools) collection.*
