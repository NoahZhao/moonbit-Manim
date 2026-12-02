'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const sharp = require('sharp');
const { parseArgs, packageLesson } = require('./package-lesson.cjs');
const { verifyPack } = require('./verify-lesson-pack.cjs');

test('pack CLI rejects ambiguous or incomplete options', () => {
  assert.equal(parseArgs([]).out, 'output/lesson-pack');
  assert.equal(parseArgs(['--title', '我的导数课']).title, '我的导数课');
  for (const args of [['--unknown'], ['--out'], ['--out', '--title'],
    ['--title', ''], ['--title', 'a\nb'], ['--out', 'a', '--out', 'b']]) {
    assert.throws(() => parseArgs(args));
  }
});

test('actual lesson exports a portable, deterministic and verifiable teaching pack', async t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'moonmanim-pack-test-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const title = '课堂验收：割线与切线';
  const out = path.join(temporary, 'delivery');
  const { manifest } = await packageLesson({ out, title });
  assert.equal(verifyPack(out).title, title);
  const lesson = JSON.parse(fs.readFileSync(path.join(out, 'lesson.json')));
  assert.equal(lesson.checkpoints.length, 6);
  assert.ok(fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes('assets/playback.js'));
  assert.equal(fs.readFileSync(path.join(out, 'assets/playback.js'), 'utf8'),
    fs.readFileSync(path.join(__dirname, '../site/assets/playback.js'), 'utf8'));
  assert.equal(lesson.narration.source, 'media/tangent.m4a');
  assert.equal(lesson.chapters.reduce((sum, c) => sum + c.duration, 0), lesson.duration);
  for (const [i, frame] of lesson.checkpoints.entries()) {
    assert.equal(frame.chapter, i);
    assert.ok(frame.time >= lesson.chapters[i].start);
    assert.ok(frame.time < lesson.chapters[i].start + lesson.chapters[i].duration);
    assert.ok(fs.readFileSync(path.join(out, frame.svg), 'utf8').startsWith('<svg '));
    const image = await sharp(path.join(out, frame.png)).metadata();
    assert.equal(image.width, 1280);
    assert.equal(image.height, 720);
    assert.equal(image.format, 'png');
    assert.ok(Object.values(frame.values).every(Number.isFinite));
    const v = frame.values;
    assert.ok(Math.abs(v.y - v.x * v.x / 4) < 1e-9);
    assert.ok(Math.abs(v.derivative - v.x / 2) < 1e-9);
    assert.ok(Math.abs(v.slope - (2 * v.x + v.gap) / 4) < 1e-9);
  }
  assert.ok(fs.readFileSync(path.join(out, 'chapters.csv'), 'utf8').startsWith('\uFEFF'));
  assert.ok(fs.readFileSync(path.join(out, 'teacher-guide.md'), 'utf8').includes('-0.725'));
  assert.ok(fs.readFileSync(path.join(out, 'worksheet.md'), 'utf8').includes('frames/06.png'));
  // The recipient can verify using the copied script, entirely outside the repo.
  const result = execFileSync(process.execPath, ['verify.cjs'], { cwd: out, encoding: 'utf8' });
  assert.ok(result.includes('Verified ' + manifest.files.length));
  const second = await packageLesson({ out: path.join(temporary, 'repeat'), title });
  assert.deepEqual(second.manifest, manifest);
  const originalManifest = fs.readFileSync(path.join(out, 'manifest.json'));
  await assert.rejects(packageLesson({ out, title }), /already exists/);
  assert.deepEqual(fs.readFileSync(path.join(out, 'manifest.json')), originalManifest);
  const media = path.join(out, 'media/tangent.mp4');
  const originalMedia = fs.readFileSync(media);
  fs.appendFileSync(media, 'corrupted');
  assert.throws(() => verifyPack(out), /Integrity check failed/);
  fs.writeFileSync(media, originalMedia);
  fs.unlinkSync(path.join(out, 'frames/01.png'));
  assert.throws(() => verifyPack(out), /ENOENT/);
});

test('manifest verification rejects traversal, duplicate entries and escaping symlinks', t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'moonmanim-pack-paths-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const pack = path.join(temporary, 'pack');
  fs.mkdirSync(pack);
  fs.writeFileSync(path.join(temporary, 'outside'), 'private');
  fs.symlinkSync(path.join(temporary, 'outside'), path.join(pack, 'link'));
  const entry = { path: 'safe', bytes: 0, sha256: '0'.repeat(64) };
  for (const files of [
    [{ ...entry, path: '../outside' }], [{ ...entry, path: '/outside' }],
    [{ ...entry, path: 'a\\outside' }], [{ ...entry, path: 'link' }],
  ]) {
    fs.writeFileSync(path.join(pack, 'manifest.json'), JSON.stringify({ format: 'moonmanim-lesson-pack', version: 1, files }));
    assert.throws(() => verifyPack(pack), /Invalid manifest|escapes lesson pack/);
  }
  // Duplicate detection is checked after a valid first file, not a hash failure.
  const { sha256 } = require('./verify-lesson-pack.cjs');
  fs.writeFileSync(path.join(pack, 'safe'), '');
  const valid = { ...entry, sha256: sha256('') };
  fs.writeFileSync(path.join(pack, 'manifest.json'), JSON.stringify({ format: 'moonmanim-lesson-pack', version: 1, files: [valid, valid] }));
  assert.throws(() => verifyPack(pack), /Invalid manifest/);
});
