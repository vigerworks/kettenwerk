// Tests der Hof-Logik aus index.html (Bereich CORE-START bis CORE-END). Start: node feldgeschichten/test.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const core = src.split('// CORE-START')[1].split('// CORE-END')[0];
const api = new Function(core + `; return { STAGE_TICKS, RIPE_STAGE, makeFarm, tileAt, clickGround, clearGround, growTick, placeBuilding, removeBuilding, countGround, countRipe, countBuildings, stageOf };`)();
const { STAGE_TICKS, RIPE_STAGE, makeFarm, tileAt, clickGround, clearGround, growTick, placeBuilding, removeBuilding, countGround, countRipe, countBuildings, stageOf } = api;

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FAIL ') + msg); if (!c) fails++; };

const f = makeFarm(10, 10);
ok(f.tiles.length === 100 && countGround(f, 'gras') === 100, 'Start: 100 Gras-Felder');
ok(tileAt(f, 9, 9) === 99 && tileAt(f, 10, 0) === -1, 'Index-Berechnung und Rand');

// Boden-Zyklus: pflügen, säen
ok(clickGround(f, 5) === 'pflügen' && f.tiles[5].g === 'acker', 'Gras wird gepflügt');
ok(clickGround(f, 5) === 'säen' && f.tiles[5].g === 'saat', 'Acker wird gesät');
ok(clickGround(f, 5) === null && f.tiles[5].g === 'saat', 'Unreife Saat bleibt beim Klick unverändert');

// Wachstum
for (let k = 0; k < STAGE_TICKS - 1; k++) growTick(f);
ok(stageOf(f.tiles[5]) === 0, 'Vor einer Stufe: Keimling');
growTick(f);
ok(stageOf(f.tiles[5]) === 1, `Nach ${STAGE_TICKS} Takten: Jungpflanze`);
for (let k = 0; k < STAGE_TICKS * 2; k++) growTick(f);
ok(stageOf(f.tiles[5]) === RIPE_STAGE, 'Nach insgesamt 3 Stufen: reif');
for (let k = 0; k < 100; k++) growTick(f);
ok(stageOf(f.tiles[5]) === RIPE_STAGE, 'Reife bleibt bei weiterem Wachstum stehen');
ok(countRipe(f) === 1, 'Ein reifes Feld wird gezählt');

// Ernten
ok(clickGround(f, 5) === 'ernten' && f.tiles[5].g === 'acker' && f.harvests === 1, 'Reife Saat wird geerntet, Feld wird Acker');
ok(countRipe(f) === 0, 'Nach der Ernte kein reifes Feld mehr');

// Wachstum nur auf Saat
const g = makeFarm(3, 3);
clickGround(g, 0); // Acker
for (let k = 0; k < STAGE_TICKS * 5; k++) growTick(g);
ok(stageOf(g.tiles[0]) === 0 && g.tiles[0].g === 'acker', 'Acker wächst nicht');

// Gebäude
ok(placeBuilding(f, 10, 'scheune') && f.tiles[10].b === 'scheune', 'Scheune auf Gras');
ok(!placeBuilding(f, 10, 'silo'), 'Zweites Gebäude auf demselben Feld wird abgelehnt');
ok(clickGround(f, 10) === null && f.tiles[10].g === 'gras', 'Gebäude-Feld lässt sich nicht pflügen');
ok(!placeBuilding(f, 6, 'turm'), 'Unbekannter Gebäudetyp wird abgelehnt');
clickGround(f, 11); // Acker
ok(!placeBuilding(f, 11, 'huehner'), 'Gebäude auf Acker wird abgelehnt');
ok(removeBuilding(f, 10) && countBuildings(f, 'scheune') === 0, 'Abriss entfernt die Scheune');

// Zurücksetzen auf Gras
ok(clearGround(f, 11) && f.tiles[11].g === 'gras', 'Acker wird auf Gras zurückgesetzt');
ok(!clearGround(f, 10), 'Gras lässt sich nicht weiter zurücksetzen');
ok(clickGround(f, -1) === null && clearGround(f, 100) === false, 'Ungültige Indizes werden abgelehnt');

console.log(fails === 0 ? '\nAlle Tests bestanden.' : `\n${fails} Test(s) fehlgeschlagen.`);
process.exit(fails ? 1 : 0);
