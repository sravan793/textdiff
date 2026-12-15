/*!
 * TextDiff — a small line-diff engine. No dependencies.
 * MIT licensed.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TextDiff = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAX_CELLS = 25000000;

  function split(text) {
    if (text === null || text === undefined) return [];
    var s = String(text).replace(/\r\n?/g, '\n');
    if (s === '') return [];
    var lines = s.split('\n');
    if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }

  function normalize(line, opts) {
    var s = line;
    if (opts.ignoreWhitespace) s = s.replace(/[ \t]+/g, ' ').trim();
    if (opts.ignoreCase) s = s.toLowerCase();
    return s;
  }

  function lcs(a, b) {
    var m = a.length;
    var n = b.length;
    if (m === 0 && n === 0) return [];
    if (m === 0) {
      var onlyB = [];
      for (var y0 = 0; y0 < n; y0++) onlyB.push({ type: 'add', a: null, b: y0 });
      return onlyB;
    }
    if (n === 0) {
      var onlyA = [];
      for (var x0 = 0; x0 < m; x0++) onlyA.push({ type: 'del', a: x0, b: null });
      return onlyA;
    }

    var width = n + 1;
    var dp = new Int32Array((m + 1) * width);
    var i, j;
    for (i = m - 1; i >= 0; i--) {
      for (j = n - 1; j >= 0; j--) {
        dp[i * width + j] = a[i] === b[j]
          ? dp[(i + 1) * width + (j + 1)] + 1
          : Math.max(dp[(i + 1) * width + j], dp[i * width + (j + 1)]);
      }
    }

    var ops = [];
    var x = 0;
    var y = 0;
    while (x < m && y < n) {
      if (a[x] === b[y]) {
        ops.push({ type: 'equal', a: x, b: y });
        x++;
        y++;
      } else if (dp[(x + 1) * width + y] >= dp[x * width + (y + 1)]) {
        ops.push({ type: 'del', a: x, b: null });
        x++;
      } else {
        ops.push({ type: 'add', a: null, b: y });
        y++;
      }
    }
    while (x < m) {
      ops.push({ type: 'del', a: x, b: null });
      x++;
    }
    while (y < n) {
      ops.push({ type: 'add', a: null, b: y });
      y++;
    }
    return ops;
  }

  function diff(aText, bText, options) {
    var opts = options || {};
    var aLines = split(aText);
    var bLines = split(bText);
    var aKeys = aLines.map(function (l) { return normalize(l, opts); });
    var bKeys = bLines.map(function (l) { return normalize(l, opts); });

    var start = 0;
    while (start < aKeys.length && start < bKeys.length && aKeys[start] === bKeys[start]) start++;

    var endA = aKeys.length - 1;
    var endB = bKeys.length - 1;
    while (endA >= start && endB >= start && aKeys[endA] === bKeys[endB]) {
      endA--;
      endB--;
    }

    var midA = aKeys.slice(start, endA + 1);
    var midB = bKeys.slice(start, endB + 1);
    var cells = (midA.length + 1) * (midB.length + 1);
    if (cells > MAX_CELLS) throw new Error('too_large');

    var middle = lcs(midA, midB);
    var ops = [];
    var i;

    for (i = 0; i < start; i++) {
      ops.push({ type: 'equal', a: i, b: i, text: aLines[i] });
    }

    for (i = 0; i < middle.length; i++) {
      var op = middle[i];
      var aIdx = op.a === null ? null : op.a + start;
      var bIdx = op.b === null ? null : op.b + start;
      ops.push({
        type: op.type,
        a: aIdx,
        b: bIdx,
        text: op.type === 'add' ? bLines[bIdx] : aLines[aIdx]
      });
    }

    for (i = endA + 1; i < aLines.length; i++) {
      var offset = i - (endA + 1);
      ops.push({ type: 'equal', a: i, b: endB + 1 + offset, text: aLines[i] });
    }

    var added = 0;
    var removed = 0;
    var unchanged = 0;
    for (i = 0; i < ops.length; i++) {
      if (ops[i].type === 'add') added++;
      else if (ops[i].type === 'del') removed++;
      else unchanged++;
    }

    return {
      ops: ops,
      added: added,
      removed: removed,
      unchanged: unchanged,
      changed: added > 0 || removed > 0,
      aLines: aLines.length,
      bLines: bLines.length
    };
  }

  function unified(aText, bText, options) {
    var opts = options || {};
    var result = diff(aText, bText, opts);
    var out = ['--- a'];
    out.push('+++ b');
    for (var i = 0; i < result.ops.length; i++) {
      var op = result.ops[i];
      out.push((op.type === 'add' ? '+' : op.type === 'del' ? '-' : ' ') + op.text);
    }
    return out.join('\n') + '\n';
  }

  return {
    diff: diff,
    unified: unified,
    split: split
  };
});
