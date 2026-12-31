import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

test('distribution check accepts a local Whisper install and rejects distributable archives', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'hyperframes-distribution-test-'));
  const scripts = join(fixture, 'scripts');
  const whisper = join(fixture, 'tools', 'whisper');
  for (const dir of [scripts, whisper, join(fixture, 'style-library')]) {
    mkdirSync(dir, { recursive: true });
  }
  const checker = join(scripts, 'check-kit.mjs');
  copyFileSync(join(import.meta.dirname, '..', 'scripts', 'check-kit.mjs'), checker);
  copyFileSync(join(import.meta.dirname, '..', '.gitignore'), join(fixture, '.gitignore'));
  for (const name of ['AGENTS.md', 'CLAUDE.md', 'scripts/sync-codex-skills.mjs']) {
    writeFileSync(join(fixture, name), '');
  }
  writeFileSync(join(fixture, 'style-library', 'registry.json'), '{"styles":[],"cardCount":0}');
  const archive = Buffer.from('synthetic archive fixture');
  const whisperArchive = join(whisper, 'whisper.zip');
  writeFileSync(whisperArchive, archive);
  writeFileSync(join(whisper, 'whisper.dll'), archive);
  execFileSync('git', ['init', '--quiet'], { cwd: fixture });
  const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '--', 'tools/whisper'], {
    cwd: fixture,
    encoding: 'utf8',
  });
  assert.equal(untracked, '');
  const check = () => spawnSync(process.execPath, [checker], { cwd: fixture, encoding: 'utf8' });
  const local = check();
  assert.equal(local.status, 0, local.stderr);
  assert.deepEqual(readFileSync(whisperArchive), archive);

  writeFileSync(join(fixture, 'distribution.zip'), archive);
  const distribution = check();
  assert.equal(distribution.status, 1);
  assert.match(distribution.stderr, /Private\/binary material in distribution: distribution\.zip/);

  execFileSync('git', ['add', '--force', '--', 'tools/whisper/whisper.zip'], { cwd: fixture });
  assert.match(check().stderr, /Local Whisper installation contains tracked files: tools\/whisper/);
});
