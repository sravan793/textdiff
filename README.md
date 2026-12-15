# TextDiff

**Paste an old version and a new version of anything. See exactly what changed.**

[![Live demo](https://img.shields.io/badge/live%20demo-sravan793.github.io%2Ftextdiff-6e40c9?style=for-the-badge)](https://sravan793.github.io/textdiff/)
[![tests](https://github.com/sravan793/textdiff/actions/workflows/ci.yml/badge.svg)](https://github.com/sravan793/textdiff/actions/workflows/ci.yml)
[![dependencies](https://img.shields.io/badge/dependencies-none-2ea44f?style=for-the-badge)](#)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)

**[Open it →](https://sravan793.github.io/textdiff/)**

---

## Why another diff tool

Every "compare text online" site wants to upload your text to a server. That's a strange thing to ask when the text is a contract, a config file or a draft nobody else should see. TextDiff is one page with a real diff engine in it. Nothing leaves the browser, and it works offline once loaded.

## What it does

- **Line diff** between two blocks of text, with line numbers on both sides
- **Two views** — unified (one column) and side by side
- **Ignore whitespace** and **ignore case** toggles
- **Copy** the unified diff, or **download** it as a `.diff` file
- **Live compare** as you type, with a debounce, plus a manual compare button
- **Swap, clear, example** for quick testing
- Light and dark themes that follow your system and remember your choice
- Honest failure: text too large to diff in the browser says so instead of freezing the tab

## How the engine works

1. Split both texts into lines, normalising CRLF and a single trailing newline.
2. Optionally normalise each line for comparison (whitespace, case) while keeping the original text for display.
3. Trim the common prefix and the common suffix — most edits sit in a small window, so this removes almost all of the work.
4. Run a longest-common-subsequence pass on what's left (dynamic programming over an `Int32Array`), then walk it back into `equal` / `add` / `del` operations with line numbers on both sides.
5. Refuse to run when the middle would need more than 25 million cells, rather than hang.

It's ~200 lines, no libraries, and it runs in Node as well as the browser.

## Layout

```
index.html              the whole UI
src/diff.js             the engine (UMD: window.TextDiff or require)
test/diff.test.js       49 tests, plain node, no test framework
.github/workflows/ci.yml runs the tests on every push
```

## Run it

Open `index.html` in a browser — that's the whole setup.

Run the tests:

```bash
node test/diff.test.js
```

## Using the engine directly

```js
const TextDiff = require('./src/diff.js');

const result = TextDiff.diff('a\nb\nc', 'a\nx\nc');
// result.ops      -> [{type: 'equal'|'add'|'del', a, b, text}, …]
// result.added    -> 1
// result.removed  -> 1
// result.unchanged-> 2

TextDiff.unified('a\nb', 'a\nc');
// "--- a\n+++ b\n a\n-b\n+c\n"
```

## Limits

- The LCS pass is O(n·m) over the differing middle, so very large documents (thousands of differing lines) are refused instead of locking up the page.
- Language-agnostic: it diffs lines, not syntax trees. No word-level highlighting yet.

## License

MIT — see [LICENSE](LICENSE).

---

Built by [Sravan Samudrala](https://github.com/sravan793).
