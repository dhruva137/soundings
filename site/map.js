// The disk map from the app, on example data. The ring layout, the colours and the rules that sort
// paths into colours follow src/sunburst.js and src/core.js of Soundings 0.2.0.
import { drive } from './drive.js';

const CATS = {
  Apps: '#5b8db8', Games: '#8a6fbf', Developer: '#3f9c8c', Media: '#c98b4a', Documents: '#6f9e5a', System: '#8c8c8c', Other: '#b77a8f',
};
const RULES = [
  ['Games', /\\(steamapps|games)(\\|$)/],
  ['Developer', /\\(node_modules|\.venv|\.git|projects|npm-cache|huggingface|\.cache)(\\|$)/],
  ['System', /^c:\\(windows|programdata|pagefile\.sys|hiberfil\.sys)(\\|$)/],
  ['Media', /\\(pictures|videos|music)(\\|$)|\.(mp4|mkv|mov)$/],
  ['Documents', /\\(documents|desktop|downloads)(\\|$)|^c:\\users(\\[^\\]+)?$/],
  ['Apps', /^c:\\program files( \(x86\))?(\\|$)|\\appdata(\\|$)/],
];
const category = (path) => (RULES.find(([, re]) => re.test(path.toLowerCase())) || ['Other'])[0];

const RINGS = 5;
const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const size = (gb) => (gb < 1 ? `${Math.round(gb * 1024)}\u2009MB` : `${gb.toFixed(gb >= 100 ? 0 : 1)}\u2009GB`);

// ---------- lay the whole drive out once: x0..x1 is a share of the circle, depth is the level ----------
const nodes = [];
(function weigh(n) { if (n.children) n.gb = n.children.reduce((t, c) => t + weigh(c), 0); return n.gb; })(drive);
(function place(n, x0, x1, depth, parent) {
  Object.assign(n, { x0, x1, depth, parent, path: parent ? `${parent.path}\\${n.name}` : n.name });
  const own = category(n.path);
  n.cat = n.other ? null : own === 'Other' && parent ? parent.cat : own;
  nodes.push(n);
  if (!n.children) { n.below = 0; return; }
  n.children.sort((a, b) => (a.other ? 1 : 0) - (b.other ? 1 : 0) || b.gb - a.gb);
  let x = x0;
  for (const c of n.children) { const w = ((x1 - x0) * c.gb) / n.gb; place(c, x, x + w, depth + 1, n); x += w; }
  n.below = 1 + Math.max(...n.children.map((c) => c.below));
})(drive, 0, 1, 0, null);

const still = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('map');
const disc = $('disc');
const shortlist = new Set();
let focus = drive;
let hover = null;
let frame = 0;
const target = (n) => ({ x0: n.x0, x1: n.x1, d: n.depth, rings: Math.max(3, Math.min(RINGS, n.below)) });
let view = target(drive);

// ---------- drawing ----------
const mix = (hex, t) => `rgb(${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * t); }).join(',')})`;
function geometry() {
  const w = disc.clientWidth;
  const R = w / 2 - w * 0.03;
  const r0 = R * 0.26;
  return { w, R, r0, ring: (R - r0) / view.rings, c: w / 2 };
}
function arcOf(n, g) {
  const span = view.x1 - view.x0;
  const a0 = Math.max(0, Math.min(1, (n.x0 - view.x0) / span)) * TAU - Math.PI / 2;
  const a1 = Math.max(0, Math.min(1, (n.x1 - view.x0) / span)) * TAU - Math.PI / 2;
  const level = n.depth - view.d;
  const ri = Math.max(g.r0, g.r0 + (level - 1) * g.ring);
  const ro = Math.min(g.R, g.r0 + level * g.ring) - 1.5;
  return a1 - a0 < 0.0045 || ro <= ri ? null : { a0, a1, ri, ro, level };
}
const within = (n, top) => { for (let p = n; p; p = p.parent) if (p === top) return true; return false; };
function draw() {
  const g = geometry();
  if (!g.w) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(g.w * dpr);
  canvas.height = Math.round(g.w * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  for (const n of nodes) {
    const a = arcOf(n, g);
    if (!a) continue;
    ctx.globalAlpha = hover && !within(n, hover) ? 0.4 : 1;
    ctx.beginPath();
    ctx.arc(g.c, g.c, a.ro, a.a0, a.a1);
    ctx.arc(g.c, g.c, a.ri, a.a1, a.a0, true);
    ctx.closePath();
    ctx.fillStyle = n.other ? '#e3e7ee' : mix(CATS[n.cat], Math.max(0, Math.min(0.62, (a.level - 1) * 0.14 + (n.file ? 0.12 : 0))));
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
}

// ---------- the middle, the line and the list ----------
function drawCentre() {
  const n = hover || focus;
  $('c-size').textContent = size(n.gb);
  $('c-name').textContent = hover ? hover.name : focus.parent ? 'Go up' : focus.name;
  const btn = $('centre');
  btn.disabled = !focus.parent;
  btn.setAttribute('aria-label', focus.parent ? `Go up to ${focus.parent.name}` : `${focus.name}, ${size(focus.gb)}`);
}

function drawLine() {
  const trail = [];
  for (let n = focus; n; n = n.parent) trail.unshift(n);
  const list = $('levels');
  const step = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--step'));
  while (list.children.length && list.lastChild.node !== trail[list.children.length - 1]) list.lastChild.remove();
  trail.forEach((n, i) => {
    let li = list.children[i];
    if (!li) {
      li = el('li', 'level');
      li.node = n;
      list.append(li);
    }
    li.style.top = `${i * step}px`;
    const here = n === focus;
    const b = el(here ? 'span' : 'button', here ? 'here' : '');
    if (here) b.setAttribute('aria-current', 'location');
    else { b.type = 'button'; b.addEventListener('click', () => go(n, 'line')); }
    b.append(el('b', '', n.name), el('i', '', size(n.gb)));
    const marks = el('span', 'marks');
    marks.setAttribute('aria-hidden', 'true');
    for (let k = 0; k <= i; k++) marks.append(el('span'));
    li.replaceChildren(marks, b);
  });
  $('line').style.setProperty('--drop', `${trail.length * step}px`);
}

function drawRows() {
  $('rows').replaceChildren(...focus.children.map((n) => {
    const li = el('li');
    li.node = n;
    const row = el(n.children ? 'button' : 'div', n.other ? 'row rest' : 'row');
    const dot = el('span', 'dot');
    dot.style.background = n.other ? 'transparent' : CATS[n.cat];
    const share = el('span', 'share');
    const fill = el('span');
    fill.style.width = `${((n.gb / focus.gb) * 100).toFixed(1)}%`;
    share.append(fill);
    const name = el('span', 'name', n.name);
    name.title = n.name;
    row.append(dot, name, el('i', '', size(n.gb)), share);
    if (n.children) { row.type = 'button'; row.addEventListener('click', () => go(n, 'rows')); }
    li.append(row);
    if (n.file) {
      const b = el('button', 'list-btn');
      b.type = 'button';
      const paint = () => { const on = shortlist.has(n); b.setAttribute('aria-pressed', on); b.textContent = on ? 'On shortlist' : 'Shortlist'; };
      b.setAttribute('aria-label', `Shortlist ${n.name}`);
      b.addEventListener('click', () => { if (!shortlist.delete(n)) shortlist.add(n); paint(); drawShort(); });
      paint();
      li.append(b);
    }
    li.addEventListener('pointerenter', () => light(n));
    li.addEventListener('pointerleave', () => light(null));
    return li;
  }));
}

function drawShort() {
  const n = shortlist.size;
  const gb = [...shortlist].reduce((t, f) => t + f.gb, 0);
  $('short').textContent = n
    ? `Shortlist: ${n} ${n === 1 ? 'file' : 'files'}, ${size(gb)}. In the app, Show opens each one in File Explorer, and you delete it there if you are sure.`
    : 'Pick a ring or a folder to go down. Pick the middle to come back up.';
}

function light(n) {
  if (n === hover) return;
  hover = n;
  for (const li of $('rows').children) li.classList.toggle('lit', !!n && within(n, li.node));
  drawCentre();
  if (!frame) draw();
}

// ---------- moving ----------
function go(n, from) {
  if (!n || !n.children || n === focus) return;
  focus = n;
  hover = null;
  drawCentre(); drawLine(); drawRows();
  $('status').textContent = `${n.name}, ${size(n.gb)}, ${n.children.length} items`;
  // the button that was pressed is gone, so keep the keyboard where the reader was
  if (from === 'rows') ($('rows').querySelector('button') || $('centre')).focus({ preventScroll: true });
  if (from === 'line') ($('levels').querySelector('li:nth-last-child(2) button') || $('rows').querySelector('button')).focus({ preventScroll: true });
  if (from === 'centre' && !n.parent) $('rows').querySelector('button').focus({ preventScroll: true });
  const start = { ...view };
  const end = target(n);
  cancelAnimationFrame(frame);
  if (still.matches) { frame = 0; view = end; draw(); return; }
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.max(0, Math.min(1, (now - t0) / 480));
    const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    for (const k in end) view[k] = start[k] + (end[k] - start[k]) * e;
    if (p === 1) view = end;
    draw();
    frame = p < 1 ? requestAnimationFrame(tick) : 0;
  };
  frame = requestAnimationFrame(tick);
}

function hit(e) {
  const box = canvas.getBoundingClientRect();
  const g = geometry();
  const x = e.clientX - box.left - g.c;
  const y = e.clientY - box.top - g.c;
  const d = Math.hypot(x, y);
  let a = Math.atan2(y, x);
  if (a < -Math.PI / 2) a += TAU;
  return nodes.find((n) => { const s = arcOf(n, g); return s && d >= s.ri && d < s.ro + 1.5 && a >= s.a0 && a < s.a1; }) || null;
}
canvas.addEventListener('pointermove', (e) => {
  if (frame || e.pointerType === 'touch') return;
  const n = hit(e);
  canvas.style.cursor = n?.children ? 'pointer' : 'default';
  light(n);
});
canvas.addEventListener('pointerleave', () => light(null));
canvas.addEventListener('click', (e) => { if (!frame) { const n = hit(e); if (n?.children) go(n, 'map'); else light(n); } });
$('centre').addEventListener('click', () => go(focus.parent, 'centre'));

$('legend').append(...[...new Set(nodes.map((n) => n.cat).filter((c) => c && c !== 'Other'))].sort().map((c) => {
  const li = el('li');
  const dot = el('span', 'dot');
  dot.style.background = CATS[c];
  li.append(dot, c);
  return li;
}));
new ResizeObserver(() => { drawLine(); draw(); }).observe(disc);
drawCentre(); drawLine(); drawRows(); draw();
