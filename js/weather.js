/* Helymeghatározás (GPS vagy városnév) és aktuális időjárás. Források: Open-Meteo, BigDataCloud. */
(function () {
  'use strict';

  const STORE = 'aniclock.place';
  const REFRESH = 10 * 60000;
  let place = null;        // { lat, lon, name, gps }
  let data = null;         // az utolsó időjárás
  let fetched = 0, busy = false, located = false;
  let status = '', listener = () => {};

  try { place = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* privát mód */ }

  function report(text) { status = text; listener(); }

  function setPlace(value) {
    place = value;
    data = null;
    fetched = 0;
    try { localStorage.setItem(STORE, JSON.stringify(value)); } catch (e) { /* privát mód */ }
    update();
  }

  async function json(url) {
    const abort = new AbortController(), limit = setTimeout(() => abort.abort(), 8000);
    try {
      const reply = await fetch(url, { signal: abort.signal, referrerPolicy: 'no-referrer' });
      if (!reply.ok) throw new Error(reply.status);
      return await reply.json();
    } finally { clearTimeout(limit); }
  }

  async function update() {
    if (!place || busy) return;
    busy = true;
    const asked = place;
    try {
      const j = await json('https://api.open-meteo.com/v1/forecast' +
        `?latitude=${asked.lat}&longitude=${asked.lon}` +
        '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m' +
        '&daily=sunrise,sunset&timeformat=unixtime&timezone=auto&forecast_days=1');
      if (asked === place) {
        const c = j.current;
        data = {
          temperature: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m,
          code: c.weather_code, clouds: c.cloud_cover, wind: c.wind_speed_10m, day: c.is_day === 1,
          sunrise: j.daily.sunrise[0] * 1000, sunset: j.daily.sunset[0] * 1000
        };
        report(`${asked.name}: frissítve.`);
      }
    } catch (e) {
      if (asked === place) report('Az időjárás most nem kérhető le, később újrapróbálom.');
    } finally {
      busy = false;
      // hiba esetén 2 perc múlva, egyébként 10 percenként frissítünk
      fetched = asked !== place ? 0 : data ? Date.now() : Date.now() - REFRESH + 120000;
    }
  }

  // Pontos pozíció a böngésző engedélyével; a szolgáltatások csak kb. 1 km pontosságot kapnak
  function locate() {
    if (!navigator.geolocation) return report('Ez a böngésző nem ad helyadatot. Írd be a várost.');
    report('Helymeghatározás… engedélyezd a böngészőben.');
    navigator.geolocation.getCurrentPosition(async position => {
      const lat = +position.coords.latitude.toFixed(2), lon = +position.coords.longitude.toFixed(2);
      let name = 'Saját pozíció';
      try {
        const j = await json('https://api.bigdatacloud.net/data/reverse-geocode-client' +
          `?latitude=${lat}&longitude=${lon}&localityLanguage=hu`);
        name = j.city || j.locality || j.principalSubdivision || name;
      } catch (e) { /* név nélkül is működik */ }
      setPlace({ lat, lon, name, gps: true });
    }, () => report('Nincs helyhozzáférés. Írd be a várost a beállításokban.'),
    { timeout: 15000, maximumAge: 600000 });
  }

  async function search(query) {
    if (!query.trim()) return;
    report('Keresés…');
    try {
      const j = await json('https://geocoding-api.open-meteo.com/v1/search?count=1&language=hu&name=' +
        encodeURIComponent(query.trim()));
      const hit = j.results && j.results[0];
      if (!hit) return report('Nincs ilyen nevű hely.');
      setPlace({ lat: hit.latitude, lon: hit.longitude, name: hit.name, gps: false });
    } catch (e) { report('A keresés most nem sikerült.'); }
  }

  // Az időjárás óra hívja képkockánként: csak akkor kérdez, ha elavult az adat
  function tick() {
    if (!located) { // első használat, vagy mentett GPS-hely frissítése
      located = true;
      if (!place || place.gps) locate();
    }
    if (place && Date.now() - fetched > REFRESH) update();
  }

  AniClock.weather = {
    tick, locate, search,
    place: () => place, data: () => data, status: () => status,
    onStatus: fn => { listener = fn; }
  };
})();
