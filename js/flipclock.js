/* Forgólap (split-flap): egy lapblokk a süllyesztett fülkéjében. */
(function () {
  'use strict';

  const FLIP = 550; // egy lapfordulás ideje (ms)

  function rounded(g, x, y, w, h, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }

  // A lap egyik fele (0: felső, 1: alsó) a tartalmával: szöveg vagy saját rajz (block.paint)
  function half(g, block, value, x, y, w, h, side) {
    const u = Math.min(w, h);
    g.save();
    g.beginPath();
    g.rect(x, y + side * h / 2, w, h / 2);
    g.clip();
    rounded(g, x, y, w, h, u * 0.07, side ? '#141416' : '#1d1d20');
    g.fillStyle = '#f4f5f6';
    if (block.paint) {
      block.paint(g, value, x + w / 2, y + h / 2, u);
    } else {
      const size = Math.min(h * 0.74, w * (w > h * 1.3 ? 0.4 : 0.72));
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.font = `500 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      g.fillText(value, x + w / 2, y + h / 2 + size * 0.36, w * 0.9);
    }
    if (side && block.label) {
      g.fillStyle = '#c9ccd1';
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.font = `700 ${Math.max(7, u * 0.09)}px Helvetica, Arial, sans-serif`;
      g.fillText(block.label, x + u * 0.07, y + h - u * 0.06, w - u * 0.14);
    }
    g.restore();
  }

  // A forgó lap: a tengely körül „összecsukódik”, majd a túloldalon kinyílik
  function flap(g, block, value, x, y, w, h, side, scale, dark) {
    g.save();
    g.translate(0, y + h / 2);
    g.scale(1, scale);
    g.translate(0, -(y + h / 2));
    half(g, block, value, x, y, w, h, side);
    g.fillStyle = `rgba(0,0,0,${dark})`;
    g.fillRect(x, y + side * h / 2, w, h / 2);
    g.restore();
  }

  /** Egy lapblokk: draw(ctx, { value, label, paint }, rect, ms) */
  function create() {
    const state = {};

    function draw(g, block, { x, y, w, h }, ms) {
      const u = Math.min(w, h);
      // a mögötte sorakozó lapok élei
      for (let i = 4; i >= 1; i--) {
        const inset = i * u * 0.008, color = i % 2 ? '#2b2c31' : '#0c0c0d';
        rounded(g, x + inset, y - i * u * 0.022, w - 2 * inset, u * 0.2, u * 0.05, color);
        rounded(g, x + inset, y + h - u * 0.2 + i * u * 0.022, w - 2 * inset, u * 0.2, u * 0.05, color);
      }
      if (state.value !== block.value) {
        state.previous = state.value === undefined ? block.value : state.value;
        state.value = block.value;
        state.since = state.previous === block.value ? -FLIP : ms;
      }
      const p = Math.min(1, (ms - state.since) / FLIP);
      half(g, block, state.value, x, y, w, h, 0);
      half(g, block, p < 1 ? state.previous : state.value, x, y, w, h, 1);
      if (p < 0.5) flap(g, block, state.previous, x, y, w, h, 0, Math.cos(p * Math.PI), p * 0.9);
      else if (p < 1) flap(g, block, state.value, x, y, w, h, 1, -Math.cos(p * Math.PI), (1 - p) * 0.9);
      // illesztés a két fél között és tengelyvégek
      g.fillStyle = '#000';
      g.fillRect(x, y + h / 2 - u * 0.006, w, u * 0.012);
      for (const px of [x - u * 0.035, x + w - u * 0.025]) {
        rounded(g, px, y + h / 2 - u * 0.11, u * 0.06, u * 0.22, u * 0.02, '#202125');
        g.fillStyle = '#62656c';
        for (let i = 0; i < 5; i++) g.fillRect(px, y + h / 2 + u * (i * 0.042 - 0.095), u * 0.06, u * 0.012);
      }
    }

    return { draw };
  }

  AniClock.flipCard = { create };
})();
