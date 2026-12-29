// Circle's website, moving: your four lines light up as on the app's Home, somebody else's arrive, and
// the two run around the disc between them. Once somebody is on their way to the waitlist, they become
// one form. The numbers are the app's (Ignition.swift, LivingRing.swift, MomentLines.swift). The page
// works the same without this file. It stores nothing and asks nobody anything: the button is a link
// that opens Circle's page at Apple's TestFlight.
(() => {
  'use strict';

  const four = globalThis.FourLines;
  const main = document.querySelector('main');
  if (!four || !main) return;
  const { TURN, FORMS } = four;
  const root = document.documentElement;
  const holder = main.querySelector('.form'), glasses = [...document.querySelectorAll('.glass')], way = main.querySelector('.way'), done = main.querySelector('.done');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (t) => { const u = clamp(t); return u * u * (3 - 2 * u); };
  const now = () => performance.now() / 1000;

  const WHITE = '#fff', ORANGE = '#ff5a1f';
  const THIN = 0.05, FULL = 0.5, BREATH = 4, TRACE = 1.2, RUNNING = 0.8;
  // How far round your light runs before somebody comes.
  const HEAD = 0.955;

  const canvas = document.createElement('canvas');
  canvas.className = 'lines';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const pen = canvas.getContext('2d');
  const copy = document.createElement('canvas'), copying = copy.getContext('2d');

  // Each value is on a spring, as in SwiftUI: how long it takes, and how much it swings.
  const ARRIVE = [0.95, 0.12], TENSE = [0.42, 0], JOIN = [0.66, 0.46], PRESS = [0.3, 0.2];
  const at = {}, speed = {};
  let goal = {}, tune = ARRIVE;
  // Besides the form, `home`: 1 your lines are lit as on Home, 0 as in a moment. And `press`: how much
  // of a finger is on the disc.
  const like = (name, press = 0) => ({ ...FORMS[name], home: name === 'one' ? 1 : 0, press });
  const shape = (name, how, press) => { goal = like(name, press); tune = how; };
  function be(name) {
    goal = like(name);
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
    const joined = clamp(at.joined), home = clamp(at.home), breath = Math.sin((time / BREATH) * TURN);
    const form = four.placed({
      ...at, joined, gap: Math.max(at.gap, 0), push: at.push + (1 - joined) * (1 - home) * 2 * breath, open: Math.max(at.open, 0) * (1 - 0.084 * at.press),
    }, size.x, size.y, size.k);
    // The two directions never come round together, so it doesn't look like a loop.
    const flow = { x: Math.sin((time / 13) * TURN), y: Math.sin((time / 19) * TURN) };
    // They light from twelve o'clock around, slowly at first.
    const u = kindled === null ? 1 : clamp((time - kindled) / TRACE), head = HEAD * (0.3 * u + 0.7 * u * u);
    const light = four.poured({ head, length: head })(form);
    const full = FULL + 0.04 * breath * joined;
    const weight = (side) => (ring, angle) => {
      let share = home > 0 ? full + ((side ? THIN : light(ring, angle)) - full) * home : full;
      for (const wave of waves) if (wave.side === side) share += 0.26 * Math.exp(-(((ring - ((time - wave.from) * 8 - 1)) / 0.9) ** 2));
      return share;
    };
    const near = Math.hypot(at.tx - at.mx, at.ty - at.my) < 640;
    const mine = four.bands(form, false, weight(0), { ends: home > 0 ? [0, head] : [], near, flow });
    const out = four.outer(form);
    if (form.tx - out < size.width && form.ty + out > 0) fill(four.bands(form, true, weight(1), { flow }), ORANGE);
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
    size.glasses.forEach(bend);
  }

  // What lies under a piece of glass bends at its rim, as under the app's: from the edge inwards the
  // same picture again and again, pushed out a little less each time.
  const RIM = 7, DEPTH = 8;
  function bend({ x, y, width, height }) {
    copy.width = Math.ceil(width * size.sharp);
    copy.height = Math.ceil(height * size.sharp);
    copying.drawImage(canvas, -x * size.sharp, -y * size.sharp);
    for (let i = 0; i < RIM; i++) {
      const inset = i * 1.5, more = DEPTH * (1 - i / RIM) ** 2;
      pen.save();
      pen.beginPath();
      pen.roundRect(x + inset, y + inset, width - 2 * inset, height - 2 * inset, height / 2);
      pen.clip();
      pen.clearRect(x, y, width, height);
      pen.drawImage(copy, more * size.sharp, more * size.sharp, (width - 2 * more) * size.sharp, (height - 2 * more) * size.sharp, x, y, width, height);
      pen.restore();
    }
  }

  function arrive() {
    root.classList.add('met');
    shape('pressed', ARRIVE);
    soon(0.45, () => waves.push({ from: now(), side: 1 }, { from: now(), side: 0 }));
  }
  function merge() {
    shape('joined', JOIN);
    // Nothing lies between the two any more. The rest of a swing would open them again.
    at.open = speed.open = 0;
    front = now() + 0.05;
    waves.push({ from: now(), side: 0 }, { from: now(), side: 1 });
  }

  function frame() {
    const time = now();
    const due = plan.filter((step) => step.when <= time);
    plan = plan.filter((step) => step.when > time);
    due.forEach((step) => step.what());
    if (kindled !== null && time - kindled >= TRACE) { kindled = null; soon(0.4, arrive); }
    waves = waves.filter((wave) => time - wave.from < 1.1);
    spring(Math.min(0.05, time - last));
    last = time;
    draw(time);
    running = requestAnimationFrame(frame);
  }

  function measure() {
    const sharp = Math.min(devicePixelRatio || 1, 2), box = holder.getBoundingClientRect(), page = canvas.getBoundingClientRect();
    size = { width: page.width, height: page.height, x: box.left - page.left + box.width / 2, y: box.top - page.top + box.height / 2, k: box.width / 512, sharp };
    size.glasses = glasses.map((glass) => glass.getBoundingClientRect()).map((at) => ({ x: at.left - page.left, y: at.top - page.top, width: at.width, height: at.height }));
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
    if (sent) { be('joined'); kindled = null; front = last - RUNNING; } else { be('one'); kindled = last + 0.1; front = null; }
    running = requestAnimationFrame(frame);
  }
  begin();
  calm.addEventListener('change', begin);
  new ResizeObserver(() => { if (root.classList.contains('live')) { measure(); draw(now()); } }).observe(document.body);

  // A finger on the disc makes it smaller, and the lines stay as close to it (style.css: scale).
  const touch = (press) => { if (!sent && at.home < 0.5) shape('pressed', PRESS, press); };
  way.addEventListener('pointerenter', (event) => touch(event.pointerType === 'mouse' ? 0.5 : 0));
  way.addEventListener('pointerdown', () => touch(1));
  way.addEventListener('pointerup', (event) => touch(event.pointerType === 'mouse' ? 0.5 : 0));
  for (const kind of ['pointerleave', 'pointercancel']) way.addEventListener(kind, () => touch(0));

  // The link opens TestFlight by itself, beside this page; the page says what is left to do, and
  // leads there again if nothing opened.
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
