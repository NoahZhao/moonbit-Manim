#!/usr/bin/env node
'use strict';

// Travels with an exported pack; needs only Node.js, not the authoring toolchain.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');

function verifyPack(directory) {
  const root = fs.realpathSync(directory);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  if (manifest.format !== 'moonmanim-lesson-pack' || manifest.version !== 1 ||
      !Array.isArray(manifest.files) || manifest.files.length === 0) {
    throw new Error('Unsupported lesson pack manifest');
  }
  const seen = new Set();
  for (const file of manifest.files) {
    if (typeof file.path !== 'string' || !file.path || file.path.includes('\\') ||
        file.path.split('/').some(part => !part || part === '.' || part === '..') ||
        path.isAbsolute(file.path) || seen.has(file.path) ||
        !Number.isSafeInteger(file.bytes) || file.bytes < 0 ||
        typeof file.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(file.sha256)) {
      throw new Error('Invalid manifest file entry');
    }
    seen.add(file.path);
    const target = path.join(root, file.path);
    const resolved = fs.realpathSync(target);
    if (!resolved.startsWith(root + path.sep) || !fs.statSync(target).isFile()) {
      throw new Error('File escapes lesson pack: ' + file.path);
    }
    const data = fs.readFileSync(target);
    if (data.length !== file.bytes || sha256(data) !== file.sha256) {
      throw new Error('Integrity check failed: ' + file.path);
    }
  }
  return manifest;
}

if (require.main === module) {
  try {
    const manifest = verifyPack(process.argv[2] || __dirname);
    console.log(`Verified ${manifest.files.length} files: ${manifest.title}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { sha256, verifyPack };
