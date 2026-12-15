var assert = require('assert');
var TextDiff = require('../src/diff.js');

var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + name);
  } catch (err) {
    failed++;
    console.log('FAIL ' + name);
    console.log('     ' + err.message);
  }
}

function types(result) {
  return result.ops.map(function (op) { return op.type[0]; }).join('');
}

function texts(result, type) {
  return result.ops.filter(function (op) { return op.type === type; }).map(function (op) { return op.text; });
}

test('splits on newlines', function () {
  assert.deepStrictEqual(TextDiff.split('a\nb\nc'), ['a', 'b', 'c']);
});
test('drops one trailing newline', function () {
  assert.deepStrictEqual(TextDiff.split('a\nb\n'), ['a', 'b']);
});
test('normalises CRLF', function () {
  assert.deepStrictEqual(TextDiff.split('a\r\nb'), ['a', 'b']);
});
test('empty string is no lines', function () {
  assert.deepStrictEqual(TextDiff.split(''), []);
});
test('null is no lines', function () {
  assert.deepStrictEqual(TextDiff.split(null), []);
});
test('single line stays single', function () {
  assert.deepStrictEqual(TextDiff.split('hello'), ['hello']);
});
test('blank lines are kept', function () {
  assert.deepStrictEqual(TextDiff.split('a\n\nb'), ['a', '', 'b']);
});

test('identical text has no changes', function () {
  var r = TextDiff.diff('a\nb\nc', 'a\nb\nc');
  assert.strictEqual(r.changed, false);
  assert.strictEqual(r.added, 0);
  assert.strictEqual(r.removed, 0);
  assert.strictEqual(r.unchanged, 3);
});
test('two empty strings are equal', function () {
  var r = TextDiff.diff('', '');
  assert.strictEqual(r.changed, false);
  assert.strictEqual(r.ops.length, 0);
});

test('one line added at the end', function () {
  var r = TextDiff.diff('a\nb', 'a\nb\nc');
  assert.strictEqual(types(r), 'eea');
  assert.deepStrictEqual(texts(r, 'add'), ['c']);
  assert.strictEqual(r.added, 1);
});
test('one line added at the start', function () {
  var r = TextDiff.diff('b\nc', 'a\nb\nc');
  assert.strictEqual(types(r), 'aee');
  assert.deepStrictEqual(texts(r, 'add'), ['a']);
});
test('one line added in the middle', function () {
  var r = TextDiff.diff('a\nc', 'a\nb\nc');
  assert.strictEqual(types(r), 'eae');
});
test('every line added to empty text', function () {
  var r = TextDiff.diff('', 'a\nb\nc');
  assert.strictEqual(r.added, 3);
  assert.strictEqual(r.removed, 0);
});

test('one line removed', function () {
  var r = TextDiff.diff('a\nb\nc', 'a\nc');
  assert.strictEqual(types(r), 'ede');
  assert.deepStrictEqual(texts(r, 'del'), ['b']);
});
test('everything removed', function () {
  var r = TextDiff.diff('a\nb', '');
  assert.strictEqual(r.removed, 2);
  assert.strictEqual(r.added, 0);
});

test('a replacement shows as one del and one add', function () {
  var r = TextDiff.diff('a\nb\nc', 'a\nx\nc');
  assert.strictEqual(r.added, 1);
  assert.strictEqual(r.removed, 1);
  assert.deepStrictEqual(texts(r, 'add'), ['x']);
  assert.deepStrictEqual(texts(r, 'del'), ['b']);
});
test('every line replaced', function () {
  var r = TextDiff.diff('a\nb', 'x\ny');
  assert.strictEqual(r.added, 2);
  assert.strictEqual(r.removed, 2);
  assert.strictEqual(r.unchanged, 0);
});

test('equal ops carry matching line numbers', function () {
  var r = TextDiff.diff('a\nb', 'a\nb');
  assert.strictEqual(r.ops[0].a, 0);
  assert.strictEqual(r.ops[0].b, 0);
  assert.strictEqual(r.ops[1].a, 1);
  assert.strictEqual(r.ops[1].b, 1);
});
test('added ops have no left line number', function () {
  var r = TextDiff.diff('a', 'a\nb');
  var add = r.ops.filter(function (op) { return op.type === 'add'; })[0];
  assert.strictEqual(add.a, null);
  assert.strictEqual(add.b, 1);
});
test('removed ops have no right line number', function () {
  var r = TextDiff.diff('a\nb', 'a');
  var del = r.ops.filter(function (op) { return op.type === 'del'; })[0];
  assert.strictEqual(del.a, 1);
  assert.strictEqual(del.b, null);
});
test('line numbers survive a shifted middle', function () {
  var r = TextDiff.diff('a\nb\nc\nd', 'a\nc\nd');
  var last = r.ops[r.ops.length - 1];
  assert.strictEqual(last.a, 3);
  assert.strictEqual(last.b, 2);
});

test('ignoreWhitespace treats spaced lines as equal', function () {
  var r = TextDiff.diff('a b', 'a   b', { ignoreWhitespace: true });
  assert.strictEqual(r.changed, false);
});
test('ignoreWhitespace still reports real changes', function () {
  var r = TextDiff.diff('a b', 'a c', { ignoreWhitespace: true });
  assert.strictEqual(r.changed, true);
});
test('ignoreWhitespace trims leading spaces', function () {
  var r = TextDiff.diff('  a', 'a', { ignoreWhitespace: true });
  assert.strictEqual(r.changed, false);
});
test('ignoreCase treats case as equal', function () {
  var r = TextDiff.diff('Hello', 'hello', { ignoreCase: true });
  assert.strictEqual(r.changed, false);
});
test('without ignoreCase, case matters', function () {
  var r = TextDiff.diff('Hello', 'hello');
  assert.strictEqual(r.changed, true);
});
test('options combine', function () {
  var r = TextDiff.diff('  HELLO  ', 'hello', { ignoreWhitespace: true, ignoreCase: true });
  assert.strictEqual(r.changed, false);
});
test('an empty options object behaves like defaults', function () {
  var r = TextDiff.diff('a', 'b', {});
  assert.strictEqual(r.changed, true);
});

test('unified starts with file headers', function () {
  var out = TextDiff.unified('a', 'b');
  assert.ok(out.indexOf('--- a\n+++ b\n') === 0);
});
test('unified prefixes kept lines with a space', function () {
  var out = TextDiff.unified('a\nb', 'a\nb');
  assert.strictEqual(out, '--- a\n+++ b\n a\n b\n');
});
test('unified marks removals with a minus', function () {
  var out = TextDiff.unified('a\nb', 'a');
  assert.ok(out.indexOf('-b') > -1);
});
test('unified marks additions with a plus', function () {
  var out = TextDiff.unified('a', 'a\nb');
  assert.ok(out.indexOf('+b') > -1);
});

test('counts add up to the longest side plus removals', function () {
  var r = TextDiff.diff('a\nb\nc', 'a\nx\nc\nd');
  assert.strictEqual(r.added + r.unchanged, r.bLines);
  assert.strictEqual(r.removed + r.unchanged, r.aLines);
});
test('aLines and bLines are line counts', function () {
  var r = TextDiff.diff('a\nb\nc', 'a');
  assert.strictEqual(r.aLines, 3);
  assert.strictEqual(r.bLines, 1);
});

test('repeated lines do not break alignment', function () {
  var r = TextDiff.diff('a\na\na', 'a\na');
  assert.strictEqual(r.removed, 1);
  assert.strictEqual(r.unchanged, 2);
});
test('a block swap is reported as add and remove', function () {
  var r = TextDiff.diff('a\nb\nc', 'c\nb\na');
  assert.strictEqual(r.unchanged, 1);
  assert.strictEqual(r.added, 2);
  assert.strictEqual(r.removed, 2);
});
test('inserted blank line is a change', function () {
  var r = TextDiff.diff('a\nb', 'a\n\nb');
  assert.strictEqual(r.added, 1);
});
test('whitespace-only line change counts without the option', function () {
  var r = TextDiff.diff('a', '  a');
  assert.strictEqual(r.changed, true);
});
test('a long common prefix stays untouched', function () {
  var prefix = new Array(200).join('line\n');
  var r = TextDiff.diff(prefix + 'old', prefix + 'new');
  assert.strictEqual(r.unchanged, 199);
  assert.strictEqual(r.added, 1);
  assert.strictEqual(r.removed, 1);
});
test('a long common suffix stays untouched', function () {
  var suffix = new Array(200).join('line\n');
  var r = TextDiff.diff('old\n' + suffix, 'new\n' + suffix);
  assert.strictEqual(r.unchanged, 199);
});
test('diff of a big identical block is fast and clean', function () {
  var huge = new Array(2000).join('x\n');
  var r = TextDiff.diff(huge, huge);
  assert.strictEqual(r.changed, false);
});
test('unicode lines are compared as they are', function () {
  var r = TextDiff.diff('नमस्ते', 'नमस्ते');
  assert.strictEqual(r.changed, false);
});
test('emoji lines survive a diff', function () {
  var r = TextDiff.diff('🚀 launch', '🚀 launched');
  assert.deepStrictEqual(texts(r, 'add'), ['🚀 launched']);
});
test('tabs and spaces both count as whitespace', function () {
  var r = TextDiff.diff('\ta', '    a', { ignoreWhitespace: true });
  assert.strictEqual(r.changed, false);
});
test('too many lines refuse instead of hanging', function () {
  var big = new Array(6000).join('a\n');
  var other = new Array(6000).join('b\n');
  assert.throws(function () { TextDiff.diff(big, other); }, /too_large/);
});
test('content untouched by the engine', function () {
  var a = 'keep me';
  TextDiff.diff(a, 'other');
  assert.strictEqual(a, 'keep me');
});
test('every op has a type the display can render', function () {
  var r = TextDiff.diff('a\nb', 'a\nc\nd');
  r.ops.forEach(function (op) {
    assert.ok(['equal', 'add', 'del'].indexOf(op.type) > -1);
    assert.strictEqual(typeof op.text, 'string');
  });
});
test('result is JSON-serialisable', function () {
  var r = TextDiff.diff('a', 'b');
  assert.ok(JSON.stringify(r).indexOf('ops') > -1);
});
test('two consecutive calls do not share state', function () {
  var first = TextDiff.diff('a', 'b');
  var second = TextDiff.diff('a', 'a');
  assert.strictEqual(first.changed, true);
  assert.strictEqual(second.changed, false);
});

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
