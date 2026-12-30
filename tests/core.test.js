// Prüft die Spiellogik aus index.html ohne Browser: node tests/core.test.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const core = html.split('// CORE-START')[1].split('// CORE-END')[0];
const C = new Function('//' + core + ';return {N,DIRS,TYPES,terrain,newState,build,canPlace,link,canLink,findPath,removeBuilding,removeRoute,step,status,save,load,routePoint,routeLen,routeDirs,occupancy,forestAt,price,goalAt,idx,byId,nextTree,TREE_WOOD,FLEET,buyVehicle,LOOP,roadAt,tryMove,served,outlets,wanted,GOALS,optimize,measure}')();
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FEHLT ') + m); if (!c) fails++; };
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) C.step(s, 0.05); };
const spots = (s, type) => { const r = []; for (let y = 0; y < C.N; y++) for (let x = 0; x < C.N; x++) if (!C.canPlace(s, type, x, y)) r.push([x, y]); return r; };
const best = (s, type) => spots(s, type).sort((a, b) => C.forestAt(s, type, ...b) - C.forestAt(s, type, ...a))[0];
const rich = () => { const s = C.newState(); s.money = 1e5; return s; };

{ // Wirtschaft: der vorgesehene Einstieg geht mit dem Startgeld auf
  const s = C.newState(), m = s.buildings[0];
  const f = C.build(s, 'forst', ...best(s, 'forst'));
  ok(f && C.link(s, f, m), 'Holzfäller und Band sind mit dem Startgeld bezahlbar (Rest ' + s.money + ')');
  let t = 0; while (s.sold.holz < 8 && t < 300) { run(s, 1); t++; }
  ok(t < 120, '8 Holz verkauft nach ' + t + ' s');
  while (s.money < C.price(s, 'saege') + 80 && t < 600) { run(s, 1); t++; }
  ok(t < 240, 'Sägewerk samt Bändern bezahlbar nach ' + t + ' s');
  const g = C.build(s, 'saege', 12, 15);
  ok(g && C.link(s, f, g) && C.link(s, g, m), 'Sägewerk lässt sich anschließen');
  t = 0; while (!s.unlocked.includes('werkstatt') && t < 600) { run(s, 1); t++; }
  ok(t < 300, 'Möbelwerkstatt frei nach weiteren ' + t + ' s');
}
{ // Bänder sind lückenlos, auch um Ecken, und der Fluss zeigt zum Ziel
  const s = rich(), m = s.buildings[0], f = C.build(s, 'forst', ...best(s, 'forst')), r = C.link(s, f, m);
  ok(C.routeDirs(r).every(d => d >= 0), 'Band ist lückenlos');
  ok(C.occupancy(s)[r.b].b === m.id && C.occupancy(s)[r.a].b === f.id, 'Band beginnt und endet an den Gebäuden');
  let jump = 0; for (let d = 0; d < C.routeLen(r); d += 0.05) { const a = C.routePoint(r, d), b = C.routePoint(r, d + 0.05); jump = Math.max(jump, Math.hypot(a[0] - b[0], a[1] - b[1])); }
  ok(jump < 0.08, 'Waren springen nirgends (größter Schritt ' + jump.toFixed(3) + ')');
  ok(!C.canLink(s, f, m), 'Doppelte Verbindung wird abgelehnt');
  ok(!C.canLink(s, m, f), 'Der Verkaufshof liefert nichts zurück');
}
{ // Kreuzung als Brücke
  const s = rich(); s.trees = [C.idx(6, 14), C.idx(6, 20), C.idx(13, 23)]; const m = s.buildings[0];
  const f1 = C.build(s, 'forst', 7, 16), g1 = C.build(s, 'saege', 18, 16), r1 = C.link(s, f1, g1);
  const f2 = C.build(s, 'forst', 13, 20), r2 = C.link(s, f2, m);
  ok(r1 && r2 && r2.over.includes(1), 'Zweites Band überquert das erste als Brücke');
  run(s, 40); ok(s.sold.holz > 0 && (g1.busy || g1.out > 0), 'Über und unter der Brücke kommt Ware an');
}
{ // Stau, Überfüllung, Erstattung
  const s = rich(); const start = s.money, f = C.build(s, 'forst', ...best(s, 'forst')), g = C.build(s, 'saege', 12, 15); C.link(s, f, g);
  run(s, 120); ok(g.out === 4 && C.status(s, g) === 'ohneband', 'Ohne Abfluss hört die Säge auf und meldet das fehlende Band');
  const r = s.routes[0]; let gap = 9; for (let i = 1; i < r.items.length; i++) gap = Math.min(gap, r.items[i - 1].d - r.items[i].d);
  ok(gap > 0.49, 'Gestaute Waren überlappen nicht');
  const before = s.goal; C.removeBuilding(s, f.id); C.removeBuilding(s, g.id);
  ok(s.money >= start && s.routes.length === 0, 'Abriss erstattet alles und entfernt die Bänder');
}
{ // Komplette Möbelkette und Speichern
  const s = rich(), m = s.buildings[0], w = C.build(s, 'werkstatt', 17, 17), g = C.build(s, 'saege', 12, 15), f = C.build(s, 'forst', ...best(s, 'forst'));
  C.link(s, f, g); C.link(s, g, w); C.link(s, w, m); run(s, 120);
  ok(s.sold.moebel > 5, 'Möbelkette liefert (' + s.sold.moebel + ' Möbel in 120 s)');
  const q = C.load(C.save(s)); run(s, 30); run(q, 30);
  ok(q && q.money === s.money && q.sold.moebel === s.sold.moebel, 'Geladener Spielstand läuft genauso weiter');
  ok(C.load('kaputt') === null && C.load('{"v":1}') === null, 'Unlesbarer Spielstand wird verworfen');
  s.goal = C.GOALS.length + 4; ok(C.goalAt(s).n > 0 && C.goalAt(s).reward > 0, 'Ziele gehen endlos weiter');
}
{ // Zusammenlaufende Bänder
  const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 13; y < 24; y += 2) s.trees.push(C.idx(6, y), C.idx(6, y + 1), C.idx(5, y), C.idx(7, y));
  const f = [13, 16, 19].map(y => C.build(s, 'forst', 8, y)), r = f.map(q => C.link(s, q, m));
  ok(!r[0].into && r[1].into && r[2].into, 'Weitere Bänder zum selben Ziel münden von selbst ein');
  ok(r.every(q => C.routeDirs(q).every(d => d >= 0)), 'Einmündungen sind lückenlos');
  const used0 = s.trees.length; let gap = 9, jump = 0, last = new Map();
  const world = () => { const w = []; for (const q of s.routes) for (const i of q.items) w.push([i, C.routePoint(q, i.d)]); return w; };
  for (let i = 0; i < 4000; i++) { C.step(s, .05); for (const q of s.routes) for (let k = 1; k < q.items.length; k++) gap = Math.min(gap, q.items[k - 1].d - q.items[k].d); for (const [it, p] of world()) { const o = last.get(it); if (o) jump = Math.max(jump, Math.hypot(o[0] - p[0], o[1] - p[1])); last.set(it, p); } }
  ok(gap > .49, 'Auf dem Hauptband überlappt nichts (kleinster Abstand ' + gap.toFixed(2) + ')'); ok(jump < .1, 'Kein Sprung beim Einfädeln (' + jump.toFixed(3) + ')');
  ok(s.trees.length < used0, 'Der Wald wird kleiner: ' + used0 + ' -> ' + s.trees.length);
  const q = C.load(C.save(s)); run(s, 20); run(q, 20); ok(q.money === s.money, 'Einmündungen überstehen Speichern');
  C.removeBuilding(s, f[0].id); ok(s.routes.length === 2 && s.routes.some(x => x.from === f[1].id) && s.routes.some(x => x.from === f[2].id), 'Abriss eines Herstellers lässt die anderen angeschlossen');
  const main = s.routes.find(x => !x.into); C.removeRoute(s, main.id); ok(!s.routes.some(x => x.into === main.id), 'Hauptband nimmt seine Zubringer mit');
}
{ // Volle Bänder: beide Seiten kommen abwechselnd dran
  const s = rich(), m = s.buildings[0]; s.trees = [C.idx(6, 14), C.idx(6, 17)]; const a = C.build(s, 'forst', 8, 13), b = C.build(s, 'forst', 8, 17), r1 = C.link(s, a, m), r2 = C.link(s, b, m), n = [0, 0];
  for (let i = 0; i < 4000; i++) { a.out = b.out = 4; C.step(s, .05); for (const x of r1.items) if (x.s === undefined) x.s = 0; for (const x of r2.items) if (x.s === undefined) x.s = 1; for (const x of r1.items) if (x.d > r2.at + 1 && !x.z) { x.z = 1; n[x.s]++; } }
  ok(n[0] > 50 && Math.abs(n[0] - n[1]) < n[0] * .1, 'Reißverschluss bei vollen Bändern: ' + n.join(' zu ')); ok(n[0] + n[1] > 350, 'Durchsatz bleibt hoch: ' + ((n[0] + n[1]) / 200).toFixed(1) + ' je Sekunde');
}
{ // Gezielt auf ein Band ziehen, falsche Ware
  const s = rich(), m = s.buildings[0]; s.trees = [C.idx(6, 14)]; const f = C.build(s, 'forst', 8, 13), g = C.build(s, 'saege', 12, 18), w = C.build(s, 'werkstatt', 18, 18); const r = C.link(s, g, w);
  ok(!C.canLink(s, f, w), 'Holz darf nicht auf ein Band zur Tischlerei');
  const t = C.link(s, w, m), g2 = C.build(s, 'saege', 12, 21), j = C.link(s, g2, m, t.id, t.cells[0]); ok(j && j.into === t.id, 'Ziehen auf ein bestimmtes Band mündet dort ein');
}
{ // Wald: fällen, pflanzen, wachsen, Försterei
  const s = rich(); s.trees = [C.idx(6, 14)]; const f = C.build(s, 'forst', 8, 13); C.link(s, f, s.buildings[0]);
  run(s, 400); ok(s.trees.length === 0 && C.status(s, f) === 'keinwald', 'Nach ' + C.TREE_WOOD + ' Holz ist der Baum weg und der Holzfäller meldet es');
  const n = s.sold.holz; C.build(s, 'baum', 6, 14); run(s, 60); ok(s.trees.length === 1 && C.nextTree(s, f) < 0, 'Setzling braucht Zeit'); run(s, 400); ok(s.sold.holz > n, 'Danach gibt es wieder Holz');
  C.build(s, 'foerster', 6, 16); run(s, 900); const a = s.sold.holz; run(s, 300); ok(s.sold.holz - a > 80, 'Eine Försterei hält einen Holzfäller am Laufen (' + (s.sold.holz - a) + ' Holz in 300 s)');
}
{ // Fuhrpark
  const rate = types => { const s = rich(); for (const q of types) { if (!C.buyVehicle(s, q)) return -1; } let hit = 9; for (let i = 0; i < 12000; i++) { s.stock.holz = Math.max(s.stock.holz, 200); C.step(s, .05); const w = s.fleet.filter(v => !C.FLEET[v.type].air); for (const a of w) for (const b of w) if (a !== b) { let d = Math.abs(a.d - b.d); d = Math.min(d, C.LOOP - d); hit = Math.min(hit, d - (C.FLEET[a.type].len + C.FLEET[b.type].len) / 2); } } return [s.sold.holz / 600, hit]; };
  const a = rate([]), b = rate(['wagen']), c = rate(['wagen', 'sattel']), d = rate(['wagen', 'sattel', 'luftschiff']);
  ok(a[0] < b[0] && b[0] < c[0] && c[0] < d[0], 'Jedes Fahrzeug bringt mehr Durchsatz: ' + [a, b, c, d].map(q => q[0].toFixed(1)).join(' < ') + ' Waren je Sekunde');
  ok(d[1] > 0.05, 'Fahrzeuge fahren nie ineinander (kleinste Lücke ' + d[1].toFixed(2) + ')');
  const s = C.newState(); ok(!C.buyVehicle(s, 'sattel') && !C.buyVehicle(s, 'lkw'), 'Kein Kauf ohne Geld oder doppelt');
  let j = 0; for (let q = 0; q < C.LOOP; q += .05) { const x = C.roadAt(q), y = C.roadAt(q + .05); j = Math.max(j, Math.hypot(x[0] - y[0], x[1] - y[1])); } ok(j < .06, 'Rundstrecke ist lückenlos');
}
{ // Gebäude versetzen
  const s = rich(), m = s.buildings[0]; s.trees = [C.idx(6, 13), C.idx(6, 14), C.idx(6, 18), C.idx(5, 18)];
  const f1 = C.build(s, 'forst', 8, 13), f2 = C.build(s, 'forst', 8, 17), g = C.build(s, 'saege', 12, 16); C.link(s, f1, g); C.link(s, f2, g); C.link(s, g, m); run(s, 30);
  const goods = q => q.routes.reduce((a, r) => a + r.items.length, 0) + q.buildings.reduce((a, b) => a + b.out + (b.type === 'saege' && b.busy ? 1 : 0) + Object.values(b.inb).reduce((x, y) => x + y, 0), 0) + q.stock.holz + q.stock.brett;
  const before = C.save(s), r = C.tryMove(s, g.id, 13, 19), paid = q => q.routes.reduce((a, x) => a + x.paid, 0);
  ok(r.s && r.s.routes.length === 3 && C.byId(r.s, g.id).x === 13, 'Sägewerk versetzt, alle drei Bänder neu verlegt');
  ok(C.save(s) === before, 'Der Probelauf ändert den Spielstand nicht'); ok(goods(r.s) === goods(s), 'Keine Ware geht verloren (' + goods(s) + ')');
  ok(r.cost === paid(r.s) - paid(s) && r.s.money === s.money - r.cost, 'Bezahlt wird nur der Unterschied der Bandlänge: ' + r.cost);
  const n = r.s.sold.brett; run(r.s, 60); ok(r.s.sold.brett > n, 'Die Kette läuft am neuen Platz weiter');
  ok(C.tryMove(s, g.id, 13, 16).s, 'Ein Feld weiter, über den eigenen alten Platz'); ok(C.tryMove(s, g.id, 13, 10).err && C.tryMove(s, g.id, 0, 0).err && C.tryMove(s, m.id, 10, 15).err, 'Belegt, Wasser und Verkaufshof werden abgelehnt');
  ok(C.tryMove(s, f1.id, 20, 18).err === 'Zu weit weg vom Wald', 'Holzfäller braucht auch dort Wald'); s.money = 0; ok(C.tryMove(s, g.id, 20, 18).err && C.tryMove(s, g.id, 12, 15).s, 'Ohne Geld geht nur, was keine längeren Bänder braucht');
}
{ // Försterei richtet sich nach den Kreisen der Holzfäller
  const s = rich(), m = s.buildings[0], R = 4.8, d = (f, t) => Math.hypot(t % C.N - f.x - .5, Math.floor(t / C.N) - f.y - .5), n = f => s.trees.filter(t => d(f, t) <= R).length; s.trees = [C.idx(6, 13), C.idx(6, 19), C.idx(22, 13)];
  const f1 = C.build(s, 'forst', 8, 13), f2 = C.build(s, 'forst', 8, 18), far = C.build(s, 'forst', 20, 13), w = C.build(s, 'foerster', 11, 17);
  ok(C.served(s, w).length === 2 && !C.served(s, w).includes(far), 'Betreut die zwei nahen Holzfäller, nicht den fernen');
  run(s, 600); ok(s.trees.every(t => t === C.idx(22, 13) || d(f1, t) <= R || d(f2, t) <= R), 'Jeder Setzling steht im Kreis eines Holzfällers'); ok(s.trees.some(t => d(w, t) > 3.6), 'Pflanzt auch außerhalb des eigenen Kreises');
  ok(Math.abs(n(f1) - n(f2)) <= 2 && n(f1) >= 10 && s.trees.length < 28, 'Verteilt gleichmäßig und hört dann auf: ' + n(f1) + ' und ' + n(f2) + ' Bäume');
  C.link(s, f1, m); C.link(s, f2, m); run(s, 600); const a = s.sold.holz; run(s, 600); ok(s.sold.holz - a > 350, 'Eine Försterei versorgt zwei Holzfäller dauerhaft: ' + (s.sold.holz - a) + ' Holz, rund 480 bei vollem Tempo, in 600 s');
  C.removeBuilding(s, f1.id); C.removeBuilding(s, f2.id); const k = s.trees.length; run(s, 100); ok(C.status(s, w) === 'keinholzer' && s.trees.length <= k, 'Ohne Holzfäller in Reichweite pflanzt sie nicht und meldet es');
}
{ // Vorrang für den Auftrag
  const make = (item, prio) => { const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 12; y < 22; y++) s.trees.push(C.idx(5, y), C.idx(6, y)); s.prio = prio; s.goal = C.GOALS.length + (item === 'brett' ? 0 : 1);
    const f = C.build(s, 'forst', 8, 13), g = C.build(s, 'saege', 12, 16), w = C.build(s, 'werkstatt', 16, 17); C.link(s, f, m); C.link(s, f, g); C.link(s, g, m); C.link(s, g, w); C.link(s, w, m); return { s, f, g, w, m }; };
  const flow = (item, prio, sec) => { const q = make(item, prio), g0 = q.s.goal; run(q.s, sec); return [q.s.sold, q.s.goal === g0]; };
  const [a] = flow('brett', true, 200), [b] = flow('brett', false, 200), [c] = flow('moebel', true, 400), [d] = flow('moebel', false, 400);
  ok(a.brett > b.brett * 1.6, 'Bretterauftrag: ' + a.brett + ' statt ' + b.brett + ' Bretter in 200 s'); ok(c.moebel > d.moebel * 1.6, 'Möbelauftrag: ' + c.moebel + ' statt ' + d.moebel + ' Möbel in 400 s');
  ok(a.holz > 0 && a.moebel > 0, 'Die übrigen Abnehmer bekommen weiter etwas ab');
  const q = make('moebel', true), o = C.outlets(q.s, q.f); ok(o.first.length === 1 && o.first[0].to === q.g.id && C.outlets(q.s, q.g).first[0].to === q.w.id, 'Vorrang gilt über die ganze Kette');
  C.removeBuilding(q.s, q.w.id); C.removeRoute(q.s, q.s.routes.find(r => r.from === q.g.id).id); run(q.s, 60); const h = q.s.sold.holz; run(q.s, 120); ok(q.s.sold.holz - h > 35, 'Bei Stau am bevorzugten Ziel geht alles an die anderen (' + (q.s.sold.holz - h) + ' Holz in 120 s)');
  const e = rich(); e.goal = 0; ok(C.wanted(e) === null, 'Bauziele ohne Ware verteilen gleichmäßig'); e.stock = { holz: 30, brett: 30, moebel: 30 }; e.goal = C.GOALS.length; run(e, 1); ok(e.fleet[0].load.brett > 0 && !e.fleet[0].load.moebel, 'Fahrzeuge laden die gesuchte Ware zuerst');
}
{ // Bänder optimieren: absichtlich verworrene Fabrik mit einzeln verlegten Umwegen
  const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 12; y < 22; y++) s.trees.push(C.idx(5, y), C.idx(6, y));
  const f = [12, 15, 18].map(y => C.build(s, 'forst', 8, y)), wall = []; for (let y = 11; y < 20; y++) { const b = C.build(s, 'beet', 12, y); if (b) wall.push(b); }
  f.forEach(q => C.link(s, q, m)); wall.forEach(b => C.removeBuilding(s, b.id)); run(s, 20);
  const pairs = q => q.routes.map(r => r.from + '>' + r.to).sort().join(), txt = C.save(s), t0 = Date.now(), r = C.optimize(s, m.id);
  ok(r && r.after.score < r.before.score, 'Umwege verschwinden: ' + r.before.cells + ' -> ' + r.after.cells + ' Felder, ' + (-r.cost) + ' Münzen zurück'); ok(pairs(r.s) === pairs(s) && C.save(s) === txt, 'Alle Verbindungen bleiben, der Probelauf ändert nichts');
  ok(r.s.money - s.money === (r.before.cells - r.after.cells) * 2, 'Erstattung stimmt'); const n = r.s.sold.holz; run(r.s, 60); ok(r.s.sold.holz > n + 20, 'Die Kette läuft danach weiter'); ok(C.optimize(r.s, m.id) === null, 'Ein zweiter Durchlauf findet nichts mehr');
  const e = rich(); ok(C.optimize(e, 1) === null, 'Ohne Bänder passiert nichts');
}
{ // Alter Spielstand
  const o = JSON.parse(C.save(C.newState())); for (const k of ['gv', 'young', 'used', 'stumps', 'planted', 'fleet']) delete o[k]; o.truck = { phase: 'fahrt' }; o.goal = 9; const s = C.load(JSON.stringify(o)); run(s, 5);
  ok(s && s.goal === 12 && s.trees.length > 25, 'Spielstand aus Paket 1 lässt sich weiterspielen');
}
{ // Gelände
  const s = rich(); let land = 0; for (let i = 0; i < C.N * C.N; i++) if (C.terrain(i % C.N, i / C.N | 0) === 'wiese') land++;
  ok(land > 300 && s.trees.length > 25, 'Insel mit ' + land + ' Feldern und ' + s.trees.length + ' Bäumen');
  ok(C.canPlace(s, 'saege', 0, 0) === 'Hier ist Wasser' && C.canPlace(s, 'saege', 16, 9) !== null, 'Wasser und Straße sind gesperrt');
  ok(spots(s, 'forst').length >= 15, 'Genug Plätze für Holzfäller: ' + spots(s, 'forst').length);
}
console.log(fails ? '\n' + fails + ' Test(s) fehlgeschlagen.' : '\nAlle Tests bestanden.');
process.exit(fails ? 1 : 0);
