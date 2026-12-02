#!/usr/bin/env node
'use strict';

// Measure evaluation + SVG/JSON serialization; this excludes DOM and raster work.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--compare')) {
  throw new Error('Usage: npm run engine:bench -- [--compare /path/to/baseline-engine.js]');
}
function load(file) {
  const source = fs.readFileSync(file, 'utf8');
  const context = vm.createContext({});
  vm.runInContext(source, context);
  return { engine: context.MoonManim, hash: createHash('sha256').update(source).digest('hex').slice(0, 12) };
}
const current = load(path.join(root, 'site/assets/engine.js'));
const baseline = args.length ? load(path.resolve(args[1])) : null;
const scenarios = [
  ['matrix', [1, 1.5, 35]], ['bezier', [2.6, -2.6, 0]], ['pythagoras', [2, 3, 0]],
  ['tangent', [-1.5, 2, 0]], ['lissajous', [3, 2, 90]], ['morph', [0, 0, 0.3]],
  ['lesson', null],
];
function measure(runtime, scene, parameters) {
  const render = t => parameters ? runtime.engine.render(scene, t, ...parameters) : runtime.engine.renderLesson(t);
  for (let i = 0; i < 40; i++) render(i / 39);
  const samples = [];
  for (let i = 0; i < 180; i++) {
    const start = performance.now();
    const result = render(i / 179);
    samples.push(performance.now() - start);
    if (!JSON.parse(result).svg) throw new Error('Invalid benchmark frame: ' + scene);
  }
  samples.sort((a, b) => a - b);
  return { p50: samples[89], p95: samples[170] };
}
console.log(`Node ${process.version} ${process.platform}/${process.arch}; current ${current.hash}` +
  (baseline ? `; baseline ${baseline.hash}` : ''));
console.log('180 frames per scene, after 40 warm-up frames. Times in ms; excludes DOM/raster/encoding.');
console.log('scene\tcurrent p50\tcurrent p95' + (baseline ? '\tbaseline p50\tbaseline p95\tp50 speedup' : ''));
for (const [scene, parameters] of scenarios) {
  const before = baseline && measure(baseline, scene, parameters);
  const after = measure(current, scene, parameters);
  console.log(`${scene}\t${after.p50.toFixed(3)}\t${after.p95.toFixed(3)}` +
    (before ? `\t${before.p50.toFixed(3)}\t${before.p95.toFixed(3)}\t${(before.p50 / after.p50).toFixed(2)}x` : ''));
}
