#!/usr/bin/env node
'use strict';

// Real browser regression checks without adding a browser automation dependency.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { loadEngine, compileConfig } = require('./course-tools.cjs');
const root = path.resolve(__dirname, '..');
const chrome = [process.env.MOONMANIM_CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(file => file && fs.existsSync(file));
if (!chrome) throw new Error('Set MOONMANIM_CHROME to a Chrome/Chromium executable to run playback checks.');
const config = JSON.parse(fs.readFileSync(path.join(root, 'templates/courses/matrix.json')));
const { metadata } = compileConfig(config, loadEngine().engine);
const course = { title: config.title, description: config.description, config, metadata,
  worksheet: config.worksheet, media: null };
// Feed exact 60/120 Hz timestamps to the actual application loops. Geometry and
// DOM rendering are real; only the display clock and visibility observer differ.
const clock = `<script>
  let nextFrame;
  window.requestAnimationFrame = callback => { nextFrame = callback; return 1; };
  window.advanceFrame = timestamp => { const callback = nextFrame; nextFrame = null; callback(timestamp); };
  window.IntersectionObserver = class { observe() {} };
</script>`;
const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost').pathname;
  let body;
  let type = 'text/javascript; charset=utf-8';
  if (url === '/') {
    type = 'text/html; charset=utf-8';
    body = '<!doctype html><meta charset="utf-8"><script src="/assets/engine.js"></script>' +
      '<script src="/assets/playback.js"></script><body><pre id="result">Running</pre>' +
      '<iframe id="offline" src="/offline.html"></iframe><iframe id="website" src="/site/index.html"></iframe>' +
      '<script src="/checks.js"></script>';
  } else if (url === '/offline.html') {
    type = 'text/html; charset=utf-8';
    body = fs.readFileSync(path.join(root, 'templates/offline/index.html'), 'utf8')
      .replace('<head>', '<head>' + clock);
  } else if (url === '/assets/course-data.js') body = 'globalThis.MoonManimCourse = ' + JSON.stringify(course);
  else if (url === '/checks.js') body = fs.readFileSync(path.join(__dirname, 'playback.browser.js'));
  else {
    const base = url.startsWith('/site/') ? 'site' : 'templates/offline';
    const local = url.startsWith('/site/') ? url.slice(6) : url.replace(/^\/assets\//, '');
    const file = url === '/assets/engine.js' || url === '/assets/playback.js'
      ? path.join(root, 'site', url) : path.resolve(root, base, local);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end(); return;
    }
    type = ({ '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml' })[path.extname(file)] || type;
    body = fs.readFileSync(file);
    if (url.endsWith('/assets/engine.js')) body = body.toString() + `
      ;(() => {
        const engine = globalThis.MoonManim;
        globalThis.renderCalls = 0;
        const count = method => (...args) => { globalThis.renderCalls++; return engine[method](...args); };
        globalThis.MoonManim = Object.freeze({ ...engine, render: count('render'), renderCourse: count('renderCourse') });
      })();`;
    if (url === '/site/index.html') body = body.toString().replace('<head>', '<head>' + clock);
  }
  response.writeHead(200, { 'Content-Type': type }).end(body);
});

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'moonmanim-playback-'));
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const { stdout } = await promisify(execFile)(chrome, [
      '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--no-sandbox', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required',
      '--user-data-dir=' + profile, '--dump-dom', '--virtual-time-budget=8000',
      `http://127.0.0.1:${server.address().port}/`,
    ], { timeout: 45000, maxBuffer: 8 * 1024 * 1024 });
    const report = /<pre id="result" data-status="([^"]+)">([\s\S]*?)<\/pre>/.exec(stdout);
    if (!report || report[1] !== 'passed') throw new Error(report?.[2] || 'Browser checks did not finish.');
    console.log(report[2].replaceAll('&gt;', '>').replaceAll('&amp;', '&'));
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(profile, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
