const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { gzipSync } = require('node:zlib');
const tar = require('tar');

function archive(t, entries) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'extract-builds-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cwd, 'packages/example'), { recursive: true });
  fs.writeFileSync(
    path.join(cwd, 'packages/example/package.json'),
    JSON.stringify({ name: 'example', version: '1.0.0', files: ['lib'] }),
  );
  fs.mkdirSync(path.join(cwd, 'package-builds'));
  const blocks = [];
  for (const [name, data, type = 'File'] of [['package/package.json', '{}'], ...entries]) {
    const header = new tar.Header({ path: name, type, size: data.length, mode: 0o644 });
    header.encode();
    blocks.push(header.block, Buffer.from(data), Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  fs.writeFileSync(path.join(cwd, 'package-builds/example-1.0.0.tgz'), gzipSync(Buffer.concat(blocks)));
  const result = spawnSync(process.execPath, [path.join(__dirname, 'extract-package-builds.js'), '--extract', 'out'], {
    cwd,
    encoding: 'utf8',
  });
  return { ...result, output: path.join(cwd, 'out') };
}

test('restores file contents across chunks and excludes the packed manifest', (t) => {
  const content = 'x'.repeat(200000);
  const { status, stderr, output } = archive(t, [['package/lib/index.js', content]]);
  assert.equal(status, 0, stderr);
  assert.equal(fs.readFileSync(path.join(output, 'packages/example/lib/index.js'), 'utf8'), content);
  assert.ok(!fs.existsSync(path.join(output, 'packages/example/package.json')));
});

test('rejects entries skipped by tar.list before creating the output directory', (t) => {
  const { status, stderr, output } = archive(t, [['package/lib/data', '', 'ContinuationFile']]);
  assert.equal(status, 1);
  assert.match(stderr, /Unexpected ContinuationFile/);
  assert.ok(!fs.existsSync(output));
});
