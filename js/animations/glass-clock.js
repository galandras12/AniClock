/* „Üvegóra”: matt üveg mögött egy öltönyös, kalapos alak törli le a számot, és egy vonallal újat rajzol. */
(function () {
  'use strict';

  const { COLON, lerp, clamp, ease, header, minuteKeeper } = AniClock.digits;

  /* ---------- egyvonalas számjegyek (1 széles, 1,8 magas rácson) ---------- */

  // Minden számjegy egyetlen folytonos vonal: SVG-szerű M / L / C parancsok
  const PATHS = [
    'M.5 0C.15 0 0 .4 0 .9C0 1.4 .15 1.8 .5 1.8C.85 1.8 1 1.4 1 .9C1 .4 .85 0 .5 0',
    'M.18 .42C.35 .32 .52 .18 .66 0L.66 1.8',
    'M.06 .45C.08 .15 .28 0 .52 0C.8 0 .96 .2 .96 .48C.96 .75 .75 .98 .5 1.22L.03 1.8L1 1.8',
    'M.08 .2C.2 .06 .36 0 .52 0C.78 0 .94 .17 .94 .42C.94 .68 .74 .85 .42 .87C.76 .87 1 1.05 1 1.33C1 1.62 .78 1.8 .5 1.8C.3 1.8 .14 1.72 .04 1.58',
    'M.74 1.8L.74 0L0 1.25L1 1.25',
    'M.9 0L.16 0L.09 .84C.22 .74 .38 .7 .52 .7C.82 .7 1 .94 1 1.23C1 1.58 .77 1.8 .47 1.8C.28 1.8 .13 1.73 .03 1.6',
    'M.8 .04C.35 .25 .02 .7 .02 1.25C.02 1.6 .22 1.8 .51 1.8C.8 1.8 .99 1.58 .99 1.29C.99 1 .8 .8 .54 .8C.3 .8 .1 .95 .04 1.15',
    'M.02 0L.98 0C.68 .55 .45 1.1 .36 1.8',
    'M.5 .86C.24 .8 .09 .65 .09 .43C.09 .18 .26 0 .5 0C.74 0 .91 .18 .91 .43C.91 .65 .76 .8 .5 .86C.2 .93 0 1.08 0 1.34C0 1.62 .21 1.8 .5 1.8C.79 1.8 1 1.62 1 1.34C1 1.08 .8 .93 .5 .86',
    'M.96 .65C.9 .85 .7 1 .46 1C.2 1 .01 .8 .01 .51C.01 .22 .2 0 .49 0C.78 0 .98 .2 .98 .55C.98 1.1 .65 1.55 .2 1.76'
  ];

  // Útvonal → pontsor ívhosszal, hogy részlegesen is meg lehessen rajzolni
  function sample(d) {
    const points = [];
    let last;
    for (const [, cmd, args] of d.matchAll(/([MLC])([^MLC]*)/g)) {
      const n = args.trim().split(/\s+/).map(Number);
      if (cmd === 'C') {
        const [x0, y0] = last, [x1, y1, x2, y2, x3, y3] = n;
        for (let i = 1; i <= 24; i++) {
          const t = i / 24, u = 1 - t;
          points.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
            u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
        }
        last = [x3, y3];
      } else {
        points.push(n);
        last = n;
      }
    }
    const lengths = [0];
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    return { points, lengths, total: lengths[lengths.length - 1] };
  }

  const GLYPHS = PATHS.map(sample);

  // Az ívhossz p arányánál lévő pont és az addig vezető szakasz
  function along(glyph, p) {
    const goal = clamp(p) * glyph.total, { points, lengths } = glyph;
    let i = 1;
    while (i < points.length - 1 && lengths[i] < goal) i++;
    const q = clamp((goal - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1));
    const tip = [lerp(points[i - 1][0], points[i][0], q), lerp(points[i - 1][1], points[i][1], q)];
    return { tip, path: points.slice(0, i).concat([tip]) };
  }

  const DIGIT_X = [0, 1.4, 3.4, 4.8];
  const TOTAL_W = 5.8;
  // A törlés útja egy számjegy fölött
  const WIPE = sample('M-.1 .1L1.1 .2L-.1 .5L1.1 .72L-.1 1L1.1 1.22L-.1 1.5L1.1 1.7L0 1.85');

  /* ---------- elmosás (minden böngészőben egyformán működik) ---------- */

  let scratchA = new Float32Array(0), scratchB = new Float32Array(0);

  function blurPass(src, dst, lines, length, step, stride, r) {
    const div = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const start = l * stride;
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let i = 0; i <= r && i < length; i++) sum += src[start + i * step + c];
        for (let i = 0; i < length; i++) {
          dst[start + i * step + c] = sum * div;
          if (i + r + 1 < length) sum += src[start + (i + r + 1) * step + c];
          if (i - r >= 0) sum -= src[start + (i - r) * step + c];
        }
      }
    }
  }

  function blur(g, w, h, radius) {
    const r = Math.round(radius);
    if (r < 1) return;
    const image = g.getImageData(0, 0, w, h), d = image.data, n = d.length;
    if (scratchA.length < n) { scratchA = new Float32Array(n); scratchB = new Float32Array(n); }
    for (let i = 0; i < n; i += 4) { // előszorzott alfa, hogy ne legyen sötét perem
      const a = d[i + 3] / 255;
      scratchA[i] = d[i] * a; scratchA[i + 1] = d[i + 1] * a; scratchA[i + 2] = d[i + 2] * a; scratchA[i + 3] = d[i + 3];
    }
    for (let pass = 0; pass < 2; pass++) {
      blurPass(scratchA, scratchB, h, w, 4, w * 4, r);
      blurPass(scratchB, scratchA, w, h, w * 4, 4, r);
    }
    for (let i = 0; i < n; i += 4) {
      const a = scratchA[i + 3], k = a > 0.5 ? 255 / a : 0;
      d[i] = scratchA[i] * k; d[i + 1] = scratchA[i + 1] * k; d[i + 2] = scratchA[i + 2] * k; d[i + 3] = a;
    }
    g.putImageData(image, 0, 0);
  }

  /* ---------- az alak (1000 egység magas, a talpa a (0,0) pontban) ---------- */

  const SUIT = '#151a22', SUIT_LIGHT = '#252d39', HAT = '#0e1116', SKIN = '#4a3a38', SHIRT = '#aab6c2';

  function shape(g, color, d) {
    g.fillStyle = color;
    g.beginPath();
    for (const [, cmd, args] of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
      const n = args.trim().split(/\s+/).map(Number);
      if (cmd === 'M') g.moveTo(...n);
      else if (cmd === 'L') g.lineTo(...n);
      else if (cmd === 'C') g.bezierCurveTo(...n);
      else if (cmd === 'Q') g.quadraticCurveTo(...n);
      else g.closePath();
    }
    g.fill();
  }

  // Elkeskenyedő, lekerekített végtag
  function taper(g, x1, y1, r1, x2, y2, r2, color) {
    const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x1 + c * r1, y1 + s * r1);
    g.lineTo(x2 + c * r2, y2 + s * r2);
    g.arc(x2, y2, r2, a, a - Math.PI, true);
    g.lineTo(x1 - c * r1, y1 - s * r1);
    g.arc(x1, y1, r1, a - Math.PI, a - Math.PI * 2, true);
    g.fill();
  }

  function legs(g, man) {
    for (const s of [-1, 1]) {
      const stride = Math.sin(man.phase) * s * man.turn * man.walk;
      const hipX = s * lerp(38, 8, man.turn), hipY = -475 + man.crouch * 0.75;
      const footX = s * lerp(52, 6, man.turn) + stride * 130;
      const lift = Math.max(0, s * Math.cos(man.phase)) * 34 * man.walk;
      const kneeX = (hipX + footX) / 2 + man.turn * 14 + s * man.crouch * 0.18 + Math.max(0, stride) * 18;
      const kneeY = -250 + man.crouch * 0.3 - lift * 0.6;
      taper(g, hipX, hipY, 48, kneeX, kneeY, 33, SUIT);
      taper(g, kneeX, kneeY, 33, footX, -38 - lift, 24, SUIT);
      const toe = lerp(s * 30, 52, man.turn);
      taper(g, footX - toe * 0.2, -20 - lift, 19, footX + toe, -13 - lift, 12, HAT);
    }
  }

  function torso(g, man) {
    const w = lerp(1, 0.62, man.turn);
    g.save();
    g.scale(w, 1);
    shape(g, SUIT, 'M-34 -822C-60 -808 -112 -800 -134 -772C-152 -748 -138 -690 -112 -640' +
      'C-96 -600 -86 -570 -90 -535C-94 -500 -108 -465 -112 -420Q-60 -400 0 -418Q60 -400 112 -420' +
      'C108 -465 94 -500 90 -535C86 -570 96 -600 112 -640C138 -690 152 -748 134 -772C112 -800 60 -808 34 -822Z');
    g.restore();
    const front = 1 - man.turn;
    if (front > 0.05) {
      g.globalAlpha = front;
      shape(g, SHIRT, 'M-34 -818L34 -818L4 -668Z');
      shape(g, '#2b1d25', 'M-9 -806L9 -806L5 -788L14 -700L0 -674L-14 -700L-5 -788Z');
      shape(g, SUIT_LIGHT, 'M-34 -822L-72 -752L-50 -742L-62 -722L-2 -628L-6 -660Z');
      shape(g, SUIT_LIGHT, 'M34 -822L72 -752L50 -742L62 -722L2 -628L6 -660Z');
      g.fillStyle = SHIRT;
      g.fillRect(52, -700, 36, 9); // díszzsebkendő
      g.globalAlpha = 1;
    }
  }

  function head(g, man) {
    g.save();
    g.translate(man.turn * 12, 0);
    taper(g, 0, -858, 30, 0, -812, 34, SKIN);
    // fej és áll; oldalnézetben orr is látszik
    shape(g, SKIN, `M-48 -912C-54 -866 -34 -832 0 -828C34 -832 ${52 + man.turn * 4} -860 50 -880` +
      `L${50 + man.turn * 26} -884L48 -912Z`);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(s * 50 * (1 - man.turn * (s > 0 ? 1 : 0.3)), -884, 9, 18, 0, 0, Math.PI * 2);
      g.fill();
    }
    // puhakalap: korona behorpasztott tetővel, szalag, ívelt karima
    g.translate(man.turn * 8, 0);
    shape(g, HAT, 'M-66 -920C-70 -962 -62 -1000 -42 -1012C-28 -1020 -14 -1008 0 -1004' +
      'C14 -1008 28 -1020 42 -1012C62 -1000 70 -962 66 -920Z');
    shape(g, '#343a46', 'M-67 -944Q0 -930 67 -944L66 -922Q0 -908 -66 -922Z');
    const brim = 112 + man.turn * 6;
    shape(g, HAT, `M${-brim} -928C-80 -938 80 -938 ${brim} ${-928 + man.turn * 10}` +
      `C${brim - 6} -910 60 -906 0 -908C-60 -906 ${-brim + 6} -910 ${-brim} -928Z`);
    g.restore();
  }

  // A kéz a csuklótól az ujjhegy (tx, ty) felé
  function hand(g, wx, wy, tx, ty, mode) {
    g.save();
    g.translate(wx, wy);
    g.rotate(Math.atan2(ty - wy, tx - wx));
    const reach = Math.hypot(tx - wx, ty - wy);
    taper(g, -16, 0, 17, 0, 0, 17, SHIRT); // mandzsetta
    if (mode === 'finger') { // kinyújtott mutatóujj, behajlított ujjak
      taper(g, 8, 0, 20, 36, -2, 22, SKIN);
      taper(g, 36, -12, 10, reach - 7, 0, 7, SKIN);
      taper(g, 36, 4, 10, 54, 8, 8, SKIN);
      taper(g, 33, 17, 9, 47, 20, 7, SKIN);
      taper(g, 14, -16, 10, 42, -27, 7, SKIN);
    } else if (mode === 'cloth') { // tenyér a törlőkendővel
      shape(g, '#c9ced4', `M${reach - 46} -42C${reach - 6} -58 ${reach + 36} -40 ${reach + 30} -6` +
        `C${reach + 42} 26 ${reach + 6} 54 ${reach - 22} 42C${reach - 52} 46 ${reach - 62} -10 ${reach - 46} -42Z`);
      taper(g, 8, 0, 21, reach - 14, 0, 25, SKIN);
      for (const y of [-19, -6, 7, 20]) taper(g, reach - 20, y * 0.9, 7, reach + 12, y * 1.25, 6, SKIN);
      taper(g, 14, 18, 10, reach - 16, 37, 7, SKIN);
    } else { // lazán lógó kéz
      taper(g, 8, 0, 18, 42, 0, 17, SKIN);
      taper(g, 40, -4, 11, 62, 4, 7, SKIN);
      taper(g, 14, -15, 9, 36, -22, 6, SKIN);
    }
    g.restore();
  }

  // Könyök két karszakaszhoz; a könyök lefelé hajlik, túl messzi célnál a kar kicsit nyúlik
  function elbow(sx, sy, wx, wy) {
    const arm = 178, dx = wx - sx, dy = wy - sy, d = Math.hypot(dx, dy) || 1;
    const bend = Math.sqrt(Math.max(0, arm * arm - d * d / 4));
    const side = dx >= 0 ? 1 : -1;
    return [sx + dx / 2 - side * dy / d * bend, sy + dy / 2 + side * dx / d * bend];
  }

  // Az üvegtől távolabbi rész (body) és az üveghez közeli alkar (near) külön rétegre kerül
  function figure(body, near, man) {
    const bob = -Math.abs(Math.sin(man.phase)) * 14 * man.walk;
    legs(body, man);
    body.save();
    body.translate(0, man.crouch + bob);
    // szabad kar
    const w = lerp(1, 0.25, man.turn);
    const swing = Math.sin(man.phase) * man.walk * man.turn;
    const ex = -150 * w - swing * 50, ey = -610;
    const hx = -152 * w - swing * 120, hy = -455;
    if (man.turn > 0.5) { // oldalnézetben a törzs mögött van
      taper(body, -20, -770, 40, ex, ey, 29, SUIT);
      taper(body, ex, ey, 29, hx, hy, 19, SUIT);
      hand(body, hx, hy, hx + 4, hy + 60, 'hang');
    }
    torso(body, man);
    head(body, man);
    if (man.turn <= 0.5) {
      taper(body, -116 * w, -764, 38, ex, ey, 29, SUIT);
      taper(body, ex, ey, 29, hx, hy, 19, SUIT);
      hand(body, hx, hy, hx + 4, hy + 60, 'hang');
    }
    // dolgozó kar: lógó helyzet és az eszköz között a „reach” vált
    const sx = lerp(116, 14, man.turn), sy = -764;
    const restX = lerp(152, 10, man.turn) + swing * 120;
    const wx = lerp(restX, man.tipX - 34, man.reach);
    const wy = lerp(-455, man.tipY - man.crouch - bob + 66, man.reach);
    const tx = lerp(restX - 4, man.tipX, man.reach);
    const ty = lerp(-395, man.tipY - man.crouch - bob, man.reach);
    const [jx, jy] = elbow(sx, sy, wx, wy);
    const layer = man.reach > 0.3 ? near : body;
    taper(body, sx, sy, 40, jx, jy, 30, SUIT);
    if (layer === near) {
      near.save();
      near.translate(0, man.crouch + bob);
    }
    taper(layer, jx, jy, 30, wx, wy, 19, SUIT);
    hand(layer, wx, wy, tx, ty, man.reach > 0.5 ? man.tool : 'hang');
    if (layer === near) near.restore();
    body.restore();
  }

  /* ---------- az óra ---------- */

  function create() {
    let W = 0, H = 0, U = 1, left = 0, top = 0, P = 1, feet = 0, dpr = 1, k = 1;
    let box, background, grain, wipeLayer;
    const buffers = [0, 1].map(() => document.createElement('canvas'));
    const keeper = minuteKeeper(createScene);
    let cache = null;      // az utoljára kiszámolt, elmosott alak
    let painted = null;    // álló óránál: melyik állapot van a vásznon

    function canvas(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    }

    function resize(width, height, ctx) {
      W = width; H = height;
      dpr = ctx.getTransform().a;
      U = Math.max(10, Math.min(W * 0.88 / TOTAL_W, H * 0.46 / 1.8));
      left = (W - TOTAL_W * U) / 2;
      top = H * 0.5 - 0.9 * U;
      P = Math.min(H * 0.88, U * 4.6);      // az alak magassága
      feet = H * 0.5 + 0.56 * P;
      k = 220 / P;                          // az elmosandó rétegek felbontása
      box = { W, H, L: U, top };
      cache = painted = null;
      for (const c of buffers) { c.width = Math.ceil(P * 1.3 * k); c.height = Math.ceil(P * 1.25 * k); }
      wipeLayer = canvas(1.8 * U * dpr, 2.6 * U * dpr);
      paintGlass();
    }

    function paintGlass() {
      background = canvas(W * dpr, H * dpr);
      const g = background.getContext('2d');
      g.scale(dpr, dpr);
      const lamp = g.createRadialGradient(W * 0.56, H * 0.4, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      lamp.addColorStop(0, '#b7c4c6');
      lamp.addColorStop(0.45, '#7d9097');
      lamp.addColorStop(1, '#2c3a44');
      g.fillStyle = lamp;
      g.fillRect(0, 0, W, H);
      // a túloldali szoba elmosódott foltjai
      for (const [x, y, rx, ry, color] of [[0.12, 0.55, 0.1, 0.5, 'rgba(30,42,52,.35)'],
        [0.88, 0.35, 0.14, 0.3, 'rgba(255,232,190,.28)'], [0.7, 0.95, 0.3, 0.2, 'rgba(25,35,45,.35)']]) {
        g.save();
        g.translate(x * W, y * H);
        g.scale(rx * W, ry * H);
        const spot = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        spot.addColorStop(0, color);
        spot.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
        g.fillStyle = spot;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      }
      // matt szemcse: egyszer legenerált csempe, a háttérbe sütve
      grain = canvas(192, 192);
      const n = grain.getContext('2d'), image = n.createImageData(192, 192);
      for (let i = 0; i < image.data.length; i += 4) {
        const v = Math.random() < 0.5 ? 0 : 255;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
        image.data[i + 3] = Math.random() * 24;
      }
      n.putImageData(image, 0, 0);
      g.fillStyle = g.createPattern(grain, 'repeat');
      g.fillRect(0, 0, W, H);
    }

    /* ---------- számjegyek ---------- */

    const toScreen = (digit, [x, y]) => [left + (DIGIT_X[digit] + x) * U, top + y * U];

    function stroke(g, digit, points) {
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      points.forEach((p, i) => {
        const [x, y] = toScreen(digit, p);
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      for (const [width, color] of [[0.24, 'rgba(235,248,255,.10)'], [0.16, 'rgba(235,248,255,.18)'], [0.095, '#f7fcff']]) {
        g.lineWidth = width * U;
        g.strokeStyle = color;
        g.stroke();
      }
    }

    function wipedDigit(ctx, digit, value, p) {
      const g = wipeLayer.getContext('2d');
      const ox = left + (DIGIT_X[digit] - 0.4) * U, oy = top - 0.4 * U;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, wipeLayer.width, wipeLayer.height);
      g.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
      stroke(g, digit, GLYPHS[+value].points);
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = '#000';
      g.lineWidth = 0.56 * U;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      along(WIPE, p).path.forEach((q, i) => {
        const [x, y] = toScreen(digit, q);
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.stroke();
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(wipeLayer, ox, oy, wipeLayer.width / dpr, wipeLayer.height / dpr);
    }

    // A kendő nyoma: egy időre tisztább csík marad az üvegen
    function smear(ctx, digit, p, alpha) {
      ctx.strokeStyle = `rgba(215,232,238,${0.075 * alpha})`;
      ctx.lineWidth = 0.42 * U;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      along(WIPE, p).path.forEach((q, i) => {
        const [x, y] = toScreen(digit, q);
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      });
      ctx.stroke();
    }

    /* ---------- forgatókönyv ---------- */

    // Póz: eszközhegy (x, y), testközép bx, reach: nyújtja-e a karját, turn: 1 = oldalnézet,
    // depth: távolság az üvegtől (minél nagyobb, annál homályosabb)
    function createScene(from, to) {
      const steps = [];
      const add = (dur, run) => steps.push({ dur, run });
      const changed = [0, 1, 2, 3].filter(i => from[i] !== to[i]);
      const offset = () => 0.19 * P;
      const at = (digit, point) => () => toScreen(digit, point);
      const working = (tip, tool, extra) => Object.assign(
        { x: tip[0], y: tip[1], bx: tip[0] - offset(), reach: 1, turn: 0, depth: 0, walk: 0, tool }, extra);
      const move = (dur, a, b, tool) => add(dur, p => {
        const q = ease(p), s = a(), e = b();
        return working([lerp(s[0], e[0], q), lerp(s[1], e[1], q)], tool);
      });

      const first = at(changed[0], WIPE.points[0]);
      const stand = () => first()[0] - offset();
      add(3.4, p => {
        const arrive = ease(clamp((p - 0.75) / 0.25));
        return {
          x: first()[0], y: first()[1], bx: lerp(-0.45 * P, stand(), p), reach: 0, tool: 'cloth',
          turn: 1 - arrive, depth: 1 - ease(p), walk: 1 - arrive
        };
      });
      add(0.7, p => Object.assign(working(first(), 'cloth'), { reach: ease(p) }));

      let end = null;
      changed.forEach((d, n) => {
        const start = at(d, WIPE.points[0]);
        if (n) move(0.9, end, start, 'cloth');
        add(2.4, p => working(toScreen(d, along(WIPE, p).tip), 'cloth', { wiping: { digit: d, p } }));
        const glyph = GLYPHS[+to[d]];
        const wiped = at(d, WIPE.points[WIPE.points.length - 1]);
        move(0.8, wiped, at(d, glyph.points[0]), 'finger');
        add(0.5 + glyph.total * 0.34, p => {
          const q = ease(p);
          return working(toScreen(d, along(glyph, q).tip), 'finger', { drawing: { digit: d, p: q } });
        });
        end = at(d, glyph.points[glyph.points.length - 1]);
      });

      add(0.7, p => Object.assign(working(end(), 'finger'), { reach: 1 - ease(p) }));
      add(3.6, p => {
        const leave = ease(clamp(p / 0.25));
        return {
          x: end()[0], y: end()[1], bx: lerp(end()[0] - offset(), W + 0.45 * P, p), reach: 0, tool: 'finger',
          turn: leave, depth: ease(p), walk: leave
        };
      });
      return { steps, to, duration: steps.reduce((sum, s) => sum + s.dur, 0) };
    }

    /* ---------- az alak az üveg mögött ---------- */

    function silhouette(ctx, pose, time) {
      // az elmosás a legdrágább lépés: legfeljebb ~30-szor számoljuk újra másodpercenként
      if (!cache || Math.abs(time - cache.time) >= 0.03) cache = renderSilhouette(pose, time);
      const { originX, originY, depth } = cache, [bc] = buffers;
      ctx.globalAlpha = 0.93 - depth * 0.3;
      ctx.drawImage(bc, originX, originY, bc.width / k, bc.height / k);
      ctx.globalAlpha = 1;
    }

    function renderSilhouette(pose, time) {
      const unit = P / 1000;
      const originX = pose.bx - 0.65 * P, originY = feet - 1.15 * P;
      const [body, near] = buffers.map(c => {
        const g = c.getContext('2d', { willReadFrequently: true });
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, c.width, c.height);
        g.setTransform(k * unit, 0, 0, k * unit, (pose.bx - originX) * k, (feet - originY) * k);
        return g;
      });
      const tipY = (pose.y - feet) / unit;
      // lejjebb rajzoláskor behajlítja a térdét
      const crouch = Math.max(0, Math.min(230, (tipY + 650) * 0.65)) * pose.reach;
      figure(body, near, {
        tipX: (pose.x - pose.bx) / unit, tipY, crouch, reach: pose.reach, turn: pose.turn,
        walk: pose.walk, phase: time * 6.2, tool: pose.tool
      });
      const [bc, nc] = buffers;
      blur(body, bc.width, bc.height, 2.4 + pose.depth * 5);
      blur(near, nc.width, nc.height, 1.1);
      body.setTransform(1, 0, 0, 1, 0, 0);
      body.drawImage(nc, 0, 0); // egy rétegbe, hogy csak egyszer kelljen felnagyítani
      return { time, originX, originY, depth: pose.depth };
    }

    // Ahol az ujj vagy a kendő az üveghez ér, ott élesebb, sötét folt látszik
    function contact(ctx, pose) {
      const r = (pose.tool === 'cloth' ? 0.2 : 0.075) * U;
      const spot = ctx.createRadialGradient(pose.x, pose.y, 0, pose.x, pose.y, r);
      spot.addColorStop(0, 'rgba(25,30,38,.6)');
      spot.addColorStop(1, 'rgba(25,30,38,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(pose.x - r, pose.y - r, r * 2, r * 2);
    }

    /* ---------- képkocka ---------- */

    function frame(ctx, now) {
      const { shown, scene, time } = keeper.tick(now);
      // ha nincs mozgás, elég másodpercenként egyszer rajzolni
      const still = scene ? null : shown + Math.floor(now.getTime() / 1000);
      if (still && still === painted) return;
      painted = still;
      if (!scene) cache = null;
      ctx.drawImage(background, 0, 0, W, H);

      const wiped = {}, drawn = {};
      let pose = null;
      if (scene) {
        let elapsed = 0;
        for (const step of scene.steps) {
          const state = step.run(clamp((time - elapsed) / step.dur));
          if (state.wiping) wiped[state.wiping.digit] = { p: state.wiping.p, age: time - elapsed - step.dur };
          if (state.drawing) drawn[state.drawing.digit] = state.drawing.p;
          elapsed += step.dur;
          if (time < elapsed) { pose = state; break; }
        }
      }

      if (pose) silhouette(ctx, pose, time);
      header(ctx, box, now, '#fff', 'rgba(255,255,255,.75)');

      for (let i = 0; i < 4; i++) {
        if (!wiped[i]) {
          stroke(ctx, i, GLYPHS[+shown[i]].points);
          continue;
        }
        smear(ctx, i, wiped[i].p, clamp(1 - wiped[i].age / 5));
        if (wiped[i].p < 1) wipedDigit(ctx, i, shown[i], wiped[i].p);
        if (drawn[i] > 0) stroke(ctx, i, along(GLYPHS[+scene.to[i]], drawn[i]).path);
      }

      ctx.fillStyle = now.getSeconds() % 2 ? 'rgba(247,252,255,.4)' : '#f7fcff';
      for (const y of COLON.y) {
        ctx.beginPath();
        ctx.arc(left + 2.9 * U, top + (y - 0.22) * U, 0.075 * U, 0, Math.PI * 2);
        ctx.fill();
      }

      if (pose && pose.reach > 0.95) contact(ctx, pose);
    }

    return { resize, frame, demo: keeper.demo, busy: keeper.busy };
  }

  AniClock.register({ id: 'glass-clock', name: 'Üvegóra', create });
})();
