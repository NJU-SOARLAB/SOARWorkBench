// Landing-page behaviour: header state, the data-driven showcase, lazy 3D viewers,
// prompt copying, CAE meters and the image lightbox. The page works without any of
// it except the showcase, which is rendered from showcase/index.json so that a merged
// pull request appears here without touching this file or the HTML.

const body = document.body;
const lang = body.dataset.lang === 'zh' ? 'zh' : 'en';
const root = body.dataset.root || './';
const docs = body.dataset.docs || './docs/';
const pick = value => (value && typeof value === 'object' ? value[lang] || value.en || '' : value || '');

const desktop = window.matchMedia('(min-width: 900px) and (pointer: fine)').matches;
const saveData = Boolean(navigator.connection && navigator.connection.saveData);
// Models are 2-4 MB each: fetch them unasked on a desktop, on request on a phone.
let autoLoad = (desktop && !saveData) || new URLSearchParams(location.search).has('3d');

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child);
  }
  return node;
}

// Header ---------------------------------------------------------------------
const header = document.querySelector('.site-header');
const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Showcase data ----------------------------------------------------------------
const indexReady = fetch(`${root}showcase/index.json`)
  .then(response => (response.ok ? response.json() : Promise.reject(new Error(`showcase index: ${response.status}`))));
const entryUrl = (entry, file) => `${root}showcase/entries/${entry.id}/${file}`;

// 3D viewers -------------------------------------------------------------------
let viewerModule = null;
const loadViewerModule = () => (viewerModule ||= import('./viewer/swb-viewer.js'));

function canRender() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
const webgl = canRender();

async function mountViewer(stage, entry, { tone = 'light', start } = {}) {
  if (stage.dataset.mounting) return null;
  stage.dataset.mounting = '1';
  const { createViewer } = await loadViewerModule();
  const host = h('div', { class: 'stage-host', style: 'position:absolute;inset:0' });
  stage.append(host);
  const view = entry.viewer || {};
  const viewer = createViewer(host, {
    models: entry.models.map(model => ({ id: model.id, label: pick(model.label), src: entryUrl(entry, model.file) })),
    label: pick(entry.title),
    lang,
    tone,
    azimuth: view.azimuth,
    elevation: view.elevation,
    zoom: view.zoom,
    focus: view.focus || [],
    dim: view.dim || [],
  });
  host.addEventListener('swbv:ready', () => stage.classList.add('is-live'), { once: true });
  host.addEventListener('swbv:error', () => {
    viewer.dispose();
    host.remove();
    delete stage.dataset.mounting;
    stage.dispatchEvent(new CustomEvent('stage:failed'));
  }, { once: true });
  if (start && entry.models.some(model => model.id === start)) viewer.show(start);
  return { viewer, host };
}

function whenVisible(element, callback, margin = '200px') {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(item => item.isIntersecting)) return;
    observer.disconnect();
    callback();
  }, { rootMargin: margin });
  observer.observe(element);
}

// Fixed stages (hero, CAE): a poster first, then the live model.
for (const stage of document.querySelectorAll('[data-viewer]')) {
  const button = stage.querySelector('.stage-load');
  if (!webgl) continue;
  const start = async () => {
    if (button) button.hidden = true;
    const index = await indexReady;
    const entry = index.entries.find(item => item.id === stage.dataset.entry);
    if (entry) await mountViewer(stage, entry, { tone: stage.dataset.tone || 'light', start: stage.dataset.start });
  };
  // A failed download leaves the poster and a button to try again.
  stage.addEventListener('stage:failed', () => { if (button) button.hidden = false; });
  if (button) button.addEventListener('click', start);
  if (autoLoad) whenVisible(stage, start);
  else if (button) button.hidden = false;
}

// Showcase ---------------------------------------------------------------------
const showcase = document.querySelector('[data-showcase]');
if (showcase) {
  const label = showcase.dataset;
  const rail = showcase.querySelector('.showcase-rail');
  const stage = showcase.querySelector('.showcase-stage');
  const info = showcase.querySelector('.showcase-info');
  let live = null;
  let selected = null;
  let inView = false;

  const release = () => {
    if (!live) return;
    live.viewer.dispose();
    live.host.remove();
    live = null;
  };

  const loadStage = async entry => {
    release();
    delete stage.dataset.mounting;
    stage.classList.remove('is-live');
    const mounted = await mountViewer(stage, entry);
    if (!mounted) return;
    if (selected !== entry) {
      mounted.viewer.dispose();
      mounted.host.remove();
      delete stage.dataset.mounting;
      return;
    }
    live = mounted;
  };

  const promptCard = entry => {
    const prompts = entry.prompts || [];
    const text = h('pre', { class: 'prompt-text', tabindex: '0' });
    const card = h('div', { class: 'prompt-card' });
    const showPrompt = index => {
      text.textContent = pick(prompts[index].text);
      text.scrollTop = 0;
      for (const [i, tab] of [...card.querySelectorAll('.prompt-tabs button')].entries()) tab.setAttribute('aria-pressed', String(i === index));
    };
    const head = prompts.length > 1
      ? h('div', { class: 'prompt-tabs', role: 'group', 'aria-label': label.labelPrompt },
        prompts.map((prompt, index) => h('button', { type: 'button', text: pick(prompt.label), onclick: () => showPrompt(index) })))
      : h('span', { text: `${label.labelPrompt} · ${pick(prompts[0].label)}` });
    const copy = h('button', { class: 'copy-btn', type: 'button', 'data-copy': true, 'data-label-copied': label.labelCopied, text: label.labelCopy });
    const more = h('button', { type: 'button', text: label.labelMore, onclick: () => {
      const open = card.classList.toggle('is-open');
      more.textContent = open ? label.labelLess : label.labelMore;
    } });
    card.append(
      h('div', { class: 'prompt-bar' }, head, copy),
      text,
      h('div', { class: 'prompt-foot' }, more, entry.docs ? h('a', { href: `${docs}${entry.docs}.html`, text: `${label.labelReproduce} →` }) : null),
    );
    showPrompt(0);
    return card;
  };

  const select = entry => {
    selected = entry;
    for (const card of rail.querySelectorAll('.rail-card')) card.setAttribute('aria-pressed', String(card.dataset.id === entry.id));

    release();
    stage.replaceChildren();
    stage.classList.remove('is-live');
    delete stage.dataset.mounting;
    stage.append(h('img', { class: 'stage-poster', src: entryUrl(entry, entry.cover), alt: pick(entry.title), style: 'object-fit:cover' }));
    if (webgl && !(autoLoad && inView)) {
      stage.append(h('button', { class: 'stage-load', type: 'button', onclick: event => {
        autoLoad = true;
        event.currentTarget.remove();
        loadStage(entry);
      } }, h('span', { text: label.labelLoad })));
    }
    if (webgl && autoLoad && inView) loadStage(entry);

    const agent = entry.agent || {};
    const meta = [
      `${label.labelBy} ${entry.author.name}`,
      entry.date,
      [pick(agent.harness), agent.model].filter(Boolean).join(' · '),
      pick(agent.wall_time),
    ].filter(Boolean).join('  ·  ');
    info.replaceChildren(
      h('div', { class: 'entry-head' }, h('h3', { text: pick(entry.title) })),
      h('p', { class: 'entry-meta', text: meta }),
      h('p', { class: 'entry-summary', text: pick(entry.summary) }),
      (entry.stats || []).length
        ? h('dl', { class: 'entry-stats' }, entry.stats.map(stat => h('div', {}, h('dt', { text: pick(stat.label) }), h('dd', { text: stat.value }))))
        : null,
      (entry.prompts || []).length ? promptCard(entry) : null,
    );
  };

  indexReady.then(index => {
    const cards = index.entries.map(entry => h('button', {
      class: 'rail-card', type: 'button', 'data-id': entry.id, 'aria-pressed': 'false', onclick: () => select(entry),
    },
    h('img', { src: entryUrl(entry, entry.cover), alt: '', loading: 'lazy' }),
    h('div', {}, h('strong', { text: pick(entry.title) }), h('span', { text: (entry.tags || []).slice(0, 2).join(' · ') }))));
    const slots = Array.from({ length: index.open_slots || 0 }, (_, i) => (i === 0
      ? h('a', { class: 'rail-slot', href: '#contribute' },
        h('strong', { text: label.slotTitle }), h('p', { text: label.slotBlurb }), h('em', { text: `${label.slotCta} →` }))
      : h('a', { class: 'rail-slot is-bare', href: '#contribute', 'aria-label': label.slotTitle, text: `+ ${label.slotTitle}` })));
    rail.replaceChildren(...cards, ...slots);
    if (index.entries.length) select(index.entries[0]);
    whenVisible(stage, () => {
      inView = true;
      if (webgl && autoLoad && selected && !live) {
        const button = stage.querySelector('.stage-load');
        if (button) button.remove();
        loadStage(selected);
      }
    });
  }).catch(() => {
    info.replaceChildren(h('p', { class: 'entry-summary' }, h('a', { href: `${docs}showcase/`, text: `${label.labelReproduce} →` })));
  });
}

// Prompt copy --------------------------------------------------------------------
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  const source = button.closest('.prompt-card').querySelector('.prompt-text');
  try {
    await navigator.clipboard.writeText(source.textContent);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(source);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.execCommand('copy');
    selection.removeAllRanges();
  }
  const idle = button.textContent;
  button.textContent = button.dataset.labelCopied || idle;
  button.classList.add('is-done');
  setTimeout(() => {
    button.textContent = idle;
    button.classList.remove('is-done');
  }, 1800);
});

for (const card of document.querySelectorAll('[data-prompt-src]')) {
  const target = card.querySelector('.prompt-text');
  fetch(card.dataset.promptSrc)
    .then(response => (response.ok ? response.text() : Promise.reject(new Error(String(response.status)))))
    .then(text => { target.textContent = text.trim(); })
    .catch(() => {
      card.querySelector('[data-copy]').hidden = true;
      target.replaceChildren(h('a', { href: `${docs}showcase/contribute.html`, text: `${docs}showcase/contribute.html`, style: 'color:inherit;text-decoration:underline' }));
    });
}

// CAE meters: each tile has its own scale, so the bars only compare before, after
// and the gate within one measure.
for (const metric of document.querySelectorAll('.metric')) {
  const { before, after, gate, max } = metric.dataset;
  const share = value => `${Math.min(100, (Number(value) / Number(max)) * 100).toFixed(1)}%`;
  metric.querySelector('.meter-gate').style.setProperty('--g', share(gate));
  whenVisible(metric, () => {
    metric.querySelector('.meter-before').style.setProperty('--w', share(before));
    metric.querySelector('.meter-after').style.setProperty('--w', share(after));
  }, '-40px');
}

// Lightbox -----------------------------------------------------------------------
const lightbox = document.getElementById('lightbox');
if (lightbox) {
  const image = lightbox.querySelector('img');
  const caption = lightbox.querySelector('.lightbox-caption');
  let opener = null;
  const close = () => {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.documentElement.style.overflow = '';
    if (opener) opener.focus();
  };
  const open = trigger => {
    opener = trigger;
    image.src = trigger.dataset.zoomSrc;
    image.alt = trigger.dataset.zoomCaption || '';
    caption.textContent = trigger.dataset.zoomCaption || '';
    lightbox.dataset.surface = trigger.dataset.zoomSurface || 'dark';
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden';
    lightbox.querySelector('.lightbox-close').focus();
  };
  document.addEventListener('click', event => {
    const trigger = event.target.closest('.is-zoomable[data-zoom-src]');
    if (trigger) open(trigger);
    else if (event.target === lightbox || event.target.closest('.lightbox-close')) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && lightbox.classList.contains('is-open')) close();
    if (event.key === 'Tab' && lightbox.classList.contains('is-open')) {
      event.preventDefault();
      lightbox.querySelector('.lightbox-close').focus();
    }
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.is-zoomable[data-zoom-src]')) {
      event.preventDefault();
      open(event.target);
    }
  });
}
