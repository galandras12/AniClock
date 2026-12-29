/* Közös rész a hétszegmenses órákhoz: geometria, elrendezés, percváltás-logika. */
(function () {
  'use strict';

  const DIGITS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  // Szegmens középpontja L egységben a számjegy bal felső sarkától: [x, y, függőleges]
  const SEG = {
    a: [0.62, 0.12, 0], b: [1.12, 0.62, 1], c: [1.12, 1.62, 1], d: [0.62, 2.12, 0],
    e: [0.12, 1.62, 1], f: [0.12, 0.62, 1], g: [0.62, 1.12, 0]
  };
  DIGITS[' '] = ''; // 12 órás módban az üres vezető hely
  const DIGIT_X = [0, 1.54, 4.08, 5.62];
  const TOTAL_W = 6.86;
  const COLON = { x: 3.43, y: [0.7, 1.54] };

  const lerp = (a, b, p) => a + (b - a) * p;
  const clamp = p => Math.max(0, Math.min(1, p));
  const ease = p => p * p * (3 - 2 * p);
  const pad = n => String(n).padStart(2, '0');
  const hourText = d => AniClock.time.settings.h24 ? pad(d.getHours()) : String(d.getHours() % 12 || 12).padStart(2, ' ');
  const timeString = d => hourText(d) + pad(d.getMinutes());

  // A számlap mérete és helye az adott képernyőn
  function layout(W, H) {
    const L = Math.max(10, Math.min(W * 0.93 / TOTAL_W, H * 0.55 / 2.24));
    const left = (W - TOTAL_W * L) / 2;
    const top = H * 0.48 - 1.12 * L;
    const floorY = Math.min(H - 6, top + 2.24 * L + 0.75 * L);
    return { W, H, L, left, top, floorY };
  }

  // Kis óra és dátum a nagy számlap felett
  function header(ctx, box, now, color, dim) {
    const { W, L, top } = box;
    if (top < 45) return; // nagyon alacsony kijelzőn nincs rá hely
    const size = Math.max(13, Math.min(L * 0.34, top * 0.28));
    const y = top * 0.52;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `700 ${size}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
    const half = AniClock.time.settings.h24 ? '' : now.getHours() < 12 ? 'de. ' : 'du. ';
    ctx.fillText(`${half}${hourText(now).trim()}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`, W / 2, y);
    ctx.fillStyle = dim;
    ctx.font = `${size * 0.55}px system-ui, sans-serif`;
    const zone = AniClock.time.settings.zone;
    const date = now.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
    ctx.fillText(zone ? `${date} · ${zone.replace(/_/g, ' ')}` : date, W / 2, y + size * 0.9);
  }

  /**
   * Követi a nagy számlapon lévő időt, és percváltáskor jelenetet indít.
   * createScene(from, to) → { duration (s), ... }
   */
  function minuteKeeper(createScene) {
    let shown = null, scene = null;
    const previous = now => timeString(new Date(now.getTime() - 60000));

    function start(from, to, ms) {
      shown = from;
      scene = createScene(from, to);
      scene.to = to;
      scene.start = ms;
    }

    return {
      // A pillanatnyi állás: { shown, scene, time }
      tick(now) {
        const ms = performance.now(); // az animáció ideje független az óraátállítástól
        const actual = timeString(now);
        if (shown === null) shown = actual;
        if (scene && (ms - scene.start) / 1000 >= scene.duration) {
          shown = scene.to;
          scene = null;
        }
        if (!scene && actual !== shown) {
          // Ha a lap sokáig a háttérben volt, nem animálunk régi időről
          if (shown === previous(now)) start(shown, actual, ms);
          else shown = actual;
        }
        return { shown, scene, time: scene ? (ms - scene.start) / 1000 : 0 };
      },
      // Bemutató: az előző percről rendezi át a jelenlegire, így a végén pontos marad
      demo(now) {
        if (!scene) start(previous(now), timeString(now), performance.now());
      },
      busy: () => scene !== null
    };
  }

  // Vastag számjegyek 1 × 1,8-as rácson
  const STROKES = {
    0: 'M0.5 0C1.15 0 1.15 1.8 0.5 1.8C-0.15 1.8 -0.15 0 0.5 0Z',
    1: 'M0.14 0.38L0.64 0L0.64 1.8',
    2: 'M0.06 0.45C0.06 -0.15 0.96 -0.15 0.96 0.46C0.96 0.85 0.5 1.15 0.04 1.8L1 1.8',
    3: 'M0.07 0.22C0.35 -0.15 0.95 -0.02 0.93 0.45C0.93 0.75 0.7 0.87 0.36 0.87C0.75 0.87 1 1.02 1 1.32C1 1.85 0.3 1.98 0.03 1.58',
    4: 'M0.76 1.8L0.76 0L0 1.24L1.04 1.24',
    5: 'M0.9 0L0.16 0L0.09 0.83C0.4 0.58 1 0.68 1 1.24C1 1.86 0.32 1.96 0.04 1.6',
    6: 'M0.83 0.02C0.3 0.3 0.03 0.8 0.03 1.25C0.03 1.98 0.97 1.98 0.97 1.28C0.97 0.66 0.2 0.65 0.05 1.1',
    7: 'M0.02 0L1 0L0.36 1.8',
    8: 'M0.5 0.86C-0.07 0.86 -0.05 0 0.5 0C1.05 0 1.07 0.86 0.5 0.86C-0.14 0.86 -0.14 1.8 0.5 1.8C1.14 1.8 1.14 0.86 0.5 0.86Z',
    9: 'M0.95 0.7C0.8 1.15 0.03 1.14 0.03 0.52C0.03 -0.18 0.97 -0.18 0.97 0.55C0.97 1 0.7 1.5 0.17 1.78'
  };
  AniClock.digits = { STROKES, DIGITS, SEG, DIGIT_X, TOTAL_W, COLON, lerp, clamp, ease, pad, hourText, layout, header, minuteKeeper };
})();
