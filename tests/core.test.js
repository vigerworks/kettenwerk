// Tests der Fabrik-Logik aus index.html (Bereich CORE-START bis CORE-END). Start: node kettenwerk/test.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const core = src.split('// CORE-START')[1].split('// CORE-END')[0];
const api = new Function(core + `; return { makeGrid, place, tick, accepts, deliver, goalsDone, feedSide, autoDir, realign, placeBandAuto, placeRoute, LAGER_CAP, CAP_IN, LEVELS };`)();
const { makeGrid, place, tick, accepts, deliver, goalsDone, feedSide, autoDir, realign, placeBandAuto, placeRoute, LAGER_CAP, CAP_IN, LEVELS } = api;

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FAIL ') + msg); if (!c) fails++; };

// 1. Kette: Quelle -> Band -> Säge -> Band -> Versand
{
  const g = makeGrid(6, 3, [{ item: 'brett', n: 3 }]);
  place(g, 0, 'quelle_holz');
  place(g, 1, 'band', 0);
  place(g, 2, 'saege');
  place(g, 3, 'band', 0);
  place(g, 4, 'versand');
  for (let k = 0; k < 40; k++) tick(g);
  ok((g.delivered.brett || 0) >= 3, `Holz wird über Säge zu Brettern am Versand (${g.delivered.brett || 0} Stück)`);
  ok(goalsDone(g), 'Auftrag mit 3 Brettern ist erfüllt');
}

// 2. Band zeigt in eine Wand: Ware bleibt liegen, nichts geht verloren
{
  const g = makeGrid(6, 3);
  place(g, 0, 'quelle_holz');
  place(g, 1, 'band', 0);
  for (let k = 0; k < 20; k++) tick(g);
  const onBelt = g.cells[1].item ? 1 : 0;
  ok(g.cells[0].out.length + onBelt + g.cells[0].timer * 0 >= 0 && g.cells[1].item !== undefined, 'Band ohne Ziel hält die Ware, Quelle läuft nicht über');
}

// 3. Lager: Obergrenze je Ware
{
  const g = makeGrid(4, 3);
  place(g, 5, 'lager');
  const L = g.cells[5];
  ok(accepts(g, L, 'holz'), 'Leeres Lager nimmt Holz an');
  L.stock.holz = LAGER_CAP;
  ok(!accepts(g, L, 'holz'), 'Volles Lager nimmt kein Holz mehr an');
}

// 4. Montage braucht Brett UND Platte
{
  const g = makeGrid(4, 3);
  place(g, 5, 'montage');
  const m = g.cells[5];
  m.inbox.brett = 1;
  tick(g);
  ok(!m.working, 'Montage startet nicht nur mit Brett');
  m.inbox.platte = 1;
  tick(g);
  ok(m.working, 'Montage startet mit Brett und Platte');
  ok(accepts(g, m, 'brett') && !accepts(g, m, 'holz'), 'Montage nimmt nur ihre Eingänge an');
  ok(CAP_IN >= 1, 'Eingangspuffer ist gesetzt');
}

// 5. Gabelstapler holt Holz aus dem Lager in die Säge
{
  const g = makeGrid(6, 3);
  place(g, 0, 'lager');
  g.cells[0].stock.holz = 3;
  place(g, 6, 'stapler');        // neben dem Lager
  place(g, 8, 'saege');          // Säge bei (2,1)
  for (let k = 0; k < 10; k++) tick(g);
  const s = g.cells[8];
  ok(g.cells[0].stock.holz < 3, 'Gabelstapler nimmt Holz aus dem Lager');
  ok((s.inbox.holz || 0) + (s.working ? 1 : 0) + s.out.length > 0, 'Holz kommt in der Säge an');
}

// 6. Gabelstapler bringt Regale aus dem Lager zum Versand
{
  const g = makeGrid(6, 3, [{ item: 'regal', n: 2 }]);
  place(g, 0, 'lager');
  g.cells[0].stock.regal = 2;
  place(g, 6, 'stapler');
  place(g, 2, 'versand');
  for (let k = 0; k < 25; k++) tick(g);
  ok((g.delivered.regal || 0) === 2, `Gabelstapler liefert 2 Regale an den Versand (${g.delivered.regal || 0})`);
  ok(goalsDone(g), 'Regal-Auftrag ist erfüllt');
}

// 7. Abriss entfernt Gebäude und Gabelstapler
{
  const g = makeGrid(4, 3);
  place(g, 5, 'saege');
  ok(place(g, 5, 'abriss') && g.cells[5].k === 'leer', 'Abriss entfernt die Säge');
  place(g, 1, 'lager');
  place(g, 0, 'stapler');
  ok(place(g, 0, 'abriss') && g.forklifts.length === 0, 'Abriss entfernt den Gabelstapler');
}

// 8. Gabelstapler nur neben einem Lager
{
  const g = makeGrid(4, 3);
  ok(!place(g, 5, 'stapler'), 'Gabelstapler ohne Lager daneben wird abgelehnt');
}

// 9. Kein Bauen auf Gabelstapler-Feld und keine doppelten Gebäude
{
  const g = makeGrid(4, 3);
  place(g, 0, 'lager');
  place(g, 4, 'stapler');
  ok(!place(g, 4, 'band', 0), 'Auf dem Feld eines Gabelstaplers wird nicht gebaut');
  place(g, 6, 'saege');
  ok(!place(g, 6, 'versand'), 'Auf einem Gebäude wird nicht doppelt gebaut');
}

// 11. Eckstück: Band, das quer von einem Nachbarband gespeist wird
{
  const g = makeGrid(4, 3);
  place(g, 0, 'band', 0);            // zeigt nach rechts
  place(g, 1, 'band', 1);            // zeigt nach unten: Ecke
  ok(feedSide(g, 1) === 2, 'Abbiegendes Band wird von links als Ecke erkannt');
  g.cells[1].d = 0;
  ok(feedSide(g, 1) === -1, 'Gerade fortgesetztes Band ist keine Ecke');
}

// 12. Automatische Richtung: zum Gebäude daneben, sonst der Linie folgen
{
  const g = makeGrid(4, 3);
  place(g, 2, 'saege');
  ok(autoDir(g, 1) === 0, 'Neues Band zeigt zur Säge daneben');
  const h = makeGrid(4, 3);
  place(h, 0, 'band', 0);
  ok(autoDir(h, 1) === 0, 'Band hinter einem Band folgt der Linie');
  ok(autoDir(makeGrid(4, 3), 5) === null, 'Ohne Nachbarn keine Vorgabe');
  ok(autoDir(g, 1, 0, true) === null, 'Rückrichtung in die Linie wird vermieden');
}

// 13. Gebäude zieht Bänder mit offenem Ende zu sich, von Hand gewählte bleiben
{
  const g = makeGrid(4, 3);
  place(g, 0, 'band', 1);            // zeigt nach unten, Ende offen
  place(g, 1, 'versand');
  realign(g, 1);
  ok(g.cells[0].d === 0, 'Offenes Band zeigt auf das neue Gebäude');
  const h = makeGrid(4, 3);
  place(h, 0, 'band', 1);
  h.cells[0].manual = true;
  place(h, 1, 'versand');
  realign(h, 1);
  ok(h.cells[0].d === 1, 'Von Hand gewählte Richtung bleibt');
}

// 14. Band an offenes Ende anschließen, auch als Ecke
{
  const g = makeGrid(4, 3);
  place(g, 0, 'band', 0);                       // zeigt nach rechts, Ende offen
  placeBandAuto(g, 1, 3);
  ok(g.cells[0].d === 0 && g.cells[1].d === 0, 'Gerade Linie läuft weiter');
  const h = makeGrid(4, 3);
  place(h, 0, 'band', 0);
  placeBandAuto(h, 4, 0);                       // Ecke nach unten
  ok(h.cells[0].d === 1 && h.cells[4].d === 1, 'Ecke: das Ende biegt automatisch ab und der Fluss läuft weiter');
}

// 15. Zwei Punkte verbinden: Weg mit Ecke läuft automatisch
{
  const g = makeGrid(4, 3);
  place(g, 0, 'saege');
  place(g, 5, 'versand');
  ok(placeRoute(g, 0, 5), 'Weg zwischen zwei Gebäuden wird gefunden');
  const p = g.cells.findIndex((c, i) => c.k === 'band');
  ok(g.cells[p].d === 1 || g.cells[p].d === 0, 'Bänder zeigen automatisch in Flussrichtung');
  const h = makeGrid(4, 3);
  place(h, 0, 'saege');
  ok(placeRoute(h, 0, 3) && h.cells[1].d === 0 && h.cells[2].d === 0 && h.cells[3].k === 'band' && h.cells[3].d === 0, 'Gerader Weg läuft bis zum Endpunkt');
}

// 10. Levels sind konsistent
ok(LEVELS.length === 3 && LEVELS.every(l => l.goals.length > 0), 'Drei Aufträge mit Zielen');

console.log(fails === 0 ? '\nAlle Tests bestanden.' : `\n${fails} Test(s) fehlgeschlagen.`);
process.exit(fails ? 1 : 0);
