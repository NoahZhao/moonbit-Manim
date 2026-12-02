/* MoonManim offline classroom · MIT. No network or browser storage required. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = globalThis.MoonManimCourse;
  const engine = globalThis.MoonManim;
  const state = { progress: 0, exploring: false, playing: false, parameters: {}, frame: null };
  const source = data?.config ? JSON.stringify(data.config) : null;
  const fields = [];
  const audio = $('audio');
  const present = globalThis.MoonManimPlayback.createPresenter($('stage'));
  const valueFields = new Map();
  let lastTick = null;
  let playbackRequest = 0;
  const format = value => Number(value.toFixed(4)).toString();
  const fail = error => { stop(); $('error').hidden = false; $('error').textContent = '课件无法显示：' + error.message; };
  const parse = text => { const value = JSON.parse(text); if (value.error) throw new Error(value.error); return value; };
  function stop() {
    playbackRequest++;
    state.playing = false;
    audio.pause();
    $('play').textContent = '播放讲解';
    $('play').setAttribute('aria-pressed', 'false');
    lastTick = null;
  }
  function draw() {
    try {
      const frame = source
        ? (state.exploring
          ? parse(engine.exploreCourse(source, JSON.stringify({ values: Object.entries(state.parameters).map(([key, value]) => ({ key, value })) })))
          : parse(engine.renderCourse(source, state.progress)))
        : (state.exploring ? parse(engine.render('tangent', 0, state.parameters.x, state.parameters.h, 0)) : parse(engine.renderLesson(state.progress)));
      if (!state.exploring) state.parameters = frame.parameters || { x: frame.values.x, h: frame.values.gap };
      state.frame = frame;
      present(frame.svg);
      $('stage').setAttribute('aria-label', data.title + '：' + (state.exploring ? '自由探索' : frame.title));
      $('chapter-title').textContent = state.exploring ? '自由探索' : frame.title;
      const caption = state.exploring ? '调整参数，验证你的预测。返回讲解会恢复暂停时刻。' : frame.phase;
      if ($('caption').textContent !== caption) $('caption').textContent = caption;
      $('timeline').value = state.progress;
      $('clock').textContent = `${(state.progress * data.metadata.duration).toFixed(1)} / ${format(data.metadata.duration)} 秒`;
      for (const { parameter, input, output } of fields) {
        input.disabled = !state.exploring;
        input.value = state.parameters[parameter.key];
        output.value = format(state.parameters[parameter.key]) + parameter.unit;
      }
      const labels = { x: '观察位置 x', y: '函数值 y', gap: '间距 h', slope: '割线斜率', derivative: '导数', determinant: '行列式', a2: '面积 a²', b2: '面积 b²', c2: '面积 c²' };
      for (const [key, value] of Object.entries(frame.values)) {
        if (!valueFields.has(key)) {
          const item = document.createElement('div'); item.className = 'value';
          const term = document.createElement('dt'); term.textContent = labels[key] || key;
          const definition = document.createElement('dd');
          item.append(term, definition); $('values').append(item);
          valueFields.set(key, { item, definition });
        }
        const definition = valueFields.get(key).definition;
        const text = format(value);
        if (definition.textContent !== text) definition.textContent = text;
      }
      for (const [key, field] of valueFields) {
        if (!Object.hasOwn(frame.values, key)) { field.item.remove(); valueFields.delete(key); }
      }
      [...$('chapters').children].forEach((button, index) => button.setAttribute('aria-current', String(!state.exploring && frame.chapter === index)));
      $('follow').setAttribute('aria-pressed', String(!state.exploring));
      $('explore').setAttribute('aria-pressed', String(state.exploring));
      $('timeline').disabled = state.exploring;
      $('play').disabled = state.exploring;
      $('mode-hint').textContent = state.exploring ? '已接管参数。返回讲解可恢复原来的课程时刻。' : '跟随章节观察变化，也可以接管当前参数。';
    } catch (error) { fail(error); }
  }
  function seek(progress) {
    stop(); state.exploring = false; state.progress = Math.max(0, Math.min(1, progress));
    if (data.media) audio.currentTime = state.progress * data.metadata.duration;
    draw();
  }
  function tick(timestamp) {
    if (state.playing && !document.hidden) {
      if (data.media) state.progress = Math.min(1, audio.currentTime / data.metadata.duration);
      else if (lastTick !== null) state.progress = Math.min(1, state.progress + (timestamp - lastTick) / 1000 / data.metadata.duration);
      lastTick = timestamp;
      draw();
      if (state.progress >= 1) stop();
    }
    requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', () => { lastTick = null; });
  try {
    if (!data || !engine) throw new Error('缺少课程数据或引擎文件，请重新复制完整课件');
    document.title = data.title + ' · MoonManim';
    $('course-title').textContent = data.title;
    $('description').textContent = data.description;
    for (const parameter of data.metadata.parameters) {
      const container = document.createElement('div'); container.className = 'parameter';
      const label = document.createElement('label'); label.htmlFor = 'parameter-' + parameter.key;
      const text = document.createElement('span'); text.textContent = parameter.label;
      const output = document.createElement('output'); output.htmlFor = label.htmlFor;
      label.append(text, output);
      const input = document.createElement('input'); input.id = label.htmlFor; input.type = 'range';
      input.min = parameter.min; input.max = parameter.max; input.step = parameter.step;
      input.addEventListener('input', () => { state.parameters[parameter.key] = Number(input.value); draw(); });
      container.append(label, input); $('parameters').append(container);
      fields.push({ parameter, input, output });
    }
    data.metadata.chapters.forEach(chapter => {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = chapter.title;
      button.addEventListener('click', () => seek(chapter.start / data.metadata.duration));
      $('chapters').append(button);
    });
    for (const question of data.worksheet) {
      const item = document.createElement('li'); item.textContent = question; $('questions').append(item);
    }
    if (data.media) {
      audio.src = data.media.audio; $('video').src = data.media.video; $('captions').src = data.media.captions;
      $('media').hidden = false;
      $('video').addEventListener('play', stop);
      audio.addEventListener('ended', () => { state.progress = 1; stop(); draw(); });
      audio.addEventListener('error', () => { stop(); $('status').textContent = '音频无法播放。请使用随课件提供的 node serve.cjs 启动后重试；仍可拖动进度探索。'; });
    }
    $('play').addEventListener('click', async () => {
      if (state.playing) { stop(); return; }
      if (state.progress >= 1) seek(0);
      $('video').pause(); state.playing = true; lastTick = null;
      $('play').textContent = '暂停讲解'; $('play').setAttribute('aria-pressed', 'true');
      if (data.media) {
        const request = ++playbackRequest;
        audio.currentTime = state.progress * data.metadata.duration;
        try { await audio.play(); } catch {
          if (request === playbackRequest) { stop(); $('status').textContent = '音频播放未成功，请使用 node serve.cjs 启动课件后重试。'; }
        }
      }
    });
    $('timeline').addEventListener('input', () => seek(Number($('timeline').value)));
    $('explore').addEventListener('click', () => { stop(); state.exploring = true; draw(); });
    $('follow').addEventListener('click', () => { stop(); state.exploring = false; draw(); });
    $('reset').addEventListener('click', () => seek(0));
    $('export').addEventListener('click', () => {
      if (!state.frame) return;
      const url = URL.createObjectURL(new Blob([state.frame.svg], { type: 'image/svg+xml' }));
      const link = document.createElement('a'); link.href = url; link.download = 'moonmanim-frame.svg'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); $('status').textContent = '已导出当前画面的 SVG。';
    });
    draw(); requestAnimationFrame(tick);
  } catch (error) { fail(error); }
})();
