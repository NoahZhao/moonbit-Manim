/* Executed in Chromium by check-playback.cjs. */
window.addEventListener('load', () => {
  const report = document.getElementById('result');
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const results = [];
  try {
    const container = document.createElement('div');
    document.body.append(container);
    const present = MoonManimPlayback.createPresenter(container);
    const parser = new DOMParser();
    function compare(actual, expected) {
      assert(actual.tagName === expected.tagName, 'SVG element type differs');
      assert(actual.attributes.length === expected.attributes.length, 'SVG attribute count differs');
      for (const attribute of expected.attributes) {
        assert(actual.getAttribute(attribute.name) === attribute.value, 'SVG attribute differs: ' + attribute.name);
      }
      assert(actual.children.length === expected.children.length, 'SVG child count differs');
      [...expected.children].forEach((child, index) => compare(actual.children[index], child));
    }
    for (const [scene, a, b, c] of [
      ['matrix', 1, 1.5, 35], ['bezier', 2.6, -2.6, 0], ['pythagoras', 2, 3, 0],
      ['tangent', -1.5, 2, 0], ['lissajous', 3, 2, 90], ['morph', 0, 0, 0.3],
    ]) {
      let retained;
      for (let index = 0; index <= 24; index++) {
        const frame = JSON.parse(MoonManim.render(scene, index / 24, a, b, c));
        const svg = present(frame.svg, scene);
        if (retained) assert(svg === retained, scene + ' replaced the root during playback');
        retained = svg;
        compare(svg, parser.parseFromString(frame.svg, 'image/svg+xml').documentElement);
      }
    }
    results.push('150 frames across six scenes match independently parsed SVG.');
    const svg = container.firstElementChild;
    const overlay = document.createElementNS(svg.namespaceURI, 'g');
    svg.append(overlay);
    const observer = new MutationObserver(() => {});
    observer.observe(svg, { attributes: true, childList: true, subtree: true });
    const unchanged = JSON.parse(MoonManim.render('morph', 1, 0, 0, 0.3)).svg;
    present(unchanged, 'morph');
    assert(observer.takeRecords().length === 0, 'Unchanged frame mutated the SVG');
    present(JSON.parse(MoonManim.render('morph', 0.4, 0, 0, 0.6)).svg, 'morph');
    assert(overlay.parentNode === svg, 'Host overlay was removed');
    observer.disconnect();
    // Explicitly exercise shrinking/growing topology and removal of old attributes.
    const wrap = body => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">\n' + body + '\n</svg>';
    present(wrap('<path d="M 0 0" opacity="0.5"/>\n<path d="M 1 1"/>'), 'topology');
    const retainedPath = container.querySelector('path');
    present(wrap('<path d="M 2 2"/>'), 'topology');
    assert(container.querySelector('path') === retainedPath && !retainedPath.hasAttribute('opacity'), 'Attribute removal lost node identity');
    present(wrap('<path d="M 3 3"/>\n<rect width="1"/>'), 'topology');
    assert(container.querySelectorAll('path').length === 1 && container.querySelectorAll('rect').length === 1, 'Topology reconciliation failed');
    results.push('Static frames make zero SVG mutations; overlays, topology and attributes remain correct.');

    const offline = document.getElementById('offline').contentWindow;
    const offlineDocument = offline.document;
    assert(offlineDocument.getElementById('error').hidden, 'Offline initialization failed: ' + offlineDocument.getElementById('error').textContent);
    for (const hz of [60, 120]) {
      offlineDocument.getElementById('reset').click();
      const retainedSvg = offlineDocument.querySelector('#stage svg');
      offlineDocument.getElementById('play').click();
      offline.renderCalls = 0;
      for (let index = 0; index <= hz; index++) offline.advanceFrame(index * 1000 / hz);
      assert(offline.renderCalls === hz + 1, 'Offline playback skipped ' + hz + ' Hz frames: ' + offline.renderCalls);
      assert(Math.abs(Number(offlineDocument.getElementById('timeline').value) * offline.MoonManimCourse.metadata.duration - 1) < 1e-9, 'Playback time depends on refresh rate');
      assert(offlineDocument.querySelector('#stage svg') === retainedSvg, 'Offline stage replaced its SVG');
    }
    assert(offlineDocument.getElementById('error').hidden, 'Offline player reported an error');
    results.push('Offline player renders every 60/120 Hz tick with identical elapsed time.');

    const website = document.getElementById('website').contentWindow;
    const websiteDocument = website.document;
    const sceneTab = websiteDocument.querySelector('.lab-tab[data-scene="bezier"]');
    sceneTab.click();
    const retainedSvg = websiteDocument.querySelector('#lab-stage svg');
    const retainedHandle = retainedSvg.querySelector('[data-control="0"]');
    const slider = websiteDocument.getElementById('progress');
    for (let index = 1; index <= 10; index++) {
      slider.value = index * 9;
      slider.dispatchEvent(new website.Event('input'));
      assert(websiteDocument.querySelector('#lab-stage svg') === retainedSvg, 'Scrubbing replaced the stage');
      assert(retainedSvg.querySelector('[data-control="0"]') === retainedHandle, 'Scrubbing replaced the drag handle');
      assert(retainedSvg.querySelectorAll('.curve-drag').length === 2, 'Drag overlays accumulated');
    }
    website.renderCalls = 0;
    websiteDocument.getElementById('play-toggle').click();
    for (let index = 0; index <= 120; index++) website.advanceFrame(index * 1000 / 120);
    assert(website.renderCalls >= 121, 'Website still throttles display frames: ' + website.renderCalls);
    assert(websiteDocument.getElementById('engine-error').hidden, 'Website reported an engine error');
    results.push('Website playback follows 120 Hz ticks and preserves Bezier drag handles.');
    report.dataset.status = 'passed';
    report.textContent = results.join('\n');
  } catch (error) {
    report.dataset.status = 'failed';
    report.textContent = error.stack;
  }
});
