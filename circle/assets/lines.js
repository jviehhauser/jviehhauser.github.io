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

  // mx, my your middle; tx, ty theirs. `joined` 0 pressed flat against each other, 1 one form.
  const alone = (inner, pitch) => ({ mx: 0, my: 0, tx: AHEAD.x * 900, ty: AHEAD.y * 900, inner, pitch, joined: 0, corner: 30, blend: 62, gap: 5.5, push: 0, bulge: 0 });
  const duo = (reach, inner, pitch, more) => ({
    ...alone(inner, pitch), mx: -AHEAD.x * reach, my: -AHEAD.y * reach, tx: AHEAD.x * reach, ty: AHEAD.y * reach, ...more,
  });
  // The app's own forms (StageMetrics.swift), in its points, around the middle.
  const FORMS = {
    one: alone(36.5, 37),
    pressed: duo(103, 20, 33.5),
    tense: duo(88, 20, 33.5, { corner: 44 }),
    joined: duo(104, 23, 34.5, { joined: 1, gap: 0 }),
  };

  const outer = (form) => form.inner + 4 * form.pitch;

  // Where a form is on the page: moved to x, y and `scale` times as large.
  const LENGTHS = ['mx', 'my', 'tx', 'ty', 'inner', 'pitch', 'corner', 'blend', 'gap', 'push', 'bulge'];
  function placed(form, x, y, scale) {
    const there = { ...form };
    for (const key of LENGTHS) there[key] *= scale;
    there.mx += x; there.tx += x; there.my += y; there.ty += y;
    return there;
  }

  // One side's lines, one after the other from the innermost: each is a list of closed outlines.
  // `share(ring, angle, x, y)` is how thick a line is there, as a part of the pitch.
  function bands(form, theirs, share, { cuts = [], steps = 168, near = true } = {}) {
    if (theirs && !near) return [];
    const [ox, oy, px, py] = theirs ? [form.tx, form.ty, form.mx, form.my] : [form.mx, form.my, form.tx, form.ty];
    const apart = near ? Math.max(Math.hypot(px - ox, py - oy), 0.001) : 0;
    const ax = near ? (px - ox) / apart : 0, ay = near ? (py - oy) / apart : 0;
    const sign = theirs ? -1 : 1, lap = form.gap < 0.3 ? 0.35 : 0;
    const out = outer(form), wide = Math.max(out * 0.39, 1), { corner, blend, joined, push, bulge, gap, inner, pitch } = form;

    const room = (across, at) => {
      const aside = across * at;
      return apart / 2 + sign * (push + (bulge ? bulge * Math.exp((-aside * aside) / (2 * wide * wide)) : 0));
    };
    const seamAt = (along, across) => {
      if (along <= 0.0001) return Infinity;
      let found = Math.max(apart / 2 + sign * push - gap + lap, 0) / along;
      if (bulge) for (let i = 0; i < 6; i++) found = Math.max(room(across, found) - gap + lap, 0) / along;
      return found;
    };
    // The level `reach` away from the middle, and how fast it rises there.
    let slope = 1;
    const value = (reach, along, across) => {
      const steep = (out * along) / Math.max(room(across, reach) - gap, 1), flat = steep * reach;
      const close = Math.max(1 - Math.abs(reach - flat) / corner, 0);
      const pressed = Math.max(reach, flat) + (close ** 3 * corner) / 6;
      slope = (reach > flat ? 1 : steep) - ((close * close) / 2) * Math.abs(1 - steep);
      if (joined <= 0) return pressed;
      const other = Math.sqrt(Math.max(reach * reach - 2 * reach * apart * along + apart * apart, 0.0001));
      const least = Math.min(reach, other), own = Math.exp((least - reach) / blend), their = Math.exp((least - other) / blend);
      const soft = least - blend * Math.log(own + their);
      slope += ((own + (their * (reach - apart * along)) / other) / (own + their) - slope) * joined;
      return pressed + (soft - pressed) * joined;
    };
    let isCut = false;
    const distance = (sin, cos, level, warm) => {
      isCut = false;
      if (!near) return level;
      const along = sin * ax - cos * ay, across = sin * ay + cos * ax, seam = seamAt(along, across);
      if (seam < Infinity && value(seam, along, across) <= level) { isCut = true; return seam; }
      let low = 0, high = Math.min(seam, level * 3 + blend + corner), guess = Math.min(Math.max(warm, low), high);
      for (let i = 0; i < 24; i++) {
        const miss = value(guess, along, across) - level;
        if (Math.abs(miss) < 0.01) break;
        if (miss > 0) high = guess; else low = guess;
        const step = slope > 0.02 ? guess - miss / slope : -1;
        guess = step > low && step < high ? step : (low + high) / 2;
      }
      return guess;
    };

    const angles = [];
    for (let i = 0; i < steps; i++) angles.push((TURN * i) / steps);
    if (cuts.length) {
      for (const cut of cuts) {
        const at = ((cut % TURN) + TURN) % TURN;
        angles.push(Math.max(at - 0.0004, 0), Math.min(at + 0.0004, TURN - 0.0001));
      }
      angles.sort((a, b) => a - b);
    }

    // One edge of a line, angle by angle.
    const edge = (ring, away) => {
      const middle = inner + pitch * (ring + 0.5);
      let warm = middle, last = null;
      const levelAt = (angle, sin, cos, reach) =>
        middle + (away * Math.min(Math.max(share(ring, angle, ox + reach * sin, oy - reach * cos), 0), THICKEST) * pitch) / 2;
      // The level depends a little on where the edge lies, and the other way round.
      const find = (angle, sin, cos, from) => {
        const turned = angle < 0 ? angle + TURN : angle;
        let level = levelAt(turned, sin, cos, from), found = distance(sin, cos, level, from);
        for (let i = 0; i < 4; i++) {
          const there = levelAt(turned, sin, cos, found);
          if (Math.abs(there - level) <= 0.01) break;
          level = there;
          found = distance(sin, cos, level, found);
        }
        return found;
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

  globalThis.FourLines = { TURN, AHEAD, FORMS, outer, placed, bands };
})();
