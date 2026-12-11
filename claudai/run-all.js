/**
 * Runs every question file in this repo with Node and reports failures.
 *
 * Usage (from the claudai folder):
 *   node run-all.js              -> run every topic
 *   node run-all.js 03-strings   -> run only folders whose name contains "03-strings"
 *
 * A file "fails" if it exits with a non-zero code, times out, or prints a line
 * starting with "FAIL".
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const filter = process.argv[2] || '';

const folders = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d{2}-/.test(d.name) && d.name.includes(filter))
  .map((d) => d.name)
  .sort();

let total = 0;
const failures = [];

for (const folder of folders) {
  const files = fs
    .readdirSync(path.join(root, folder))
    .filter((f) => f.endsWith('.js'))
    .sort();

  for (const file of files) {
    total++;
    const rel = `${folder}/${file}`;
    const result = spawnSync(process.execPath, [path.join(root, folder, file)], {
      encoding: 'utf8',
      timeout: 15000,
    });
    const output = `${result.stdout || ''}${result.stderr || ''}`;
    const failedChecks = output.split('\n').filter((line) => /^\s*FAIL\b/.test(line));

    if (result.status !== 0 || result.error || failedChecks.length) {
      const reason = result.error
        ? result.error.code === 'ETIMEDOUT' ? 'timed out' : result.error.message
        : result.status !== 0
          ? `exit code ${result.status}`
          : `${failedChecks.length} failing check(s)`;
      failures.push(`${rel} -> ${reason}`);
      console.log(`x ${rel} (${reason})`);
    } else {
      console.log(`ok ${rel}`);
    }
  }
}

console.log(`\n${total - failures.length}/${total} files passed.`);
if (failures.length) {
  console.log('\nFailures:\n' + failures.map((f) => '  ' + f).join('\n'));
  process.exitCode = 1;
}
