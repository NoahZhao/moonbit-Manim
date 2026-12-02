#!/usr/bin/env node
'use strict';

// Package the existing tangent lesson, without recomputing its math in Node.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { sha256, verifyPack } = require('./verify-lesson-pack.cjs');
const root = path.resolve(__dirname, '..');
const interactionUrl = 'https://noahzhao.github.io/moonbit-Manim/?scene=tangent#playground';

function parseArgs(args) {
  const options = { out: 'output/lesson-pack', title: '割线与切线：从观察到探索' };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (!['--out', '--title'].includes(flag) || seen.has(flag)) {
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
  const engine = fs.readFileSync(path.join(root, 'site/assets/engine.js'));
  const context = vm.createContext({});
  vm.runInContext(engine.toString('utf8'), context, { timeout: 10000 });
  const lesson = JSON.parse(context.MoonManim.describeLesson());
  if (!Number.isFinite(lesson.duration) || lesson.duration <= 0 || !lesson.chapters?.length) {
    throw new Error('Invalid lesson metadata');
  }
  const narration = JSON.parse(fs.readFileSync(path.join(root, 'site/assets/narration/tangent.json')));
  // Native accumulated chapter times and measured audio sample times may differ
  // by floating-point roundoff. Match the existing cross-backend time tolerance.
  const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-7;
  if (!near(narration.duration, lesson.duration) ||
      narration.segments.length !== lesson.narration.cues.length ||
      !narration.segments.every((s, i) => {
        const cue = lesson.narration.cues[i];
        return s.key === cue.key && s.text === cue.text && near(s.start, cue.start) && near(s.end, cue.end);
      })) {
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
      const frame = JSON.parse(context.MoonManim.renderLesson(time / lesson.duration));
      if (frame.error || frame.chapter !== i || !frame.svg?.startsWith('<svg ') || /NaN|Infinity/.test(frame.svg)) {
        throw new Error('Invalid lesson checkpoint: ' + i);
      }
      const stem = 'frames/' + String(i + 1).padStart(2, '0');
      write(stem + '.svg', frame.svg);
      write(stem + '.png', await sharp(Buffer.from(frame.svg)).png().toBuffer());
      checkpoints.push({ chapter: i, title: frame.title, time: frame.time, progress: frame.progress,
        values: frame.values, svg: stem + '.svg', png: stem + '.png' });
    }
    for (const [source, target] of [
      ['site/assets/demos/tangent.mp4', 'media/tangent.mp4'],
      ['site/assets/narration/tangent.m4a', 'media/tangent.m4a'],
      ['site/assets/narration/tangent.vtt', 'media/tangent.vtt'],
      ['LICENSE', 'licenses/MIT.txt'],
      ['assets/tex/NOTICE.md', 'licenses/NOTICE.md'],
      ['assets/tex/MATHJAX-LICENSE.txt', 'licenses/MATHJAX-LICENSE.txt'],
      ['scripts/verify-lesson-pack.cjs', 'verify.cjs'],
    ]) write(target, fs.readFileSync(path.join(root, source)));
    const manifest = { format: 'moonmanim-lesson-pack', version: 1, lessonId: 'tangent', title: options.title,
      duration: lesson.duration, interactionUrl, source: { revision, workingTreeDirty, engineSha256: sha256(engine) }, files };
    write('lesson.json', json({ ...lesson, narration: { ...lesson.narration, source: 'media/tangent.m4a' },
      lessonId: 'tangent', title: options.title, interactionUrl, checkpoints }));
    write('chapters.csv', '\uFEFF' + [['chapter', 'start_seconds', 'duration_seconds', 'title', 'caption'],
      ...lesson.chapters.map((c, i) => [i + 1, c.start, c.duration, c.title, c.caption])]
      .map(row => row.map(csv).join(',')).join('\r\n') + '\r\n');
    write('worksheet.md', `# ${options.title}\n\n姓名：________　日期：________\n\n学习目标：解释差商与导数的关系，并用参数实验验证自己的预测。\n\n## 先预测，再观察\n\n对函数 f(x)=x²/4，固定 x=-1.5，依次将 h 设为 2、1、0.1、0。先预测斜率怎样变化，再打开[交互实验](${interactionUrl})，切换自由探索并调整参数。\n\n| h | 我的斜率预测 | 观察到的斜率 | 与导数的差距 |\n| --- | --- | --- | --- |\n| 2 | | | |\n| 1 | | | |\n| 0.1 | | | |\n| 0 | | | |\n\n## 换一个位置\n\n令 h=0，依次选择 x=-2、0、2。切线斜率有什么规律？为什么顶点处的切线是水平的？\n\n## 用图解释\n\n挑选下方一张关键帧，标注 P、Q 和横向间距 h，用自己的话解释割线趋近切线的过程。\n\n${checkpoints.map(c => `### ${c.title}\n\n![${c.title}](${c.png})\n`).join('\n')}\n## 反思\n\n这个实验能说明什么？它与证明任意函数都可导有什么区别？\n`);
    write('teacher-guide.md', `# 教师使用说明\n\n## 一次课堂活动\n\n1. 用 media/tangent.mp4 或关键帧引入问题，暂停后请学生预测。\n2. 发放 worksheet.md，组织学生在交互页切换自由探索，记录参数与斜率。\n3. 用同一份课程的 PNG/SVG 截图讨论结果，最后比较差商与导数。\n\n## 参考答案（不要随学生讲义发放）\n\n对 f(x)=x²/4，差商为 (2x+h)/4，导数为 x/2。在 x=-1.5 处，h=2、1、0.1、0 时对应斜率 -0.25、-0.5、-0.725、-0.75。h=0 使用解析导数，不能将差商原式直接除以零。h=0 且 x=-2、0、2 时，斜率分别为 -1、0、1。\n\n学习者应能描述斜率变化并解释参数作用；观察本例不构成对任意函数可导性的证明。本包不记录学生数据、不自动评分，也没有经过教学效果研究。建议记录首次备课时间、需要人工修改的材料和学生解释中的误区，用于下一轮课程修订。\n`);
    write('README.md', `# ${options.title}\n\n这是 MoonManim 导出的教学交付包，内容来自现有割线课程，共 ${lesson.chapters.length} 章、${lesson.duration} 秒。\n\n- frames/：每章中点的一张 SVG 与 PNG，可用于幻灯片、讲义和报告。\n- media/：已有课程视频、音频和 WebVTT 字幕；播放器需支持相应格式，字幕可手动加载。\n- worksheet.md：学生观察记录单；teacher-guide.md：课堂步骤与参考答案。Markdown 可用文本编辑器查看。\n- lesson.json：章节、参数、旁白和关键帧状态；chapters.csv：可用表格软件打开的章节表。\n- manifest.json：交付格式版本、源码版本状态、浏览器引擎哈希及文件校验值；licenses/：项目与公式资产的许可说明。\n\n视频、音频和图片可离线使用。[参数交互](${interactionUrl}) 仍需要访问在线站点；本包不包含离线交互运行时。\n\n## 校验文件\n\n安装 Node.js 22+ 后，在本目录运行：\n\n\`\`\`sh\nnode verify.cjs\n\`\`\`\n\n校验不需要 npm 安装、MoonBit 或 FFmpeg。校验值用于发现文件缺失或损坏，不是数字签名，也不证明来源可信。\n\n这是课件资源交付，不包含账号、学习记录、LMS 接口或收费系统。重新生成 PNG 需要在源码仓库安装 npm 依赖；此包不包含修改课程所需的全部源码。\n`);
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
    console.log('Offline: images, video, captions, worksheet. Interactive exploration: online link.');
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { parseArgs, packageLesson };
