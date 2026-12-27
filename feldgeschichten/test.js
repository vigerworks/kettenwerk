// Tests der Hof-Logik aus index.html (Bereich CORE-START bis CORE-END). Start: node feldgeschichten/test.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const core = src.split('// CORE-START')[1].split('// CORE-END')[0];
const api = new Function(core + '; return { makeFarm, tileAt, cycleGround, placeBuilding, removeBuilding, countGround, countBuildings };')();
const { makeFarm, tileAt, cycleGround, placeBuilding, removeBuilding, countGround, countBuildings } = api;

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FAIL ') + msg); if (!c) fails++; };

const f = makeFarm(10, 10);
ok(f.tiles.length === 100 && countGround(f, 'gras') === 100, 'Start: 100 Gras-Felder, keine Gebäude');
ok(tileAt(f, 0, 0) === 0 && tileAt(f, 9, 9) === 99, 'Index-Berechnung in den Ecken');
ok(tileAt(f, -1, 0) === -1 && tileAt(f, 10, 0) === -1, 'Außerhalb des Hofs liefert -1');

// Boden-Zyklus
cycleGround(f, 5);
ok(f.tiles[5].g === 'acker', 'Klick 1: Gras wird Acker');
cycleGround(f, 5);
ok(f.tiles[5].g === 'saat', 'Klick 2: Acker wird Saat');
cycleGround(f, 5);
ok(f.tiles[5].g === 'gras', 'Klick 3: Saat wird wieder Gras');
ok(cycleGround(f, -1) === false && cycleGround(f, 100) === false, 'Ungültiger Index wird abgelehnt');

// Gebäude auf Gras
ok(placeBuilding(f, 10, 'scheune') && f.tiles[10].b === 'scheune', 'Scheune auf freies Gras gesetzt');
ok(placeBuilding(f, 11, 'huehner') && placeBuilding(f, 12, 'silo'), 'Hühnerstall und Silo gesetzt');
ok(countBuildings(f, 'scheune') === 1 && countBuildings(f, 'huehner') === 1 && countBuildings(f, 'silo') === 1, 'Gebäude-Zählung stimmt');
ok(!placeBuilding(f, 10, 'silo'), 'Zweites Gebäude auf demselben Feld wird abgelehnt');
ok(!placeBuilding(f, 20, 'turm'), 'Unbekannter Gebäudetyp wird abgelehnt');

// Gebäude und Boden
cycleGround(f, 10);
ok(f.tiles[10].g === 'gras' && f.tiles[10].b === 'scheune', 'Boden unter einem Gebäude lässt sich nicht umschalten');
ok(!placeBuilding(f, 30, 'silo') || f.tiles[30].g === 'gras', 'Gebäude nur auf Gras');
cycleGround(f, 40);            // Acker
ok(!placeBuilding(f, 40, 'huehner'), 'Gebäude auf Acker wird abgelehnt');

// Abriss
ok(removeBuilding(f, 10) && f.tiles[10].b === null, 'Abriss entfernt das Gebäude');
ok(!removeBuilding(f, 10), 'Abriss auf leerem Feld liefert false');
ok(countBuildings(f, 'scheune') === 0, 'Nach Abriss keine Scheune mehr gezählt');

console.log(fails === 0 ? '\nAlle Tests bestanden.' : `\n${fails} Test(s) fehlgeschlagen.`);
process.exit(fails ? 1 : 0);
