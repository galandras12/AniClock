/* Időforrás (készülék vagy internetes időszerver), időzóna és 12/24 órás formátum. */
(function () {
  'use strict';

  const STORE = 'aniclock.time';
  // Sorban próbáljuk: az első válaszoló szerver ideje számít (UTC, ezredmásodperces)
  const SERVERS = [
    ['timeapi.io', 'https://timeapi.io/api/Time/current/zone?timeZone=UTC', j => Date.parse(j.dateTime.slice(0, 23) + 'Z')],
    ['utctime.app', 'https://utctime.app/api/now', j => j.unix_ms]
  ];
  const FALLBACK_ZONES = ['Europe/Budapest', 'Europe/London', 'Europe/Berlin', 'Europe/Athens', 'Europe/Moscow',
    'Africa/Cairo', 'Africa/Johannesburg', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Tokyo',
    'Australia/Sydney', 'Pacific/Auckland', 'America/Sao_Paulo', 'America/New_York', 'America/Chicago',
    'America/Denver', 'America/Los_Angeles', 'Pacific/Honolulu'];

  const settings = { source: 'device', zone: '', h24: true };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE)) || {}); } catch (e) { /* privát mód */ }

  let offset = 0;          // szerveridő mínusz készülékidő (ms)
  let status = '';
  let formatter = null;
  let timer, listener = () => {};

  function makeFormatter() {
    formatter = null;
    if (!settings.zone) return;
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: settings.zone, hourCycle: 'h23',
        year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
      });
    } catch (e) { settings.zone = ''; }
  }

  // Olyan Date, amelynek a helyi mezői (getHours stb.) a választott időzóna idejét adják
  function now() {
    const t = Date.now() + (settings.source === 'server' ? offset : 0);
    if (!formatter) return new Date(t);
    const p = {};
    for (const part of formatter.formatToParts(t)) p[part.type] = +part.value;
    return new Date(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second, t % 1000);
  }

  function report(text) { status = text; listener(); }

  async function sync() {
    clearTimeout(timer);
    if (settings.source !== 'server') return report('A készülék órája szerint.');
    report('Időszerver lekérdezése…');
    for (const [name, url, read] of SERVERS) {
      const abort = new AbortController(), limit = setTimeout(() => abort.abort(), 5000);
      try {
        const sent = Date.now();
        const reply = await fetch(url, { cache: 'no-store', signal: abort.signal, referrerPolicy: 'no-referrer' });
        const server = read(await reply.json()), received = Date.now();
        if (!reply.ok || !Number.isFinite(server)) throw new Error('hibás válasz');
        if (settings.source !== 'server') return;
        offset = server - (sent + received) / 2; // a hálózati késés felével korrigálva
        timer = setTimeout(sync, 10 * 60000);
        return report(`Szinkronban (${name}), a készülék eltérése: ${(-offset / 1000).toFixed(1)} mp.`);
      } catch (e) { /* jön a következő szerver */ } finally { clearTimeout(limit); }
    }
    timer = setTimeout(sync, 60000);
    report('Az időszerver nem elérhető, a készülék órája látszik.');
  }

  function set(changes) {
    const source = settings.source;
    Object.assign(settings, changes);
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* privát mód */ }
    makeFormatter();
    if (settings.source !== source) sync();
  }

  function zones() {
    const list = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : FALLBACK_ZONES;
    return list.includes('UTC') ? list : ['UTC', ...list];
  }

  makeFormatter();
  AniClock.time = { settings, now, set, sync, zones, status: () => status, onStatus: fn => { listener = fn; } };
})();
