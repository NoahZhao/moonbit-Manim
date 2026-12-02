'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

function loadEngine() {
  const source = fs.readFileSync(path.join(root, 'site/assets/engine.js'));
  const context = vm.createContext({});
  vm.runInContext(source.toString('utf8'), context, { timeout: 10000 });
  return { engine: context.MoonManim, source };
}

function compileConfig(config, engine) {
  if (!config || typeof config !== 'object' || Array.isArray(config) ||
      !/^[a-z][a-z0-9-]{0,63}$/.test(config.id) ||
      typeof config.title !== 'string' || !config.title.trim() || /[\r\n\x00]/.test(config.title)) {
    throw new Error('Course needs a lowercase id and a nonempty single-line title');
  }
  const fields = ['version', 'id', 'template', 'title', 'description', 'parameters', 'chapters', 'worksheet', 'teacherNotes'];
  for (const key of Object.keys(config)) {
    if (!fields.includes(key)) throw new Error('Unknown course field: ' + key);
  }
  const source = JSON.stringify(config);
  if (typeof engine.describeCourse !== 'function') throw new Error('Rebuild the browser engine: npm run site:build');
  const metadata = JSON.parse(engine.describeCourse(source));
  if (metadata.error) throw new Error(metadata.error);
  return { config, source, metadata };
}

function createCourse(template, destination, title) {
  if (!['tangent', 'matrix', 'pythagoras'].includes(template)) throw new Error('Choose template: tangent, matrix, pythagoras');
  const config = JSON.parse(fs.readFileSync(path.join(root, 'templates/courses', template + '.json')));
  if (title !== undefined) config.title = title;
  compileConfig(config, loadEngine().engine);
  const output = path.resolve(destination);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(config, null, 2) + '\n', { flag: 'wx' });
  return output;
}

module.exports = { loadEngine, compileConfig, createCourse };
