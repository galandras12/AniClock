/* „Rendőr óra”: nyomozós óra. Fekete háttéren fekete számok; csak ott sejlenek fel halvány szürke
 * fényben, ahol az egér jár, vagy ahol (akár több ujjal) megérintik a képernyőt. */
(function () {
  'use strict';

  const { STROKES, pad, hourText, minuteKeeper } = AniClock.digits;

  const THICK = 0.34;     // vonalvastagság a számjegy szélességéhez mérten
  const SWEEP = 7;        // ennyi ideig pásztáz a bemutató zseblámpája (s)

  function create() {
    const stage = document.getElementById('stage');
    let W = 0, H = 0, radius = 100;
    let shapes = [];       // a számok helye: { x, y, unit }
    let dots = [];         // a kettőspont pontjai
    let painted = null;
    let search = null;     // a bemutató kezdete
    const spots = new Map(); // pointerId → { x, y, touch }
    // percváltáskor nincs látványos átrendezés: a számok a sötétben csendben cserélődnek
    const keeper = minuteKeeper(() => ({ duration: 0 }));

    function point(e) {
      // egérnél a mozgás is világít, ujjnál és tollnál csak az érintés
      if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !spots.has(e.pointerId)) return;
      const box = stage.getBoundingClientRect();
      spots.set(e.pointerId, { x: e.clientX - box.left, y: e.clientY - box.top, touch: e.pointerType !== 'mouse' });
    }
    const lift = e => { if (e.pointerType !== 'mouse' || e.type !== 'pointerup') spots.delete(e.pointerId); };
    const quiet = e => e.preventDefault(); // hosszú érintésre ne nyíljon helyi menü

    const listeners = [
      ['pointerdown', point], ['pointermove', point], ['pointerup', lift],
      ['pointercancel', lift], ['pointerleave', lift], ['contextmenu', quiet]
    ];
    for (const [type, fn] of listeners) stage.addEventListener(type, fn);
    stage.style.touchAction = 'none'; // a több ujjas érintés ne görgessen és ne nagyítson
    stage.style.cursor = 'none';
    stage.style.userSelect = stage.style.webkitUserSelect = 'none';

    function destroy() {
      for (const [type, fn] of listeners) stage.removeEventListener(type, fn);
      stage.style.touchAction = stage.style.cursor = stage.style.userSelect = stage.style.webkitUserSelect = '';
    }

    function resize(width, height) {
      W = width; H = height;
      radius = Math.max(60, Math.min(260, Math.min(W, H) * 0.14));
      shapes = [];
      dots = [];
      if (H > W) { // álló kijelző: óra fent, perc lent, így nagyobbak a számok
        const unit = Math.min(W * 0.9 / 2.79, H * 0.82 / 4.54);
        for (let i = 0; i < 4; i++) {
          shapes.push({ x: W / 2 + (i % 2 ? 0.22 : -1.22) * unit, y: H / 2 + (i < 2 ? -2.1 : 0.3) * unit, unit });
        }
      } else {
        const unit = Math.min(W * 0.94 / 6.29, H * 0.78 / 2.14);
        for (const col of [0, 1.45, 3.5, 4.95]) shapes.push({ x: W / 2 + (col - 2.975) * unit, y: H / 2 - 0.9 * unit, unit });
        dots = [-0.4, 0.4].map(dy => ({ x: W / 2, y: H / 2 + dy * unit, r: unit * THICK / 2 }));
      }
      painted = null;
    }

    function light(ctx, x, y, r) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, 'rgb(74,74,78)');
      glow.addColorStop(0.55, 'rgb(52,52,56)');
      glow.addColorStop(1, 'rgb(0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    function frame(ctx, now) {
      keeper.tick(now);
      const text = hourText(now) + pad(now.getMinutes());
      const lights = [...spots.values()].map(s => [s.x, s.y, radius * (s.touch ? 1.3 : 1)]); // az ujj takar, ezért nagyobb kör
      if (search !== null) {
        const t = (performance.now() - search) / 1000;
        if (t >= SWEEP) search = null;
        else {
          const p = t / SWEEP; // balról jobbra, közben fel-le
          lights.push([W * (0.04 + 0.92 * p), H / 2 + Math.sin(p * Math.PI * 7) * H * (H > W ? 0.3 : 0.22), radius * 1.15]);
        }
      }
      const key = text + W + 'x' + H + JSON.stringify(lights);
      if (key === painted) return;
      painted = key;

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      if (!lights.length) return; // teljes sötétség
      ctx.globalCompositeOperation = 'lighten'; // az egymást fedő fények nem adódnak össze
      for (const [x, y, r] of lights) light(ctx, x, y, r);
      ctx.globalCompositeOperation = 'source-over';

      ctx.strokeStyle = ctx.fillStyle = '#000';
      ctx.lineCap = ctx.lineJoin = 'round';
      shapes.forEach(({ x, y, unit }, i) => {
        if (text[i] === ' ') return;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(unit, unit);
        ctx.lineWidth = THICK;
        ctx.stroke(new Path2D(STROKES[text[i]]));
        ctx.restore();
      });
      for (const { x, y, r } of dots) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function demo() { if (search === null) search = performance.now(); }

    return { resize, frame, demo, busy: () => search !== null, destroy };
  }

  AniClock.register({ id: 'police-clock', name: 'Rendőr óra', quiet: true, create });
})();
