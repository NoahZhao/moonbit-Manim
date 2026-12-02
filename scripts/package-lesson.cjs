#!/usr/bin/env node
'use strict';

// Package built-in or configured courses. MoonBit remains the math/timeline runtime.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { sha256, verifyPack } = require('./verify-lesson-pack.cjs');
const { loadEngine, compileConfig } = require('./course-tools.cjs');
const root = path.resolve(__dirname, '..');

function parseArgs(args) {
  const options = { out: 'output/lesson-pack' };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (!['--out', '--title', '--course'].includes(flag) || seen.has(flag)) {
      throw new Error('Unknown or repeated option: ' + flag);
    }
    const value = args[++i];
    if (!value || value.startsWith('--') || /[\r\n\x00]/.test(value) || !value.trim()) {
      throw new Error('Expected a value for ' + flag);
    }
    seen.add(flag);
    options[flag.slice(2)] = value;
  }
  return options;
}

const json = value => JSON.stringify(value, null, 2) + '\n';
const csv = value => '"' + String(value).replaceAll('"', '""') + '"';

async function packageLesson(options) {
  const output = path.resolve(root, options.out);
  if (fs.existsSync(output)) throw new Error('Output already exists; choose a new --out: ' + output);
  const { engine: runtime, source: engine } = loadEngine();
  const configured = options.course
    ? compileConfig(JSON.parse(fs.readFileSync(path.resolve(root, options.course), 'utf8')), runtime) : null;
  const config = configured?.config || null;
  const title = options.title || config?.title || '割线与切线：从观察到探索';
  const lesson = configured?.metadata || JSON.parse(runtime.describeLesson());
  if (!Number.isFinite(lesson.duration) || lesson.duration <= 0 || !lesson.chapters?.length) {
    throw new Error('Invalid lesson metadata');
  }
  const narration = config ? null : JSON.parse(fs.readFileSync(path.join(root, 'site/assets/narration/tangent.json')));
  // Native accumulated chapter times and measured audio sample times may differ
  // by floating-point roundoff. Match the existing cross-backend time tolerance.
  const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-7;
  if (narration && (!near(narration.duration, lesson.duration) ||
      narration.segments.length !== lesson.narration.cues.length ||
      !narration.segments.every((s, i) => {
        const cue = lesson.narration.cues[i];
        return s.key === cue.key && s.text === cue.text && near(s.start, cue.start) && near(s.end, cue.end);
      }))) {
    throw new Error('Narration and browser lesson differ; rebuild the lesson assets first');
  }
  let revision = null;
  let workingTreeDirty = null;
  try {
    revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    workingTreeDirty = Boolean(execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
  } catch { /* A source archive need not include .git. The engine hash still identifies the runtime. */ }
  // Work in a temporary sibling; a failed rasterization never leaves a partial delivery.
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const staging = fs.mkdtempSync(path.join(path.dirname(output), '.lesson-pack-'));
  const files = [];
  const write = (relative, data) => {
    const target = path.join(staging, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    files.push({ path: relative, bytes: Buffer.byteLength(data), sha256: sha256(data) });
  };
  try {
    const sharp = require('sharp');
    const checkpoints = [];
    for (let i = 0; i < lesson.chapters.length; i++) {
      const chapter = lesson.chapters[i];
      const time = chapter.start + chapter.duration / 2;
      const frame = JSON.parse(config ? runtime.renderCourse(configured.source, time / lesson.duration)
        : runtime.renderLesson(time / lesson.duration));
      if (frame.error || frame.chapter !== i || !frame.svg?.startsWith('<svg ') || /NaN|Infinity/.test(frame.svg)) {
        throw new Error('Invalid lesson checkpoint: ' + i);
      }
      const stem = 'frames/' + String(i + 1).padStart(2, '0');
      write(stem + '.svg', frame.svg);
      write(stem + '.png', await sharp(Buffer.from(frame.svg)).png().toBuffer());
      checkpoints.push({ chapter: i, title: frame.title, time: frame.time, progress: frame.progress,
        values: frame.values, parameters: frame.parameters || { x: frame.values.x, h: frame.values.gap },
        svg: stem + '.svg', png: stem + '.png' });
    }
    for (const [source, target] of [
      ...(!config ? [
        ['site/assets/demos/tangent.mp4', 'media/tangent.mp4'],
        ['site/assets/narration/tangent.m4a', 'media/tangent.m4a'],
        ['site/assets/narration/tangent.vtt', 'media/tangent.vtt'],
      ] : []),
      ['LICENSE', 'licenses/MIT.txt'],
      ['assets/tex/NOTICE.md', 'licenses/NOTICE.md'],
      ['assets/tex/MATHJAX-LICENSE.txt', 'licenses/MATHJAX-LICENSE.txt'],
      ['scripts/verify-lesson-pack.cjs', 'verify.cjs'],
    ]) write(target, fs.readFileSync(path.join(root, source)));
    const manifest = { format: 'moonmanim-lesson-pack', version: 1, lessonId: config?.id || 'tangent', title,
      duration: lesson.duration, interactionUrl: 'index.html', offlineInteractive: true,
      source: { revision, workingTreeDirty, engineSha256: sha256(engine) }, files };
    write('lesson.json', json({ ...lesson,
      ...(config ? {} : { narration: { ...lesson.narration, source: 'media/tangent.m4a' } }),
      lessonId: manifest.lessonId, title, interactionUrl: 'index.html', checkpoints }));
    write('assets/engine.js', engine);
    write('assets/playback.js', fs.readFileSync(path.join(root, 'site/assets/playback.js')));
    const worksheet = config?.worksheet || ['固定 x，改变 h，观察割线斜率怎样趋近导数。', '令 h=0，比较不同 x 处的切线。'];
    const media = config ? null : { audio: 'media/tangent.m4a', video: 'media/tangent.mp4', captions: 'media/tangent.vtt' };
    write('assets/course-data.js', 'globalThis.MoonManimCourse = ' + JSON.stringify({
      title, description: config?.description || '观看、暂停、接管参数，再回到同一段讲解。',
      config, metadata: lesson, worksheet, media,
    }) + ';\n');
    for (const name of ['index.html', 'player.css', 'player.js', 'serve.cjs']) {
      write(name.startsWith('player.') ? 'assets/' + name : name,
        fs.readFileSync(path.join(root, 'templates/offline', name)));
    }
    if (config) write('course.json', json(config));
    write('chapters.csv', '\uFEFF' + [['chapter', 'start_seconds', 'duration_seconds', 'title', 'caption'],
      ...lesson.chapters.map((c, i) => [i + 1, c.start, c.duration, c.title, c.caption])]
      .map(row => row.map(csv).join(',')).join('\r\n') + '\r\n');
    write('worksheet.md', config ? `# ${title}\n\n姓名：________　日期：________\n\n打开[离线交互课件](index.html)，先预测，再观察，记录你的解释。\n\n${worksheet.map((q,i) => `## ${i+1}. ${q}\n\n预测：\n\n观察：\n\n解释：\n`).join('\n')}\n## 关键帧\n\n${checkpoints.map(c => `### ${c.title}\n\n![${c.title}](${c.png})\n`).join('\n')}\n` : `# ${title}\n\n姓名：________　日期：________\n\n学习目标：解释差商与导数的关系，并用参数实验验证自己的预测。\n\n## 先预测，再观察\n\n对函数 f(x)=x²/4，固定 x=-1.5，依次将 h 设为 2、1、0.1、0。先预测斜率怎样变化，再打开[离线交互实验](index.html)，切换自由探索并调整参数。\n\n| h | 我的斜率预测 | 观察到的斜率 | 与导数的差距 |\n| --- | --- | --- | --- |\n| 2 | | | |\n| 1 | | | |\n| 0.1 | | | |\n| 0 | | | |\n\n## 换一个位置\n\n令 h=0，依次选择 x=-2、0、2。切线斜率有什么规律？为什么顶点处的切线是水平的？\n\n## 用图解释\n\n挑选下方一张关键帧，标注 P、Q 和横向间距 h，用自己的话解释割线趋近切线的过程。\n\n${checkpoints.map(c => `### ${c.title}\n\n![${c.title}](${c.png})\n`).join('\n')}\n## 反思\n\n这个实验能说明什么？它与证明任意函数都可导有什么区别？\n`);
    write('teacher-guide.md', config ? `# 教师指南：${title}\n\n播放章节后切换自由探索，调整参数验证预测；返回讲解将恢复原来暂停的时刻。\n\n${config.teacherNotes.map(note => '- ' + note).join('\n')}\n\n本课程由模板生成，没有复用内置课程视频或旁白。内容修改后应重新审校数学解释与课堂任务。\n` : `# 教师使用说明\n\n## 一次课堂活动\n\n1. 用 media/tangent.mp4 或关键帧引入问题，暂停后请学生预测。\n2. 发放 worksheet.md，组织学生在交互页切换自由探索，记录参数与斜率。\n3. 用同一份课程的 PNG/SVG 截图讨论结果，最后比较差商与导数。\n\n## 参考答案（不要随学生讲义发放）\n\n对 f(x)=x²/4，差商为 (2x+h)/4，导数为 x/2。在 x=-1.5 处，h=2、1、0.1、0 时对应斜率 -0.25、-0.5、-0.725、-0.75。h=0 使用解析导数，不能将差商原式直接除以零。h=0 且 x=-2、0、2 时，斜率分别为 -1、0、1。\n\n学习者应能描述斜率变化并解释参数作用；观察本例不构成对任意函数可导性的证明。本包不记录学生数据、不自动评分，也没有经过教学效果研究。建议记录首次备课时间、需要人工修改的材料和学生解释中的误区，用于下一轮课程修订。\n`);
    write('README.md', `# ${title}\n\n这是 MoonManim 的离线交互课件，共 ${lesson.chapters.length} 章、${lesson.duration} 秒。\n\n## 开始上课\n\n双击本目录的 index.html，即可离线播放章节、拖动进度、调整参数和导出 SVG。无需联网、npm、MoonBit 或 FFmpeg。\n\n如浏览器限制本地媒体或字幕，安装 Node.js 22+ 后在本目录运行：\n\n\`\`\`sh\nnode serve.cjs\n\`\`\`\n\n然后打开 http://127.0.0.1:4174/。按 Ctrl+C 退出；可用 PORT 环境变量更换端口。\n\n## 交付内容\n\n- assets/：本地交互播放器、MoonBit 引擎和课程数据。\n- frames/：每章中点的 SVG 与 PNG，可插入讲义与幻灯片。\n- worksheet.md：学生记录单；teacher-guide.md：教师说明与参考内容，建议分开发放。\n- lesson.json、chapters.csv：参数、章节和关键帧状态。\n${config ? '- course.json：可修改的模板配置；重新打包会更新页面、章节、图片和讲义。' : '- media/：已有视频、旁白和字幕；播放器中可查看配套视频。'}\n- manifest.json、verify.cjs：版本、来源引擎哈希和交付文件校验；licenses/：许可与资产来源。\n\n## 校验完整性\n\n\`\`\`sh\nnode verify.cjs\n\`\`\`\n\n校验只需要 Node.js，用于发现清单所列文件缺失或损坏，不是数字签名。修改模板配置后需要回到源码仓库重新打包，直接修改 course.json 不会自动更新播放器或校验值。\n\n${config ? '模板课件没有自动生成的视频或旁白；播放使用课程时间线。' : '内置割线课程播放使用本地旁白时钟。'}本课件不收集学习数据，不包含账号、自动评分或 LMS 接口。\n`);
    fs.writeFileSync(path.join(staging, 'manifest.json'), json(manifest));
    verifyPack(staging);
    if (fs.existsSync(output)) throw new Error('Output already exists: ' + output);
    fs.renameSync(staging, output);
    return { output, manifest };
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}

if (require.main === module) {
  Promise.resolve().then(() => packageLesson(parseArgs(process.argv.slice(2)))).then(({ output, manifest }) => {
    console.log(`Packaged ${manifest.files.length} files in ${output}`);
    console.log('Offline interactive classroom: open index.html, or run node serve.cjs inside the pack.');
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { parseArgs, packageLesson };
