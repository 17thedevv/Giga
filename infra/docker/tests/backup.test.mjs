import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const shell = process.env.GIGA_TEST_SH ?? 'sh';
const toShellPath = path => process.platform === 'win32'
  ? path.replaceAll('\\', '/').replace(/^([a-z]):/i, '/$1')
  : path;
const successfulDump = 'complete fixture archive';
const competingFile = 'file created while dump runs';
const databaseSuffix = '1234567890abcdef1234567890abcdef';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'giga-backup-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin');
  await mkdir(bin);
  await writeFile(join(dir, '.env'), '# disposable test configuration\n');
  await writeFile(join(bin, 'docker'), `#!/bin/sh
set -eu
cd "$GIGA_BACKUP_TEST_DIR"
printf 'called\\n' >> docker.log
case "$GIGA_BACKUP_TEST_RESULT" in
  success)
    test ! -e giga.dump
    test "$(cat giga.dump.status)" = pending
    printf '%s' '${successfulDump}'
    ;;
  fail) printf 'incomplete archive'; exit 1;;
  empty) ;;
  race)
    printf '%s' '${competingFile}' > giga.dump
    printf '%s' '${successfulDump}'
    ;;
  restore)
    case "$*" in
      *"gen_random_uuid"*) printf '%s\\n' '${databaseSuffix}';;
      *"createdb "*) ;;
      *"restore_db="*) cat >/dev/null;;
      *"pg_restore "*) test "$(cat)" = '${successfulDump}';;
      *) exit 1;;
    esac
    ;;
  *) exit 1;;
esac
`, { mode: 0o700 });
  return {
    run(script, result) {
      const filename = toShellPath(fileURLToPath(new URL(`../${script}`, import.meta.url)));
      return spawnSync(shell, [filename, '--local', 'giga.dump'], {
        cwd: dir,
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: bin + delimiter + process.env.PATH,
          GIGA_BACKUP_TEST_DIR: toShellPath(dir),
          GIGA_BACKUP_TEST_RESULT: result,
        },
        timeout: 10_000,
      });
    },
    read: name => readFile(join(dir, name), 'utf8'),
    write: (name, content) => writeFile(join(dir, name), content),
    access: name => access(join(dir, name)),
    temporaryFiles: async () => (await readdir(dir)).filter(name => /^giga\.dump\.(?:partial\.|status\.)/.test(name)),
  };
}

test('publishes a completed archive and refuses to overwrite it', async t => {
  const files = await fixture(t);
  const result = files.run('backup.sh', 'success');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(await files.read('giga.dump'), successfulDump);
  assert.equal(await files.read('giga.dump.status'), 'complete\n');
  assert.deepEqual(await files.temporaryFiles(), []);
  assert.equal(files.run('backup.sh', 'fail').status, 1);
  assert.equal(await files.read('giga.dump'), successfulDump);
  assert.equal(await files.read('giga.dump.status'), 'complete\n');
  assert.equal(await files.read('docker.log'), 'called\n');
});

for (const result of ['fail', 'empty']) {
  test(`does not publish a ${result === 'fail' ? 'failed' : 'zero-byte'} dump`, async t => {
    const files = await fixture(t);
    const backup = files.run('backup.sh', result);
    assert.equal(backup.status, 1, backup.stderr);
    assert.match(backup.stderr, /Backup failed before publication/);
    await assert.rejects(files.access('giga.dump'), { code: 'ENOENT' });
    assert.equal(await files.read('giga.dump.status'), 'failed\n');
    assert.deepEqual(await files.temporaryFiles(), []);
  });
}

test('preserves a file that appears at the output path during a dump', async t => {
  const files = await fixture(t);
  const backup = files.run('backup.sh', 'race');
  assert.equal(backup.status, 1, backup.stderr);
  assert.equal(await files.read('giga.dump'), competingFile);
  assert.equal(await files.read('giga.dump.status'), 'failed\n');
  assert.deepEqual(await files.temporaryFiles(), []);
});

test('rejects an unfinished backup marker before accessing PostgreSQL', async t => {
  const files = await fixture(t);
  await files.write('giga.dump', 'incomplete archive');
  for (const status of ['pending\n', 'failed\n']) {
    await files.write('giga.dump.status', status);
    const restore = files.run('restore-disposable.sh', 'restore');
    assert.equal(restore.status, 2, restore.stderr);
    assert.match(restore.stderr, /does not record a complete archive/);
  }
  await assert.rejects(files.access('docker.log'), { code: 'ENOENT' });
});

test('continues to restore eligible archives without a status file', async t => {
  const files = await fixture(t);
  await files.write('giga.dump', successfulDump);
  for (const status of [undefined, 'complete\n']) {
    if (status) await files.write('giga.dump.status', status);
    const restore = files.run('restore-disposable.sh', 'restore');
    assert.equal(restore.status, 0, restore.stderr);
    assert.match(restore.stdout, new RegExp(`giga_restore_test_${databaseSuffix}`));
  }
});
