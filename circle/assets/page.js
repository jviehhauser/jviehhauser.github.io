// Circle's website, moving: your four lines light up, somebody else's arrive and press against them,
// and with a place on the waitlist asked for, the two become one form. The numbers are the app's
// (MomentLines.swift, Ignition.swift). The page works the same without this file. It stores nothing
// and asks nobody anything: the button is a link that opens an email.
(() => {
  'use strict';

  const four = globalThis.FourLines;
  const main = document.querySelector('main');
  if (!four || !main) return;
  const { TURN, FORMS } = four;
  const root = document.documentElement;
  const holder = main.querySelector('.form'), way = main.querySelector('.way'), done = main.querySelector('.done');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (t) => { const u = clamp(t); return u * u * (3 - 2 * u); };
  const now = () => performance.now() / 1000;

  const WHITE = '#fff', ORANGE = '#ff5a1f';
  const THIN = 0.05, FULL = 0.5, BREATH = 4, TRACE = 1.2, RUNNING = 0.8;

  const canvas = document.createElement('canvas');
  canvas.className = 'lines';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const pen = canvas.getContext('2d');

  // Each value is on a spring, as in SwiftUI: how long it takes, and how much it swings.
  const ARRIVE = [0.95, 0.12], TENSE = [0.42, 0], JOIN = [0.66, 0.46];
  const at = {}, speed = {};
  let goal = {}, tune = ARRIVE;
  const shape = (name, how) => { goal = FORMS[name]; tune = how; };
  function be(name) {
    goal = FORMS[name];
    for (const key in goal) { at[key] = goal[key]; speed[key] = 0; }
  }
  function spring(passed) {
    const parts = Math.max(1, Math.ceil(passed / 0.004)), dt = passed / parts;
    const pull = TURN / tune[0], drag = 2 * (1 - tune[1]) * pull;
    for (const key in goal) {
      for (let i = 0; i < parts; i++) {
        speed[key] += (pull * pull * (goal[key] - at[key]) - drag * speed[key]) * dt;
        at[key] += speed[key] * dt;
      }
    }
  }

  let kindled = 0;          // when your lines began to light; null once they are lit
  let front = null;         // when their colour began to run through yours
  let waves = [];           // swellings that run outwards: {from, side}
  let plan = [];            // what is still to come: {when, what}
  let sent = false;
  let size = null, running = 0, last = 0;
  const soon = (seconds, what) => plan.push({ when: now() + seconds, what });

  function fill(lines, color) {
    pen.fillStyle = color;
    for (const outlines of lines) {
      pen.beginPath();
      for (const points of outlines) {
        points.forEach(([x, y], index) => { if (index) pen.lineTo(x, y); else pen.moveTo(x, y); });
        pen.closePath();
      }
      pen.fill('evenodd');
    }
  }

  function draw(time) {
    pen.clearRect(0, 0, size.width, size.height);
    const joined = clamp(at.joined), breath = Math.sin((time / BREATH) * TURN);
    const form = four.placed({ ...at, joined, gap: Math.max(at.gap, 0), push: at.push + (1 - joined) * 2 * breath }, size.x, size.y, size.k);
    const weight = (side) => (ring) => {
      let share = FULL + 0.04 * breath * joined;
      for (const wave of waves) if (wave.side === side) share += 0.26 * Math.exp(-(((ring - ((time - wave.from) * 8 - 1)) / 0.9) ** 2));
      return share;
    };
    let cuts = [], share = weight(0);
    if (kindled !== null) {
      // They light from twelve o'clock around, slowly at first.
      const u = clamp((time - kindled) / TRACE), head = (0.3 * u + 0.7 * u * u) * TURN;
      cuts = [0.001, head];
      share = (_, angle) => (angle > 0.001 && angle < head ? FULL : THIN);
    }
    const near = Math.hypot(at.tx - at.mx, at.ty - at.my) < 640;
    const mine = four.bands(form, false, share, { cuts, near });
    const out = four.outer(form);
    if (form.tx - out < size.width && form.ty + out > 0) fill(four.bands(form, true, weight(1)), ORANGE);
    // Their colour runs into your lines, and only the innermost stays yours.
    const run = front === null ? 0 : smooth((time - front) / RUNNING);
    fill(mine.slice(0, 1), WHITE);
    if (run < 1) fill(mine.slice(1), WHITE);
    if (run > 0) {
      pen.save();
      pen.beginPath();
      pen.arc(form.tx, form.ty, run < 1 ? run * 416 * size.k : size.width + size.height, 0, TURN);
      pen.clip();
      fill(mine.slice(1), ORANGE);
      pen.restore();
    }
  }

  function arrive() {
    shape('pressed', ARRIVE);
    soon(0.45, () => waves.push({ from: now(), side: 1 }, { from: now(), side: 0 }));
  }
  function merge() {
    shape('joined', JOIN);
    front = now() + 0.05;
    waves.push({ from: now(), side: 0 }, { from: now(), side: 1 });
  }

  function frame() {
    const time = now();
    const due = plan.filter((step) => step.when <= time);
    plan = plan.filter((step) => step.when > time);
    due.forEach((step) => step.what());
    if (kindled !== null && time - kindled >= TRACE) { kindled = null; arrive(); }
    waves = waves.filter((wave) => time - wave.from < 1.1);
    spring(Math.min(0.05, time - last));
    last = time;
    draw(time);
    running = requestAnimationFrame(frame);
  }

  function measure() {
    const sharp = Math.min(devicePixelRatio || 1, 2), box = holder.getBoundingClientRect(), page = canvas.getBoundingClientRect();
    size = { width: page.width, height: page.height, x: box.left - page.left + box.width / 2, y: box.top - page.top + box.height / 2, k: box.width / 490 };
    canvas.width = Math.round(size.width * sharp);
    canvas.height = Math.round(size.height * sharp);
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  }

  function begin() {
    cancelAnimationFrame(running);
    root.classList.toggle('live', !calm.matches);
    if (calm.matches) return;
    measure();
    plan = []; waves = [];
    last = now();
    if (sent) { be('joined'); kindled = null; front = last - RUNNING; } else { be('one'); kindled = last + 0.25; front = null; }
    running = requestAnimationFrame(frame);
  }
  begin();
  calm.addEventListener('change', begin);
  new ResizeObserver(() => { if (root.classList.contains('live')) { measure(); draw(now()); } }).observe(document.body);

  // The two lean into each other while a finger or the pointer is on the button.
  const lean = (closer) => { if (!sent && kindled === null) shape(closer ? 'tense' : 'pressed', closer ? TENSE : ARRIVE); };
  for (const kind of ['pointerenter', 'pointerdown', 'focus']) way.addEventListener(kind, () => lean(true));
  for (const kind of ['pointerleave', 'pointercancel', 'blur']) way.addEventListener(kind, () => lean(false));

  // The link opens the email by itself; the page says what is left to do, and where to write if
  // nothing opened.
  way.addEventListener('click', () => {
    if (sent) return;
    sent = true;
    kindled = null;
    plan = [];
    root.classList.add('sent');
    done.hidden = false;
    done.querySelector('h2').focus({ preventScroll: true });
    shape('tense', TENSE);
    soon(TENSE[0], merge);
  });
})();
