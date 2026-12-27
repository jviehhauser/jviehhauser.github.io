// Circle's four lines, as the app draws them: a port of Shared/FourLines.swift, whose comments say
// more. A form is a field with one or two middles, and the lines are its level lines, so any form
// can turn into any other. The website draws them live with this (page.js), and
// tools/site-lines.mjs the still pictures.
(() => {
  'use strict';

  const TURN = 2 * Math.PI;
  const THICKEST = 0.9;
  // From you to them: up and to the right, always.
  const AHEAD = { x: 0.643, y: -0.766 };

  // mx, my your middle; tx, ty theirs. `joined` 0 pressed against each other, 1 one form. `open` how
  // far around the disc between them no line comes, `soft` how far the lines are from circles.
  const alone = (inner, pitch) => ({
    mx: 0, my: 0, tx: AHEAD.x * 900, ty: AHEAD.y * 900, inner, pitch, joined: 0, corner: 30, blend: 62, gap: 5.5, push: 0, open: 0, soft: 1,
  });
  const duo = (reach, inner, pitch, more) => ({
    ...alone(inner, pitch), mx: -AHEAD.x * reach, my: -AHEAD.y * reach, tx: AHEAD.x * reach, ty: AHEAD.y * reach, ...more,
  });
  // The disc between the two, which here is the way onto the waitlist: larger than the app's Echo,
  // because it says more. style.css has it as --disc.
  const DISC = 58;
  // The app's own forms (StageMetrics.swift), in its points, around the middle.
  const FORMS = {
    one: alone(36.5, 37),
    pressed: duo(127, 20, 33.5, { soft: 0.5, open: DISC + 9 }),
    tense: duo(88, 20, 33.5, { corner: 44, soft: 0.2 }),
    joined: duo(104, 23, 34.5, { joined: 1, gap: 0, soft: 0 }),
  };

  const outer = (form) => form.inner + 4 * form.pitch;

  // Where a form is on the page: moved to x, y and `scale` times as large.
  const LENGTHS = ['mx', 'my', 'tx', 'ty', 'inner', 'pitch', 'corner', 'blend', 'gap', 'push', 'open'];
  function placed(form, x, y, scale) {
    const there = { ...form };
    for (const key of LENGTHS) there[key] *= scale;
    there.mx += x; there.tx += x; there.my += y; there.ty += y;
    return there;
  }

  // A thick part of a line, poured: from its head back against the clock, with a round nose, and a
  // hollow where it runs out into the thin line. `head` and `length` are in turns.
  const HOLLOW = 0.323;
  function poured({ head, length, peak = 0.8, low = 0.06, fade = 1, fall = 1.7 }) {
    const body = (behind) => low + (peak - low) * Math.max(1 - behind / fade, 0) ** fall;
    return (form) => (ring, angle) => {
      if (length <= 0) return low;
      const { pitch, inner } = form, around = TURN * (inner + pitch * (ring + 0.5));
      const end = (inside, thick) => {
        const way = inside / Math.max((thick * pitch) / 2, 1);
        if (way >= 1) return 1;
        if (way >= 0.1) return Math.sqrt(1 - (1 - way) ** 2);
        return way > -HOLLOW ? 0.436 * ((way + HOLLOW) / (HOLLOW + 0.1)) ** 2 : 0;
      };
      const thick = (ahead, after, there) => (there - low) * end(ahead * around, there) * end(after * around, there);
      const behind = (((head - angle / TURN) % 1) + 1) % 1, near = (HOLLOW * Math.max((peak * pitch) / 2, 1)) / around;
      const past = behind < length ? behind - length + 1 : behind - length;
      let more = behind < length ? thick(behind, length - behind, body(behind)) : 0;
      if (1 - behind < near) more = Math.max(more, thick(behind - 1, length, peak));
      if (past < near) more = Math.max(more, thick(length, -past, body(length)));
      return low + more * Math.min((length * around) / Math.max(peak * pitch, 1), 1);
    };
  }

  // One side's lines, one after the other from the innermost: each is a list of closed outlines.
  // `share(ring, angle)` is how thick a line is there, as a part of the pitch; around `ends`, in
  // turns, it is drawn finer. `flow` is where soft lines are on their slow way around their shape.
  function bands(form, theirs, share, { ends = [], steps = 168, near = true, flow = { x: 0, y: 0 } } = {}) {
    if (theirs && !near) return [];
    const [ox, oy, px, py] = theirs ? [form.tx, form.ty, form.mx, form.my] : [form.mx, form.my, form.tx, form.ty];
    const apart = near ? Math.max(Math.hypot(px - ox, py - oy), 0.001) : 0;
    const ax = near ? (px - ox) / apart : 0, ay = near ? (py - oy) / apart : 0;
    const sign = theirs ? -1 : 1, lap = form.gap < 0.3 ? 0.35 : 0;
    const out = outer(form), { corner, blend, joined, push, gap, inner, pitch, open } = form;
    const room = apart / 2 + sign * push;

    // What makes lines look poured: they give way on the side somebody comes from, and each keeps to
    // its own way around, turned against the next one.
    const amount = form.soft * (1 - joined), dent = 0.25 * (1 + 0.12 * flow.x);
    const second = 0.9 + 0.55 * flow.y, third = 4.4 + (theirs ? Math.PI : 0) + 0.6 * flow.x;
    const softly = (level, sin, cos, angle) => {
      if (!amount) return level;
      const part = level / out, along = sign * (sin * AHEAD.x - cos * AHEAD.y);
      const waves = 0.03 * Math.sin(2 * angle + second + 1.3 * part) + 0.016 * Math.sin(3 * angle + third - 1.2 * part);
      return level * (1 + amount * (waves - dent * part * Math.exp(4.6 * (along - 1))));
    };

    // The level `reach` away from the middle, and how fast it rises there.
    let slope = 1;
    const value = (reach, along) => {
      const steep = (out * along) / Math.max(room - gap, 1), flat = steep * reach;
      const close = Math.max(1 - Math.abs(reach - flat) / corner, 0);
      let level = Math.max(reach, flat) + (close ** 3 * corner) / 6;
      slope = (reach > flat ? 1 : steep) - ((close * close) / 2) * Math.abs(1 - steep);
      if (joined > 0) {
        const other = Math.sqrt(Math.max(reach * reach - 2 * reach * apart * along + apart * apart, 0.0001));
        const least = Math.min(reach, other), own = Math.exp((least - reach) / blend), their = Math.exp((least - other) / blend);
        level += (least - blend * Math.log(own + their) - level) * joined;
        slope += ((own + (their * (reach - apart * along)) / other) / (own + their) - slope) * joined;
      }
      if (open <= 0) return level;
      // Around the disc it is as high as at the edge: the lines run around it, close to each other.
      const squeeze = 0.36, fall = open * 1.27, nearest = Math.max((apart / 2) * along, 0), there = Math.min(reach, nearest);
      const away = Math.max(Math.sqrt(there * there - 2 * there * nearest + (apart * apart) / 4), 0.001);
      const disc = out - (away - open) / squeeze, rise = reach < nearest ? (nearest - reach) / (away * squeeze) : 0;
      const [high, low, up, down] = level > disc ? [level, disc, slope, rise] : [disc, level, rise, slope];
      const touch = Math.max(1 - (high - low) / fall, 0);
      slope = up - ((touch * touch) / 2) * (up - down);
      return high + (touch ** 3 * fall) / 6;
    };
    let isCut = false;
    const distance = (sin, cos, angle, wanted, warm) => {
      const level = softly(wanted, sin, cos, angle);
      isCut = false;
      if (!near) return level;
      const along = sin * ax - cos * ay, seam = along > 0.0001 ? Math.max(room - gap + lap, 0) / along : Infinity;
      if (seam < Infinity && value(seam, along) <= level) { isCut = true; return seam; }
      let low = 0, high = Math.min(seam, level * 3 + blend + corner), guess = Math.min(Math.max(warm, low), high);
      for (let i = 0; i < 24; i++) {
        const miss = value(guess, along) - level;
        if (Math.abs(miss) < 0.01) break;
        if (miss > 0) high = guess; else low = guess;
        const step = slope > 0.02 ? guess - miss / slope : -1;
        guess = step > low && step < high ? step : (low + high) / 2;
      }
      return guess;
    };

    // Beside the seam, and more so beside the disc, a line runs nearly along the ray: finer steps.
    const finer = !near || joined >= 1 ? 1 : open > 0 ? 4 : 3, angles = [];
    for (let i = 0; i < steps; i++) {
      const middle = (TURN * (i + 0.5)) / steps, parts = Math.sin(middle) * ax - Math.cos(middle) * ay > 0.4 ? finer : 1;
      for (let part = 0; part < parts; part++) angles.push((TURN * (i + part / parts)) / steps);
    }
    if (ends.length) {
      for (const end of ends) for (let i = -12; i <= 12; i++) angles.push((((end * TURN + 0.02 * i) % TURN) + TURN) % TURN);
      angles.sort((a, b) => a - b);
    }

    // One edge of a line, angle by angle.
    const edge = (ring, away) => {
      const middle = inner + pitch * (ring + 0.5);
      let warm = middle, last = null;
      const find = (angle, sin, cos, from) => {
        const thick = Math.min(Math.max(share(ring, angle < 0 ? angle + TURN : angle), 0), THICKEST);
        return distance(sin, cos, angle, middle + (away * thick * pitch) / 2, from);
      };
      return (angle) => {
        const sin = Math.sin(angle), cos = Math.cos(angle), found = find(angle, sin, cos, warm), cut = isCut;
        let corner = null;
        // Where it has run into the seam or out of it: a point of its own, or a notch would be left.
        if (last && last.cut !== cut) {
          let from = last.angle, to = angle, reach = warm, sine = sin, cosine = cos;
          for (let i = 0; i < 9; i++) {
            const half = (from + to) / 2;
            reach = find(half, Math.sin(half), Math.cos(half), reach);
            if (isCut === last.cut) from = half; else { to = half; sine = Math.sin(half); cosine = Math.cos(half); }
          }
          corner = [ox + reach * sine, oy - reach * cosine];
        }
        warm = found;
        last = { angle, cut };
        return { x: ox + found * sin, y: oy - found * cos, cut, corner };
      };
    };

    const all = [];
    for (let ring = 0; ring < 4; ring++) {
      const inside = edge(ring, -1), outside = edge(ring, 1), pieces = [];
      const before = angles[angles.length - 1] - TURN;
      inside(before); outside(before);
      let open = null, end = null;
      const close = (piece, a, b) => { if (b) piece.outside.push(b); piece.inside.push(a); piece.ends = true; };
      angles.forEach((angle, index) => {
        const a = inside(angle), b = outside(angle);
        if (a.cut) {
          if (a.corner) { if (open) close(open, a.corner, b.corner); else if (index === 0) end = [a.corner, b.corner]; }
          open = null;
          return;
        }
        if (!open) {
          open = { starts: !!a.corner, ends: false, inside: a.corner ? [a.corner] : [], outside: [] };
          pieces.push(open);
        }
        open.inside.push([a.x, a.y]);
        if (b.corner) open.outside.push(b.corner);
        open.outside.push([b.x, b.y]);
      });
      if (open && end) close(open, end[0], end[1]);
      if (pieces.length === 1 && !pieces[0].starts && !pieces[0].ends) { all.push([pieces[0].outside, pieces[0].inside]); continue; }
      const tail = pieces[pieces.length - 1];
      if (pieces.length > 1 && !tail.ends && !pieces[0].starts) {
        pieces[0].inside = tail.inside.concat(pieces[0].inside);
        pieces[0].outside = tail.outside.concat(pieces[0].outside);
        pieces.pop();
      }
      all.push(pieces.map((piece) => piece.outside.concat(piece.inside.reverse())));
    }
    return all;
  }

  globalThis.FourLines = { TURN, AHEAD, DISC, FORMS, alone, outer, placed, poured, bands };
})();
