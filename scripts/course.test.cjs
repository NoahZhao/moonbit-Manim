'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { loadEngine, compileConfig, createCourse } = require('./course-tools.cjs');
const { packageLesson } = require('./package-lesson.cjs');
const { verifyPack } = require('./verify-lesson-pack.cjs');
const { createServer } = require('../templates/offline/serve.cjs');
const root = path.resolve(__dirname, '..');
const fixture = name => JSON.parse(fs.readFileSync(path.join(root, 'templates/courses', name + '.json')));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} differs from ${b}`);

test('all templates use the MoonBit timeline and mathematical scenes', () => {
  const { engine } = loadEngine();
  for (const name of ['tangent', 'matrix', 'pythagoras']) {
    const { source, metadata } = compileConfig(fixture(name), engine);
    assert.equal(metadata.chapters.length, 3);
    assert.equal(metadata.duration, 10);
    const before = engine.renderCourse(source, 0.4);
    for (const progress of [1, 0, 0.6, 0.2, 0.99, 0.01]) {
      const frame = JSON.parse(engine.renderCourse(source, progress));
      assert.ok(!frame.error, frame.error);
      assert.ok(frame.svg.startsWith('<svg '));
      assert.ok(!/NaN|Infinity/.test(frame.svg));
      assert.ok(Object.values(frame.values).every(Number.isFinite));
      assert.equal(frame.chapter, progress < 0.2 ? 0 : progress < 0.6 ? 1 : 2);
      if (name === 'tangent') near(frame.values.slope, (2 * frame.parameters.x + frame.parameters.h) / 4);
      if (name === 'pythagoras') near(frame.values.a2 + frame.values.b2, frame.values.c2);
    }
    const values = name === 'matrix' ? [{ key: 'scale', value: -1 }, { key: 'progress', value: 1 }] : [];
    const manual = JSON.parse(engine.exploreCourse(source, JSON.stringify({ values })));
    assert.ok(!manual.error);
    if (name === 'matrix') near(manual.values.determinant, -1);
    assert.equal(engine.renderCourse(source, 0.4), before);
    assert.ok(JSON.parse(engine.renderCourse(source, NaN)).error);
    assert.ok(JSON.parse(engine.exploreCourse(source, '{"values":[{"key":"unknown","value":1}]}')).error);
  }
});

test('invalid templates, ranges, targets, durations and easing fail before export', () => {
  const { engine } = loadEngine();
  const mutations = [
    c => { c.version = 2; }, c => { c.template = 'arbitrary-code'; },
    c => { c.parameters[0].min = -100; }, c => { c.parameters[0].initial = 100; },
    c => { c.parameters[0].step = 0; }, c => { c.parameters.pop(); },
    c => { c.parameters[1].key = c.parameters[0].key; },
    c => { c.chapters = []; }, c => { c.chapters[0].duration = 0; },
    c => { c.chapters[0].duration = 4000; },
    c => { c.chapters[1].targets[0].value = 100; },
    c => { c.chapters[1].targets[0].easing = 'eval'; },
    c => { c.chapters[1].targets[0].key = 'unknown'; },
    c => { c.chapters[1].targets.push(c.chapters[1].targets[0]); },
    c => { c.id = '../escape'; }, c => { c.title = ''; },
    c => { c.description = 'a'.repeat(270000); }, c => { c.typo = 'reject'; },
  ];
  for (const mutate of mutations) {
    const config = fixture('tangent'); mutate(config);
    assert.throws(() => compileConfig(config, engine));
  }
});

test('authoring creates editable courses and packs local-only interaction assets', async t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'moonmanim-author-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  for (const template of ['tangent', 'matrix', 'pythagoras']) {
    const course = path.join(temporary, template + '.json');
    createCourse(template, course, '自定义课堂');
    assert.throws(() => createCourse(template, course), /EEXIST/);
    const config = JSON.parse(fs.readFileSync(course));
    config.chapters[0].duration = 3;
    config.chapters[0].title = '我修改的第一章';
    config.worksheet = ['我自己的课堂问题'];
    fs.writeFileSync(course, JSON.stringify(config));
    execFileSync(process.execPath, ['scripts/course.cjs', 'check', course], { cwd: root });
    const out = path.join(temporary, template);
    await packageLesson({ out, course });
    const manifest = verifyPack(out);
    assert.equal(manifest.offlineInteractive, true);
    assert.equal(manifest.title, config.title);
    const lesson = JSON.parse(fs.readFileSync(path.join(out, 'lesson.json')));
    assert.equal(lesson.duration, 11);
    assert.equal(lesson.chapters[0].title, '我修改的第一章');
    assert.equal(fs.existsSync(path.join(out, 'media')), false, 'custom timing must not reuse old narration/video');
    assert.ok(fs.readFileSync(path.join(out, 'worksheet.md'), 'utf8').includes(config.worksheet[0]));
    assert.ok(fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes('assets/engine.js'));
    assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket)\b/.test(fs.readFileSync(path.join(out, 'assets/player.js'), 'utf8')));
    const { engine } = loadEngine();
    const compiled = compileConfig(config, engine);
    for (const checkpoint of lesson.checkpoints) {
      assert.equal(fs.readFileSync(path.join(out, checkpoint.svg), 'utf8'), JSON.parse(engine.renderCourse(compiled.source, checkpoint.progress)).svg);
    }
    execFileSync(process.execPath, ['verify.cjs'], { cwd: out });
  }
});

test('portable local server handles assets, media ranges and missing paths', async t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'moonmanim-serve-'));
  fs.writeFileSync(path.join(temporary, 'index.html'), '<h1>Offline classroom</h1>');
  fs.writeFileSync(path.join(temporary, 'clip.mp4'), '0123456789');
  fs.writeFileSync(path.join(temporary, 'empty.txt'), '');
  const server = createServer(temporary);
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(() => { fs.rmSync(temporary, { recursive: true, force: true }); resolve(); })); });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const url = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.ok((await page.text()).includes('Offline classroom'));
  const head = await fetch(url + '/clip.mp4', { method: 'HEAD' });
  assert.equal(head.headers.get('content-length'), '10');
  const range = await fetch(url + '/clip.mp4', { headers: { Range: 'bytes=2-5' } });
  assert.equal(range.status, 206);
  assert.equal(await range.text(), '2345');
  assert.equal((await fetch(url + '/clip.mp4', { headers: { Range: 'bytes=99-100' } })).status, 416);
  assert.equal((await fetch(url + '/missing')).status, 404);
  assert.equal(await (await fetch(url + '/empty.txt')).text(), '');
  assert.equal((await fetch(url + '/..%2Foutside')).status, 404);
});
