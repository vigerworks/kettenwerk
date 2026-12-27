// Tests der reinen Spiellogik aus index.html (Bereich CORE-START bis CORE-END).
// Start: node tests/core.test.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const core = src.split('// CORE-START')[1].split('// CORE-END')[0];
const { makeLevel, placeBelt, tick, isSolved, idx } =
  new Function(core + '; return { makeLevel, placeBelt, tick, isSolved, idx };')();

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FAIL ') + msg); if (!c) fails++; };

let s = makeLevel();
for (let k = 0; k < 50; k++) tick(s);
ok(s.delivered === 0, 'ohne Bänder keine Lieferung');

s = makeLevel();
const route = [[1,2,3],[1,1,3],[1,0,0],[2,0,0],[3,0,0],[4,0,0],[5,0,0],[6,0,0],[7,0,1],[7,1,1]];
for (const [x,y,d] of route) placeBelt(s, idx(s,x,y), d);
let t = 0;
while (!isSolved(s) && t < 300) { tick(s); t++; }
ok(isSolved(s) && s.delivered === 5, `obere Route liefert 5 Holz (nach ${t} Takten)`);

s = makeLevel();
ok(!placeBelt(s, idx(s,4,2), 0), 'Band auf Mauer wird abgelehnt');
ok(!placeBelt(s, idx(s,0,2), 0), 'Band auf Quelle wird abgelehnt');

s = makeLevel();
placeBelt(s, idx(s,1,2), 0);
placeBelt(s, idx(s,2,2), 0);
for (let k = 0; k < 40; k++) tick(s);
const onBelts = s.cells.filter(c => c.t === 'b' && c.item).length;
ok(onBelts === 2 && s.delivered === 0, 'Stau am Bandende: nichts geht verloren');

console.log(fails === 0 ? '\nAlle Tests bestanden.' : `\n${fails} Test(s) fehlgeschlagen.`);
process.exit(fails ? 1 : 0);
