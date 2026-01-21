'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Diff operation types
 */
const TYPES = {
  ADDED: 'added',
  REMOVED: 'removed',
  CHANGED: 'changed',
  UNCHANGED: 'unchanged'
};

/**
 * Check if value is a plain object
 * @param {*} value - Value to check
 * @returns {boolean}
 */
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Check if two values are deeply equal
 * @param {*} a - First value
 * @param {*} b - Second value
 * @returns {boolean}
 */
function deepEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== typeof b) return false;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }

  if (isObject(a) && isObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
      if (!deepEqual(a[key], b[key])) return false;
    }
    return true;
  }

  return false;
}

/**
 * Get the type name for display
 * @param {*} value - Value
 * @returns {string} Type name
 */
function getTypeName(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

/**
 * Compute diff between two JSON values
 * @param {*} left - Original value
 * @param {*} right - New value
 * @param {string} path - Current path
 * @returns {Object[]} Array of diff operations
 */
function computeDiff(left, right, currentPath = '') {
  const diffs = [];

  // Same value - no diff
  if (deepEqual(left, right)) {
    return diffs;
  }

  // Handle undefined (added/removed)
  if (left === undefined) {
    diffs.push({
      type: TYPES.ADDED,
      path: currentPath,
      value: right
    });
    return diffs;
  }

  if (right === undefined) {
    diffs.push({
      type: TYPES.REMOVED,
      path: currentPath,
      value: left
    });
    return diffs;
  }

  // Both are arrays - recurse into elements
  if (Array.isArray(left) && Array.isArray(right)) {
    const maxLen = Math.max(left.length, right.length);
    for (let i = 0; i < maxLen; i++) {
      const itemPath = currentPath ? `${currentPath}[${i}]` : `[${i}]`;
      if (i >= left.length) {
        diffs.push({
          type: TYPES.ADDED,
          path: itemPath,
          value: right[i]
        });
      } else if (i >= right.length) {
        diffs.push({
          type: TYPES.REMOVED,
          path: itemPath,
          value: left[i]
        });
      } else {
        diffs.push(...computeDiff(left[i], right[i], itemPath));
      }
    }
    return diffs;
  }

  // Both are plain objects - recurse into keys
  if (isObject(left) && isObject(right)) {
    const allKeys = new Set([...Object.keys(left), ...Object.keys(right)]);

    for (const key of allKeys) {
      const keyPath = currentPath ? `${currentPath}.${key}` : key;
      const hasLeft = Object.prototype.hasOwnProperty.call(left, key);
      const hasRight = Object.prototype.hasOwnProperty.call(right, key);

      if (!hasLeft) {
        diffs.push({
          type: TYPES.ADDED,
          path: keyPath,
          value: right[key]
        });
      } else if (!hasRight) {
        diffs.push({
          type: TYPES.REMOVED,
          path: keyPath,
          value: left[key]
        });
      } else {
        diffs.push(...computeDiff(left[key], right[key], keyPath));
      }
    }

    return diffs;
  }

  // Different types or both primitives with different values
  diffs.push({
    type: TYPES.CHANGED,
    path: currentPath,
    oldValue: left,
    newValue: right
  });

  return diffs;
}

/**
 * Compare two JSON values
 * @param {*} left - Original value
 * @param {*} right - New value
 * @returns {Object} Diff result
 */
function diff(left, right) {
  const diffs = computeDiff(left, right);

  const result = {
    equal: diffs.length === 0,
    changes: diffs,
    summary: {
      added: diffs.filter(d => d.type === TYPES.ADDED).length,
      removed: diffs.filter(d => d.type === TYPES.REMOVED).length,
      changed: diffs.filter(d => d.type === TYPES.CHANGED).length,
      total: diffs.length
    }
  };

  return result;
}

/**
 * Compare two JSON files
 * @param {string} leftPath - Path to first file
 * @param {string} rightPath - Path to second file
 * @returns {Object} Diff result
 */
function diffFiles(leftPath, rightPath) {
  const leftContent = fs.readFileSync(path.resolve(leftPath), 'utf8');
  const rightContent = fs.readFileSync(path.resolve(rightPath), 'utf8');

  let left, right;

  try {
    left = JSON.parse(leftContent);
  } catch (e) {
    throw new Error(`Invalid JSON in ${leftPath}: ${e.message}`);
  }

  try {
    right = JSON.parse(rightContent);
  } catch (e) {
    throw new Error(`Invalid JSON in ${rightPath}: ${e.message}`);
  }

  const result = diff(left, right);
  result.leftPath = path.resolve(leftPath);
  result.rightPath = path.resolve(rightPath);

  return result;
}

/**
 * Compare two JSON strings
 * @param {string} leftStr - First JSON string
 * @param {string} rightStr - Second JSON string
 * @returns {Object} Diff result
 */
function diffStrings(leftStr, rightStr) {
  const left = JSON.parse(leftStr);
  const right = JSON.parse(rightStr);
  return diff(left, right);
}

/**
 * Format a single diff for display
 * @param {Object} change - Diff change
 * @param {Object} options - Format options
 * @returns {string} Formatted diff
 */
function formatChange(change, options = {}) {
  const { color = true } = options;

  const RED = color ? '\x1b[31m' : '';
  const GREEN = color ? '\x1b[32m' : '';
  const YELLOW = color ? '\x1b[33m' : '';
  const RESET = color ? '\x1b[0m' : '';

  const formatValue = (v) => JSON.stringify(v);

  switch (change.type) {
    case TYPES.ADDED:
      return `${GREEN}+ ${change.path}: ${formatValue(change.value)}${RESET}`;
    case TYPES.REMOVED:
      return `${RED}- ${change.path}: ${formatValue(change.value)}${RESET}`;
    case TYPES.CHANGED:
      return `${YELLOW}~ ${change.path}: ${formatValue(change.oldValue)} → ${formatValue(change.newValue)}${RESET}`;
    default:
      return '';
  }
}

/**
 * Format diff result for display
 * @param {Object} result - Diff result
 * @param {Object} options - Format options
 * @returns {string} Formatted diff
 */
function format(result, options = {}) {
  const { color = true, showSummary = true } = options;

  if (result.equal) {
    return color ? '\x1b[32mNo differences\x1b[0m' : 'No differences';
  }

  const lines = [];

  // Group changes by type
  const added = result.changes.filter(c => c.type === TYPES.ADDED);
  const removed = result.changes.filter(c => c.type === TYPES.REMOVED);
  const changed = result.changes.filter(c => c.type === TYPES.CHANGED);

  if (removed.length > 0) {
    for (const change of removed) {
      lines.push(formatChange(change, { color }));
    }
  }

  if (added.length > 0) {
    for (const change of added) {
      lines.push(formatChange(change, { color }));
    }
  }

  if (changed.length > 0) {
    for (const change of changed) {
      lines.push(formatChange(change, { color }));
    }
  }

  if (showSummary) {
    lines.push('');
    const parts = [];
    if (added.length > 0) parts.push(`${added.length} added`);
    if (removed.length > 0) parts.push(`${removed.length} removed`);
    if (changed.length > 0) parts.push(`${changed.length} changed`);
    lines.push(parts.join(', '));
  }

  return lines.join('\n');
}

/**
 * Patch an object with diff changes
 * @param {*} obj - Original object
 * @param {Object[]} changes - Array of changes
 * @returns {*} Patched object
 */
function patch(obj, changes) {
  // Deep clone the object
  let result = JSON.parse(JSON.stringify(obj));

  for (const change of changes) {
    const pathParts = parsePath(change.path);

    if (pathParts.length === 0) {
      // Root level change
      if (change.type === TYPES.ADDED || change.type === TYPES.CHANGED) {
        result = change.type === TYPES.ADDED ? change.value : change.newValue;
      }
      continue;
    }

    // Navigate to parent
    let current = result;
    for (let i = 0; i < pathParts.length - 1; i++) {
      const part = pathParts[i];
      if (current[part] === undefined) {
        current[part] = typeof pathParts[i + 1] === 'number' ? [] : {};
      }
      current = current[part];
    }

    const lastPart = pathParts[pathParts.length - 1];

    switch (change.type) {
      case TYPES.ADDED:
        current[lastPart] = change.value;
        break;
      case TYPES.REMOVED:
        if (Array.isArray(current)) {
          current.splice(lastPart, 1);
        } else {
          delete current[lastPart];
        }
        break;
      case TYPES.CHANGED:
        current[lastPart] = change.newValue;
        break;
    }
  }

  return result;
}

/**
 * Parse a path string into parts
 * @param {string} pathStr - Path string
 * @returns {Array} Path parts
 */
function parsePath(pathStr) {
  if (!pathStr) return [];

  const parts = [];
  let current = '';
  let inBracket = false;

  for (let i = 0; i < pathStr.length; i++) {
    const char = pathStr[i];

    if (char === '[' && !inBracket) {
      if (current) {
        parts.push(current);
        current = '';
      }
      inBracket = true;
    } else if (char === ']' && inBracket) {
      parts.push(parseInt(current, 10));
      current = '';
      inBracket = false;
    } else if (char === '.' && !inBracket) {
      if (current) {
        parts.push(current);
        current = '';
      }
    } else {
      current += char;
    }
  }

  if (current) {
    parts.push(current);
  }

  return parts;
}

/**
 * Get value at path
 * @param {*} obj - Object
 * @param {string} pathStr - Path string
 * @returns {*} Value at path
 */
function getAtPath(obj, pathStr) {
  const parts = parsePath(pathStr);
  let current = obj;

  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }

  return current;
}

/**
 * Create a reverse diff (swap left and right)
 * @param {Object} result - Diff result
 * @returns {Object} Reversed diff
 */
function reverse(result) {
  const reversedChanges = result.changes.map(change => {
    switch (change.type) {
      case TYPES.ADDED:
        return { type: TYPES.REMOVED, path: change.path, value: change.value };
      case TYPES.REMOVED:
        return { type: TYPES.ADDED, path: change.path, value: change.value };
      case TYPES.CHANGED:
        return { type: TYPES.CHANGED, path: change.path, oldValue: change.newValue, newValue: change.oldValue };
      default:
        return change;
    }
  });

  return {
    equal: result.equal,
    changes: reversedChanges,
    summary: {
      added: result.summary.removed,
      removed: result.summary.added,
      changed: result.summary.changed,
      total: result.summary.total
    }
  };
}

module.exports = {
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
};
