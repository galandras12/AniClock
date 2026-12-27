# AniClock – Animation Clocks

Animációs digitális órák a böngészőben. **Verzió: 3.1**

Élő oldal (a GitHub Pages bekapcsolása után): https://galandras12.github.io/AniClock/

## Animációk

- **Létrás szerelők** – percváltáskor kis emberek sétálnak be balról létrával, leszedik a fölösleges
  számjegydarabokat, átrakják vagy behozzák a hiányzókat, a maradékot pedig jobbra kiviszik.
- **Filcóra** (2.0) – rajzlapos számlap: percváltáskor egy nagy kéz ronggyal letörli a változó
  számjegyeket, kimegy a képből, majd filctollal visszatérve újrarajzolja őket.
- **Üvegóra** (3.0) – matt üveg mögött egy öltönyös, kalapos férfi elmosódott alakja sétál be, letörli a
  változó számot, és egyetlen vonallal rajzolja fel a következőt.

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
