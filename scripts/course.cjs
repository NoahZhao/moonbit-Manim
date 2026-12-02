#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { loadEngine, compileConfig, createCourse } = require('./course-tools.cjs');

function main(args) {
  const command = args.shift();
  if (command === 'check' && args.length === 1) {
    const { metadata, config } = compileConfig(JSON.parse(fs.readFileSync(args[0], 'utf8')), loadEngine().engine);
    console.log(`Valid: ${config.title}, ${metadata.chapters.length} chapters, ${metadata.duration}s`);
  } else if (command === 'new') {
    const options = { template: 'tangent', out: 'output/my-course.json' };
    const seen = new Set();
    for (let i = 0; i < args.length; i++) {
      const flag = args[i];
      const value = args[++i];
      if (!['--template', '--out', '--title'].includes(flag) || seen.has(flag) || !value || value.startsWith('--')) {
        throw new Error('Usage: course:new -- --template matrix --out courses/my-course.json [--title "标题"]');
      }
      seen.add(flag);
      options[flag.slice(2)] = value;
    }
    console.log('Created ' + createCourse(options.template, options.out, options.title));
  } else {
    throw new Error('Use course:new or course:check <course.json>');
  }
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { main };
