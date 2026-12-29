# AniClock – Animation Clocks

Animációs digitális órák a böngészőben. **Verzió: 7.0**

Élő oldal (a GitHub Pages bekapcsolása után): https://galandras12.github.io/AniClock/

## Animációk

- **Létrás szerelők** – percváltáskor kis emberek sétálnak be balról létrával, leszedik a fölösleges
  számjegydarabokat, átrakják vagy behozzák a hiányzókat, a maradékot pedig jobbra kiviszik.
- **Filcóra** (2.0) – rajzlapos számlap: percváltáskor egy nagy kéz ronggyal letörli a változó
  számjegyeket, kimegy a képből, majd filctollal visszatérve újrarajzolja őket.
- **Üvegóra** (3.0) – matt üveg mögött egy öltönyös, kalapos férfi elmosódott alakja sétál be, letörli a
  változó számot, és egyetlen vonallal rajzolja fel a következőt. **Analóg** számlappal (⚙ → Számlap) a
  mutatókat törli le és rajzolja újra.

- **Időjárás óra** (4.0) – egy régies, négyzetes faablakon (zsalugáterekkel) kinézve az aktuális időjárás látszik (ég, nap/hold,
  felhők, eső, hó, köd, zivatar, szél). A vastag fapárkányba forgólapos kijelző van beépítve: felül a
  dátum, alul az idő másodpercekkel, balra a hőmérséklet, jobbra az időjárás rajzolt ikonja (álló kijelzőn a
  hőmérséklet és az ikon az idő alatt). A **▶ Bemutató** végiglépteti az időjárástípusokat.

  Első használatkor a böngésző helyhozzáférést kér (csak `https` oldalon működik); ha nem adod meg, a ⚙ panelen
  beírható a város. A koordinátákat két tizedesre (kb. 1 km) kerekítve küldi el: az időjárást az
  [Open-Meteo](https://open-meteo.com/) adja (nem kereskedelmi használatra ingyenes, CC BY 4.0), a helynevet a
  [BigDataCloud](https://www.bigdatacloud.com/).

- **Mezőgazdasági óra** (5.0) – felülnézet: fent a szélben ringó gabonamező az órát, lent a szántóföld a
  percet mutatja. A tábla learatott, elborult szalma; csak a számokat kiadó gabona áll. Órafordulókor egy véletlen színű kombájn vonul végig a táblán, percváltáskor traktor húz
  ekét a szántáson; mögöttük az új szám marad.
  A két mező közti földúton időnként, véletlenszerű irányból szénabálás traktor vagy terepjáró halad át.

- **Mentős óra** (6.0) – falusi út fotója, az úton vastag, térhatású számok. Percváltáskor kéken villogó
  mentőautó száguld át véletlenszerű irányban, a számok megpördülnek, és a megváltozottak már az új
  értékkel jönnek ki a forgásból. A képek az `assets/` mappában vannak.

- **Rendőr óra** (7.0) – nyomozós játék: koromfekete képernyőn fekete számok, amelyek csak ott sejlenek
  fel halvány szürke fényben, ahol az egér jár, vagy ahol megérintik (több ujjal is). A menü itt csak a
  képernyő felső szélénél jön elő; a **▶ Bemutató** egy magától pásztázó zseblámpa.

## Beállítások (⚙)

| Beállítás | Lehetőségek |
|---|---|
| Időforrás | a készülék órája (alapértelmezés) vagy internetes időszerver |
| Időzóna | helyi, vagy bármely IANA időzóna (pl. `Asia/Tokyo`) |
| Formátum | 24 órás vagy 12 órás (de./du.) |
| Számlap | digitális vagy analóg (Üvegóra) |

Az „internetes időszerver” opció a `timeapi.io`, tartalékként a `utctime.app` szolgáltatástól kéri le az időt,
tízpercenként. Ezek nem hivatalos nemzeti időintézetek, és a lekérdezéskor látják a látogató IP-címét.
Ha nem érhetők el, a készülék órája látszik.

## Kezelés

| Művelet | Menü | Billentyű |
|---|---|---|
| Bemutató (nem kell kivárni a percváltást) | ▶ Bemutató | `B` |
| Teljes képernyő (iPhone Safari nem támogatja) | ⛶ | `F` |

A menü 5 másodperc tétlenség után elrejtőzik; egérmozgásra, érintésre vagy gombnyomásra visszajön.

## GitHub Pages bekapcsolása

*Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.*
Build lépés nincs, a fájlok úgy futnak, ahogy vannak.

## Új animáció hozzáadása

1. Új fájl a `js/animations/` mappában, amely meghívja az `AniClock.register({ id, name, create })` függvényt
   (az interfész a `js/core.js` elején van leírva;
   a hétszegmenses közös rész: `js/digits.js`).
2. Egy `<script>` sor az `index.html`-ben. A menüben automatikusan megjelenik.
