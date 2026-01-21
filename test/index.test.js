'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const {
  diff,
  diffFiles,
  diffStrings,
  format,
  formatChange,
  patch,
  reverse,
  getAtPath,
  parsePath,
  deepEqual,
  TYPES
} = require('../src/index.js');

const TEST_DIR = path.join(__dirname, 'fixtures');

function createTestFile(name, content) {
  const filePath = path.join(TEST_DIR, name);
  fs.writeFileSync(filePath, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  return filePath;
}

describe('json-diff', () => {
  beforeEach(() => {
    fs.mkdirSync(TEST_DIR, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(TEST_DIR, { recursive: true, force: true });
  });

  describe('deepEqual()', () => {
    it('should compare primitives', () => {
      assert.strictEqual(deepEqual(1, 1), true);
      assert.strictEqual(deepEqual('a', 'a'), true);
      assert.strictEqual(deepEqual(true, true), true);
      assert.strictEqual(deepEqual(null, null), true);
      assert.strictEqual(deepEqual(1, 2), false);
      assert.strictEqual(deepEqual('a', 'b'), false);
    });

    it('should compare arrays', () => {
      assert.strictEqual(deepEqual([1, 2], [1, 2]), true);
      assert.strictEqual(deepEqual([1, 2], [1, 3]), false);
      assert.strictEqual(deepEqual([1, 2], [1, 2, 3]), false);
      assert.strictEqual(deepEqual([], []), true);
    });

    it('should compare objects', () => {
      assert.strictEqual(deepEqual({ a: 1 }, { a: 1 }), true);
      assert.strictEqual(deepEqual({ a: 1 }, { a: 2 }), false);
      assert.strictEqual(deepEqual({ a: 1 }, { b: 1 }), false);
      assert.strictEqual(deepEqual({}, {}), true);
    });

    it('should compare nested structures', () => {
      assert.strictEqual(deepEqual({ a: { b: 1 } }, { a: { b: 1 } }), true);
      assert.strictEqual(deepEqual({ a: { b: 1 } }, { a: { b: 2 } }), false);
      assert.strictEqual(deepEqual({ a: [1, 2] }, { a: [1, 2] }), true);
      assert.strictEqual(deepEqual([{ a: 1 }], [{ a: 1 }]), true);
    });

    it('should handle null vs undefined', () => {
      assert.strictEqual(deepEqual(null, undefined), false);
      assert.strictEqual(deepEqual(null, null), true);
    });
  });

  describe('diff()', () => {
    it('should return equal for identical objects', () => {
      const result = diff({ a: 1 }, { a: 1 });
      assert.strictEqual(result.equal, true);
      assert.strictEqual(result.changes.length, 0);
    });

    it('should detect added keys', () => {
      const result = diff({ a: 1 }, { a: 1, b: 2 });
      assert.strictEqual(result.equal, false);
      assert.strictEqual(result.summary.added, 1);
      assert.ok(result.changes.some(c => c.type === TYPES.ADDED && c.path === 'b'));
    });

    it('should detect removed keys', () => {
      const result = diff({ a: 1, b: 2 }, { a: 1 });
      assert.strictEqual(result.equal, false);
      assert.strictEqual(result.summary.removed, 1);
      assert.ok(result.changes.some(c => c.type === TYPES.REMOVED && c.path === 'b'));
    });

    it('should detect changed values', () => {
      const result = diff({ a: 1 }, { a: 2 });
      assert.strictEqual(result.equal, false);
      assert.strictEqual(result.summary.changed, 1);
      assert.ok(result.changes.some(c => c.type === TYPES.CHANGED && c.path === 'a'));
    });

    it('should handle nested objects', () => {
      const result = diff({ a: { b: 1 } }, { a: { b: 2 } });
      assert.strictEqual(result.summary.changed, 1);
      assert.ok(result.changes.some(c => c.path === 'a.b'));
    });

    it('should handle arrays', () => {
      const result = diff({ arr: [1, 2] }, { arr: [1, 3] });
      assert.ok(result.changes.some(c => c.path === 'arr[1]'));
    });

    it('should detect added array elements', () => {
      const result = diff({ arr: [1] }, { arr: [1, 2] });
      assert.ok(result.changes.some(c => c.type === TYPES.ADDED && c.path === 'arr[1]'));
    });

    it('should detect removed array elements', () => {
      const result = diff({ arr: [1, 2] }, { arr: [1] });
      assert.ok(result.changes.some(c => c.type === TYPES.REMOVED && c.path === 'arr[1]'));
    });

    it('should handle type changes', () => {
      const result = diff({ a: 1 }, { a: '1' });
      assert.strictEqual(result.summary.changed, 1);
    });

    it('should handle null values', () => {
      const result = diff({ a: null }, { a: 1 });
      assert.strictEqual(result.summary.changed, 1);
    });

    it('should handle empty objects', () => {
      const result = diff({}, {});
      assert.strictEqual(result.equal, true);
    });

    it('should handle deeply nested changes', () => {
      const result = diff(
        { a: { b: { c: { d: 1 } } } },
        { a: { b: { c: { d: 2 } } } }
      );
      assert.ok(result.changes.some(c => c.path === 'a.b.c.d'));
    });

    it('should provide correct summary', () => {
      const result = diff(
        { a: 1, b: 2, c: 3 },
        { a: 1, b: 99, d: 4 }
      );
      assert.strictEqual(result.summary.added, 1); // d
      assert.strictEqual(result.summary.removed, 1); // c
      assert.strictEqual(result.summary.changed, 1); // b
      assert.strictEqual(result.summary.total, 3);
    });
  });

  describe('diffFiles()', () => {
    it('should compare two JSON files', () => {
      const file1 = createTestFile('a.json', { name: 'test' });
      const file2 = createTestFile('b.json', { name: 'test2' });

      const result = diffFiles(file1, file2);
      assert.strictEqual(result.equal, false);
      assert.ok(result.leftPath.endsWith('a.json'));
      assert.ok(result.rightPath.endsWith('b.json'));
    });

    it('should return equal for identical files', () => {
      const file1 = createTestFile('a.json', { a: 1 });
      const file2 = createTestFile('b.json', { a: 1 });

      const result = diffFiles(file1, file2);
      assert.strictEqual(result.equal, true);
    });

    it('should throw for invalid JSON', () => {
      const file1 = createTestFile('a.json', '{ invalid }');
      const file2 = createTestFile('b.json', { a: 1 });

      assert.throws(() => diffFiles(file1, file2), /Invalid JSON/);
    });

    it('should throw for missing file', () => {
      const file1 = createTestFile('a.json', { a: 1 });

      assert.throws(() => diffFiles(file1, '/nonexistent.json'));
    });
  });

  describe('diffStrings()', () => {
    it('should compare two JSON strings', () => {
      const result = diffStrings('{"a":1}', '{"a":2}');
      assert.strictEqual(result.equal, false);
      assert.strictEqual(result.summary.changed, 1);
    });

    it('should return equal for identical strings', () => {
      const result = diffStrings('{"a":1}', '{"a":1}');
      assert.strictEqual(result.equal, true);
    });

    it('should throw for invalid JSON', () => {
      assert.throws(() => diffStrings('{ invalid }', '{"a":1}'));
    });
  });

  describe('format()', () => {
    it('should format equal result', () => {
      const result = diff({ a: 1 }, { a: 1 });
      const output = format(result, { color: false });
      assert.ok(output.includes('No differences'));
    });

    it('should format added changes', () => {
      const result = diff({}, { a: 1 });
      const output = format(result, { color: false });
      assert.ok(output.includes('+ a:'));
    });

    it('should format removed changes', () => {
      const result = diff({ a: 1 }, {});
      const output = format(result, { color: false });
      assert.ok(output.includes('- a:'));
    });

    it('should format changed values', () => {
      const result = diff({ a: 1 }, { a: 2 });
      const output = format(result, { color: false });
      assert.ok(output.includes('~ a:'));
      assert.ok(output.includes('→'));
    });

    it('should include summary by default', () => {
      const result = diff({ a: 1 }, { a: 2 });
      const output = format(result, { color: false });
      assert.ok(output.includes('changed'));
    });

    it('should hide summary when requested', () => {
      const result = diff({ a: 1 }, { a: 2 });
      const output = format(result, { color: false, showSummary: false });
      assert.ok(!output.includes('1 changed'));
    });
  });

  describe('formatChange()', () => {
    it('should format added change', () => {
      const change = { type: TYPES.ADDED, path: 'foo', value: 'bar' };
      const output = formatChange(change, { color: false });
      assert.ok(output.includes('+ foo:'));
      assert.ok(output.includes('"bar"'));
    });

    it('should format removed change', () => {
      const change = { type: TYPES.REMOVED, path: 'foo', value: 'bar' };
      const output = formatChange(change, { color: false });
      assert.ok(output.includes('- foo:'));
    });

    it('should format changed value', () => {
      const change = { type: TYPES.CHANGED, path: 'foo', oldValue: 1, newValue: 2 };
      const output = formatChange(change, { color: false });
      assert.ok(output.includes('~ foo:'));
      assert.ok(output.includes('1'));
      assert.ok(output.includes('2'));
    });
  });

  describe('patch()', () => {
    it('should apply added changes', () => {
      const obj = { a: 1 };
      const changes = [{ type: TYPES.ADDED, path: 'b', value: 2 }];
      const result = patch(obj, changes);
      assert.deepStrictEqual(result, { a: 1, b: 2 });
    });

    it('should apply removed changes', () => {
      const obj = { a: 1, b: 2 };
      const changes = [{ type: TYPES.REMOVED, path: 'b', value: 2 }];
      const result = patch(obj, changes);
      assert.deepStrictEqual(result, { a: 1 });
    });

    it('should apply changed values', () => {
      const obj = { a: 1 };
      const changes = [{ type: TYPES.CHANGED, path: 'a', oldValue: 1, newValue: 2 }];
      const result = patch(obj, changes);
      assert.deepStrictEqual(result, { a: 2 });
    });

    it('should apply nested changes', () => {
      const obj = { a: { b: 1 } };
      const changes = [{ type: TYPES.CHANGED, path: 'a.b', oldValue: 1, newValue: 2 }];
      const result = patch(obj, changes);
      assert.deepStrictEqual(result, { a: { b: 2 } });
    });

    it('should not modify original object', () => {
      const obj = { a: 1 };
      const changes = [{ type: TYPES.CHANGED, path: 'a', oldValue: 1, newValue: 2 }];
      patch(obj, changes);
      assert.strictEqual(obj.a, 1);
    });
  });

  describe('reverse()', () => {
    it('should swap added and removed', () => {
      const result = {
        equal: false,
        changes: [
          { type: TYPES.ADDED, path: 'a', value: 1 },
          { type: TYPES.REMOVED, path: 'b', value: 2 }
        ],
        summary: { added: 1, removed: 1, changed: 0, total: 2 }
      };

      const reversed = reverse(result);
      assert.ok(reversed.changes.some(c => c.type === TYPES.REMOVED && c.path === 'a'));
      assert.ok(reversed.changes.some(c => c.type === TYPES.ADDED && c.path === 'b'));
      assert.strictEqual(reversed.summary.added, 1);
      assert.strictEqual(reversed.summary.removed, 1);
    });

    it('should swap old and new values in changes', () => {
      const result = {
        equal: false,
        changes: [
          { type: TYPES.CHANGED, path: 'a', oldValue: 1, newValue: 2 }
        ],
        summary: { added: 0, removed: 0, changed: 1, total: 1 }
      };

      const reversed = reverse(result);
      assert.strictEqual(reversed.changes[0].oldValue, 2);
      assert.strictEqual(reversed.changes[0].newValue, 1);
    });
  });

  describe('parsePath()', () => {
    it('should parse simple paths', () => {
      assert.deepStrictEqual(parsePath('foo'), ['foo']);
      assert.deepStrictEqual(parsePath('foo.bar'), ['foo', 'bar']);
    });

    it('should parse array indices', () => {
      assert.deepStrictEqual(parsePath('foo[0]'), ['foo', 0]);
      assert.deepStrictEqual(parsePath('[0]'), [0]);
      assert.deepStrictEqual(parsePath('foo[0].bar'), ['foo', 0, 'bar']);
    });

    it('should handle empty path', () => {
      assert.deepStrictEqual(parsePath(''), []);
    });

    it('should handle complex paths', () => {
      assert.deepStrictEqual(parsePath('a.b[0].c[1].d'), ['a', 'b', 0, 'c', 1, 'd']);
    });
  });

  describe('getAtPath()', () => {
    it('should get simple values', () => {
      assert.strictEqual(getAtPath({ a: 1 }, 'a'), 1);
    });

    it('should get nested values', () => {
      assert.strictEqual(getAtPath({ a: { b: 2 } }, 'a.b'), 2);
    });

    it('should get array elements', () => {
      assert.strictEqual(getAtPath({ arr: [1, 2, 3] }, 'arr[1]'), 2);
    });

    it('should return undefined for missing paths', () => {
      assert.strictEqual(getAtPath({ a: 1 }, 'b'), undefined);
      assert.strictEqual(getAtPath({ a: 1 }, 'a.b'), undefined);
    });
  });

  describe('edge cases', () => {
    it('should handle comparing primitives at root', () => {
      const result = diff(1, 2);
      assert.strictEqual(result.equal, false);
      assert.strictEqual(result.summary.changed, 1);
    });

    it('should handle comparing arrays at root', () => {
      const result = diff([1, 2], [1, 3]);
      assert.strictEqual(result.equal, false);
    });

    it('should handle object vs array', () => {
      const result = diff({ 0: 'a' }, ['a']);
      assert.strictEqual(result.equal, false);
    });

    it('should handle deeply nested arrays', () => {
      const result = diff(
        { a: [{ b: [1, 2] }] },
        { a: [{ b: [1, 3] }] }
      );
      assert.ok(result.changes.some(c => c.path.includes('[1]')));
    });

    it('should handle special characters in keys', () => {
      const result = diff(
        { 'a.b': 1 },
        { 'a.b': 2 }
      );
      assert.strictEqual(result.summary.changed, 1);
    });
  });
});
