/**
 * Browser glue. Reads the form, asks scoring.js what is true, and paints the answer.
 * No framework: the page is small enough that a render function and a few listeners are clearer.
 */
import { DEFAULT_INPUTS, DEFAULT_SCENARIO, SCENARIOS, assess, normalizeInputs, simulate } from './scoring.js';
import { inr, inrCompact, months, pct } from './format.js';
import { decodeState, encodeState } from './state.js';
import { EXAMPLES, EXAMPLE_SCENARIO, exampleInputs } from './examples.js';
import { STATUS_LABEL, VERDICT_COPY, SCENARIO_COPY, TEST_COPY, chartSummary, gapLine } from './copy.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);

const KEYS = Object.keys(DEFAULT_INPUTS);
const MONEY = new Set(['emi', 'income', 'otherIncome', 'expenses', 'savings', 'floorIncome']);
const LEVEL = { fragile: 1, stressed: 2, resilient: 3 };

const field = Object.fromEntries(KEYS.map((key) => [key, $(`f-${key}`)]));
const formatted = Object.fromEntries(KEYS.map((key) => [key, $(`h-${key}`)]));

let scenario = DEFAULT_SCENARIO;

/* ---------- form <-> state ---------- */

function setForm(values) {
  for (const key of KEYS) field[key].value = values[key];
}

function readForm() {
  return normalizeInputs(Object.fromEntries(KEYS.map((key) => [key, field[key].value])));
}

function describe(key, value) {
  if (MONEY.has(key)) return inr(value);
  if (key === 'payCutPct') return `${Math.round(value)}% lower`;
  return value === 0 ? 'none' : months(value);
}

let hashTimer;
function syncHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    const state = encodeState(readForm(), scenario);
    history.replaceState(null, '', state ? `#${state}` : location.pathname + location.search);
  }, 250);
}

/* ---------- scenario picker ---------- */

function buildScenarioPicker() {
  const group = $('scenario-group');
  for (const id of SCENARIOS) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'scenario';
    input.value = id;
    const text = document.createElement('span');
    text.textContent = SCENARIO_COPY[id].label;
    label.append(input, text);
    group.append(label);
  }
  group.addEventListener('change', (event) => {
    if (event.target.name !== 'scenario') return;
    scenario = event.target.value;
    schedulePaint();
    syncHash();
  });
}

/* ---------- examples ---------- */

function buildExamplePicker() {
  const row = $('examples');
  for (const example of EXAMPLES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'example-btn';
    button.dataset.example = example.id;
    button.textContent = example.label;
    row.append(button);
  }
  row.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-example]');
    if (!button) return;
    loadExample(EXAMPLES.find((example) => example.id === button.dataset.example));
  });
}

function loadExample(example) {
  scenario = EXAMPLE_SCENARIO;
  setForm(exampleInputs(example));
  paint();
  syncHash();
}

/** Highlight the example the form currently matches, if any, and show what it is about. */
function markExample(inputs) {
  const match = EXAMPLES.find((example) => {
    const full = exampleInputs(example);
    return KEYS.every((key) => full[key] === inputs[key]);
  });
  for (const button of $('examples').children) {
    button.setAttribute('aria-pressed', String(button.dataset.example === match?.id));
  }
  $('example-blurb').textContent = match ? match.blurb : 'Your own numbers.';
}

function checkScenario() {
  for (const input of $('scenario-group').querySelectorAll('input')) input.checked = input.value === scenario;
}

/* ---------- painting ---------- */

let paintQueued = false;
function schedulePaint() {
  if (paintQueued) return;
  paintQueued = true;
  requestAnimationFrame(() => {
    paintQueued = false;
    paint();
  });
}

function setStatus(node, status) {
  node.textContent = STATUS_LABEL[status];
  node.dataset.status = status;
}

function paintMeter(node, status) {
  [...node.children].forEach((segment, index) => {
    segment.dataset.on = index < LEVEL[status] ? status : '';
  });
}

function paint() {
  const inputs = readForm();
  const a = assess(inputs);
  const sim = simulate(scenario, inputs);

  for (const key of KEYS) formatted[key].textContent = describe(key, inputs[key]);
  markExample(inputs);

  $('snap-detail').textContent = `EMI is ${pct(a.snapshot.ratio)} of income`;
  setStatus($('snap-status'), a.snapshot.status);
  paintMeter($('meter-snap'), a.snapshot.status);

  const passed = a.tests.filter((test) => test.status === 'resilient').length;
  $('stress-detail').textContent = `${passed} of ${a.tests.length} tests passed cleanly`;
  setStatus($('stress-status'), a.overall);
  paintMeter($('meter-stress'), a.overall);

  $('verdict-line').textContent = VERDICT_COPY[a.overall];
  $('gap-line').textContent = gapLine(a.snapshot.status, a.overall);

  $('scenario-hint').textContent = SCENARIO_COPY[scenario].hint;
  checkScenario();
  const summary = chartSummary(sim);
  $('chart-summary').textContent = summary;
  drawChart($('chart'), sim, inputs, `${SCENARIO_COPY[scenario].label}. ${summary}`);

  paintTests(a);
}

function paintTests(a) {
  const items = a.tests.map((test) => {
    const li = document.createElement('li');
    li.className = 'test';
    li.dataset.status = test.status;

    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = STATUS_LABEL[test.status];

    const body = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = TEST_COPY[test.id].title;
    const detail = document.createElement('p');
    detail.textContent = TEST_COPY[test.id].detail(test);
    body.append(title, detail);

    li.append(chip, body);
    return li;
  });
  $('test-list').replaceChildren(...items);
}

/* ---------- the stress curve ---------- */

function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function niceStep(raw) {
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * power;
}

function clipRect(id, x, y, width, height) {
  const clip = svgEl('clipPath', { id });
  clip.append(svgEl('rect', { x, y, width, height }));
  return clip;
}

function drawChart(svg, sim, inputs, label) {
  const width = Math.max(300, Math.floor(svg.parentElement.getBoundingClientRect().width));
  const height = width < 520 ? 270 : 330;
  const m = { l: 56, r: 14, t: 30, b: 34 };
  const iw = width - m.l - m.r;
  const ih = height - m.t - m.b;

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-label', label);
  svg.replaceChildren();

  const balances = sim.series.map((p) => p.balance);
  const lo = Math.min(0, ...balances);
  const hi = Math.max(0, ...balances);
  const span = Math.max(hi - lo, 1000);
  const step = niceStep(span / 4);
  const yMin = lo < 0 ? Math.floor(lo / step) * step : 0;
  const yMax = Math.ceil((hi + span * 0.05) / step) * step;
  const x = (month) => m.l + (month / sim.horizon) * iw;
  const y = (value) => m.t + ((yMax - value) / (yMax - yMin)) * ih;
  const zeroY = y(0);
  const fx = (n) => n.toFixed(1);

  const defs = svgEl('defs');
  defs.append(
    clipRect('clip-above', m.l, m.t, iw, Math.max(zeroY - m.t, 0)),
    clipRect('clip-below', m.l, zeroY, iw, Math.max(m.t + ih - zeroY, 0)),
  );
  svg.append(defs);

  if (scenario !== 'payCut' && inputs.gapMonths > 0) {
    const bandWidth = x(Math.min(inputs.gapMonths, sim.horizon)) - x(0);
    svg.append(svgEl('rect', { class: 'c-band', x: x(0), y: m.t, width: bandWidth, height: ih }));
    if (bandWidth >= 64) svg.append(svgEl('text', { class: 'c-bandlabel', x: x(0) + 6, y: m.t + 15 }, 'No income'));
  }

  for (let k = Math.ceil(yMin / step); k <= Math.floor(yMax / step); k += 1) {
    const value = k * step;
    if (value !== 0) {
      svg.append(svgEl('line', { class: 'c-grid', x1: m.l, x2: m.l + iw, y1: y(value), y2: y(value) }));
    }
    svg.append(svgEl('text', { class: 'c-tick', x: m.l - 8, y: y(value) + 4, 'text-anchor': 'end' }, inrCompact(value)));
  }
  svg.append(svgEl('line', { class: 'c-zero', x1: m.l, x2: m.l + iw, y1: zeroY, y2: zeroY }));

  const points = sim.series.map((p) => `${fx(x(p.month))},${fx(y(p.balance))}`);
  const line = `M${points.join('L')}`;
  const area = `${line}L${fx(x(sim.horizon))},${fx(zeroY)}L${fx(x(0))},${fx(zeroY)}Z`;
  svg.append(
    svgEl('path', { class: 'c-pos', d: area, 'clip-path': 'url(#clip-above)' }),
    svgEl('path', { class: 'c-neg', d: area, 'clip-path': 'url(#clip-below)' }),
    svgEl('path', { class: 'c-line', d: line }),
  );

  for (let month = 0; month <= sim.horizon; month += 6) {
    const anchor = month === 0 ? 'start' : month === sim.horizon ? 'end' : 'middle';
    const text = month === 0 ? 'Now' : month === sim.horizon ? `${month} mo` : String(month);
    svg.append(svgEl('text', { class: 'c-tick', x: x(month), y: m.t + ih + 20, 'text-anchor': anchor }, text));
  }

  if (sim.minMonth > 0) {
    const below = sim.minBalance < 0;
    const cx = x(sim.minMonth);
    const anchor = cx > width * 0.8 ? 'end' : 'middle';
    svg.append(
      svgEl('circle', { class: below ? 'c-dot bad' : 'c-dot', cx, cy: y(sim.minBalance), r: 5 }),
      svgEl('text', { class: 'c-minlabel', x: cx, y: y(sim.minBalance) + (below ? 20 : -11), 'text-anchor': anchor }, inrCompact(sim.minBalance)),
    );
  }

  if (sim.breakMonth !== null) {
    const index = sim.series.findIndex((p) => p.balance < -0.5);
    const before = sim.series[index - 1];
    const after = sim.series[index];
    const crossing = before.month + before.balance / (before.balance - after.balance);
    const cx = x(crossing);
    const flip = cx > width * 0.6;
    svg.append(
      svgEl('line', { class: 'c-break', x1: cx, x2: cx, y1: m.t, y2: m.t + ih }),
      svgEl('circle', { class: 'c-dot bad', cx, cy: zeroY, r: 5 }),
      svgEl('text', { class: 'c-breaklabel', x: cx + (flip ? -8 : 8), y: m.t - 10, 'text-anchor': flip ? 'end' : 'start' }, `Savings run out in month ${sim.breakMonth}`),
    );
  }
}

/* ---------- actions ---------- */

let statusTimer;
function say(message) {
  const node = $('action-status');
  node.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { node.textContent = ''; }, 3000);
}

async function copyLink() {
  clearTimeout(hashTimer);
  const state = encodeState(readForm(), scenario);
  history.replaceState(null, '', state ? `#${state}` : location.pathname + location.search);
  try {
    await navigator.clipboard.writeText(location.href);
    say('Link copied');
  } catch {
    say('Could not copy. Copy the address bar instead.');
  }
}

function reset() {
  loadExample(EXAMPLES[0]);
  say('Back to the example');
}

function loadFromHash() {
  const state = decodeState(location.hash);
  scenario = state.scenario;
  setForm({ ...DEFAULT_INPUTS, ...state.inputs });
}

/* ---------- start ---------- */

buildScenarioPicker();
buildExamplePicker();
loadFromHash();

$('inputs').addEventListener('input', () => {
  schedulePaint();
  syncHash();
});
$('inputs').addEventListener('submit', (event) => event.preventDefault());
$('copy-link').addEventListener('click', copyLink);
$('reset').addEventListener('click', reset);
window.addEventListener('hashchange', () => {
  loadFromHash();
  schedulePaint();
});
new ResizeObserver(schedulePaint).observe($('chart').parentElement);

paint();
document.documentElement.dataset.ready = 'true';
