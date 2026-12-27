# AniClock – Animation Clocks

Animációs digitális órák a böngészőben. **Verzió: 2.0**

Élő oldal (a GitHub Pages bekapcsolása után): https://galandras12.github.io/AniClock/

## Animációk

- **Létrás szerelők** – percváltáskor kis emberek sétálnak be balról létrával, leszedik a fölösleges
  számjegydarabokat, átrakják vagy behozzák a hiányzókat, a maradékot pedig jobbra kiviszik.
- **Filcóra** (2.0) – fehértáblás számlap: percváltáskor valaki besétál, ronggyal letörli a változó
  számjegyeket, majd nagy filctollal újrarajzolja őket.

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
