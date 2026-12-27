// Tests der Hof-Logik aus index.html (Bereich CORE-START bis CORE-END). Start: node feldgeschichten/test.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const core = src.split('// CORE-START')[1].split('// CORE-END')[0];
const { makeFarm, tileAt, cycleTile, countTiles } =
  new Function(core + '; return { makeFarm, tileAt, cycleTile, countTiles };')();

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FAIL ') + msg); if (!c) fails++; };

const f = makeFarm(10, 10);
ok(f.tiles.length === 100 && countTiles(f, 'gras') === 100, 'Start: 100 Gras-Felder');
ok(tileAt(f, 0, 0) === 0 && tileAt(f, 9, 9) === 99, 'Index-Berechnung in den Ecken');
ok(tileAt(f, -1, 0) === -1 && tileAt(f, 10, 0) === -1, 'Außerhalb des Hofs liefert -1');

cycleTile(f, 5);
ok(f.tiles[5] === 'acker', 'Klick 1: Gras wird Acker');
cycleTile(f, 5);
ok(f.tiles[5] === 'saat', 'Klick 2: Acker wird Saat');
cycleTile(f, 5);
ok(f.tiles[5] === 'gras', 'Klick 3: Saat wird wieder Gras');
ok(cycleTile(f, -1) === false && cycleTile(f, 100) === false, 'Ungültiger Index wird abgelehnt');

cycleTile(f, 0); cycleTile(f, 1); cycleTile(f, 1);
ok(countTiles(f, 'acker') === 1 && countTiles(f, 'saat') === 1, 'Zählung nach Mehrfachklick stimmt');

console.log(fails === 0 ? '\nAlle Tests bestanden.' : `\n${fails} Test(s) fehlgeschlagen.`);
process.exit(fails ? 1 : 0);
