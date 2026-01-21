#!/usr/bin/env node
'use strict';

const { diffFiles, diffStrings, format, patch } = require('../src/index.js');
const fs = require('fs');
const path = require('path');

const VERSION = '1.0.0';

const HELP = `
json-diff - Compare JSON objects

USAGE
  json-diff <file1> <file2>     Compare two JSON files
  json-diff -s <json1> <json2>  Compare two JSON strings
  echo '{}' | json-diff <file>  Compare stdin with file

OPTIONS
  -s, --string        Interpret arguments as JSON strings
  -o, --output <file> Write diff to file
  --no-color          Disable colored output
  --no-summary        Don't show summary line
  -q, --quiet         Only output exit code (0=same, 1=different)
  -j, --json          Output as JSON
  -p, --patch         Output as patch that can be applied
  -v, --version       Show version
  -h, --help          Show this help

EXIT CODES
  0   Files are identical
  1   Files are different
  2   Error (invalid JSON, file not found, etc.)

EXAMPLES
  json-diff a.json b.json           Compare two files
  json-diff -s '{"a":1}' '{"a":2}'  Compare JSON strings
  json-diff --json a.json b.json    Output diff as JSON
  cat new.json | json-diff old.json Compare stdin with file
`;

function parseArgs(args) {
  const result = {
    files: [],
    string: false,
    output: null,
    color: true,
    summary: true,
    quiet: false,
    json: false,
    patch: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '-h' || arg === '--help') {
      console.log(HELP);
      process.exit(0);
    }

    if (arg === '-v' || arg === '--version') {
      console.log(VERSION);
      process.exit(0);
    }

    if (arg === '-s' || arg === '--string') {
      result.string = true;
    } else if (arg === '-o' || arg === '--output') {
      result.output = args[++i];
    } else if (arg === '--no-color') {
      result.color = false;
    } else if (arg === '--no-summary') {
      result.summary = false;
    } else if (arg === '-q' || arg === '--quiet') {
      result.quiet = true;
    } else if (arg === '-j' || arg === '--json') {
      result.json = true;
    } else if (arg === '-p' || arg === '--patch') {
      result.patch = true;
    } else if (!arg.startsWith('-')) {
      result.files.push(arg);
    }
  }

  return result;
}

async function readStdin() {
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');

    // Check if stdin is a TTY (no piped input)
    if (process.stdin.isTTY) {
      resolve(null);
      return;
    }

    process.stdin.on('data', chunk => data += chunk);
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', reject);
  });
}

async function main() {
  const args = process.argv.slice(2);
  const opts = parseArgs(args);

  // Read stdin if available
  const stdinData = await readStdin();

  let left, right;
  let leftLabel = 'left';
  let rightLabel = 'right';

  try {
    if (opts.string) {
      // String mode
      if (opts.files.length < 2) {
        console.error('Error: Two JSON strings required');
        console.error('Usage: json-diff -s \'{"a":1}\' \'{"b":2}\'');
        process.exit(2);
      }
      left = JSON.parse(opts.files[0]);
      right = JSON.parse(opts.files[1]);
      leftLabel = '(string 1)';
      rightLabel = '(string 2)';
    } else if (stdinData && opts.files.length >= 1) {
      // Stdin + file mode
      left = JSON.parse(stdinData);
      right = JSON.parse(fs.readFileSync(opts.files[0], 'utf8'));
      leftLabel = '(stdin)';
      rightLabel = path.basename(opts.files[0]);
    } else if (opts.files.length >= 2) {
      // Two files mode
      const leftContent = fs.readFileSync(opts.files[0], 'utf8');
      const rightContent = fs.readFileSync(opts.files[1], 'utf8');
      left = JSON.parse(leftContent);
      right = JSON.parse(rightContent);
      leftLabel = path.basename(opts.files[0]);
      rightLabel = path.basename(opts.files[1]);
    } else {
      console.error('Error: Two JSON files required');
      console.error('Usage: json-diff <file1> <file2>');
      process.exit(2);
    }
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(2);
  }

  // Compute diff
  const { diff } = require('../src/index.js');
  const result = diff(left, right);

  // Handle quiet mode
  if (opts.quiet) {
    process.exit(result.equal ? 0 : 1);
  }

  // Format output
  let output;

  if (opts.json) {
    output = JSON.stringify(result, null, 2);
  } else if (opts.patch) {
    output = JSON.stringify({
      leftLabel,
      rightLabel,
      changes: result.changes
    }, null, 2);
  } else {
    if (!result.equal && !opts.json) {
      console.log(`Comparing ${leftLabel} → ${rightLabel}\n`);
    }
    output = format(result, {
      color: opts.color && !opts.output,
      showSummary: opts.summary
    });
  }

  // Output
  if (opts.output) {
    fs.writeFileSync(opts.output, output + '\n');
    console.log(`Diff written to ${opts.output}`);
  } else {
    console.log(output);
  }

  process.exit(result.equal ? 0 : 1);
}

main().catch(e => {
  console.error(`Error: ${e.message}`);
  process.exit(2);
});
