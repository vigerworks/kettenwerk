// Prüft die Spiellogik aus index.html ohne Browser: node tests/core.test.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const core = html.split('// CORE-START')[1].split('// CORE-END')[0];
const C = new Function('//' + core + ';return {startLab,gridOf,wattOf,growTrain,planLine,dropLine,railStep,planBelts,findPath,routePoint,HIGH_H,stopLab,know,labItems,work,CITY,cityHave,trainsOf,jobsOf,swapPair,planSwaps,thinRoads,freeWay,fame,rigSpot,rigAt,inLane,railLift,reachOf,railPoint,railHalf,railHead,slimRoads,trafficAt,busyRoad,linkEnds,joinLinks,linesOf,timetable,cargoSum,storeSum,storeRoom,reserveOf,setReserve,goodsOf,readSave,mendCorners,openCorners,layPath,pairStations,lineOf,railCells,railCap,LINKS,buyLink,linkOpen,rise,flowView,planWide,applyWide,densify,direct,canMake,fixOrders,findStub,layStub,wantsRoad,advice,rate,note,improveRoad,roadUpgrade,removeRoad,roadPiece,layCells,net,onRoad,ROADS,clearWay,ROAD_COST,findRoad,convertCables,N,DIRS,TYPES,terrain,newState,build,canPlace,link,canLink,findPath,removeBuilding,removeRoute,step,status,save,load,routePoint,routeLen,routeDirs,occupancy,forestAt,price,goalAt,idx,byId,nextTree,TREE_WOOD,FLEET,buyVehicle,LOOP,roadAt,tryMove,served,outlets,wanted,GOALS,optimize,measure,ITEMS,isOpen,makeOrder,swapOrder,missing,rank,improve,upCost,priceOf,power,tryJoin,BELTS,improveBelt,beltUpgrade,beltLv,feeders,beltLoad,buyDock,vehicleCost,pier,SHIP,LO,HI,colOf,rowOf,ISLES,buyIsle,isleOf,sea,shipRoute,sailTime,outOf,storeCap,planSpill,jam,TECH,research,tech,loadCap,ACHIEVE,treeWood,connect,bury,fullLen,DRONE_R,DRONE_N,reached,flown}')();
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FEHLT ') + m); if (!c) fails++; };
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) C.step(s, 0.05); };
const spots = (s, type) => { const r = []; for (let y = C.LO; y < C.HI; y++) for (let x = C.LO; x < C.HI; x++) if (!C.canPlace(s, type, x, y)) r.push([x, y]); return r; };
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
  t = 0; while (!s.open.includes('werkstatt') && t < 600) { run(s, 1); t++; }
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
  s.goal = C.GOALS.length; run(s, 5); ok(C.goalAt(s) === null, 'Nach dem letzten Ziel läuft das Spiel weiter');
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
  ok(n[0] > 50 && Math.abs(n[0] - n[1]) < n[0] * .1, 'Reißverschluss bei vollen Bändern: ' + n.join(' zu ')); ok(n[0] + n[1] > 520, 'Durchsatz bleibt hoch: ' + ((n[0] + n[1]) / 200).toFixed(1) + ' je Sekunde');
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
  const rate = (types, dock) => { const s = rich(); if (dock) C.buyDock(s); for (const q of types) { if (!C.buyVehicle(s, q)) return -1; } let hit = 9; for (let i = 0; i < 12000; i++) { s.stock.holz = Math.max(s.stock.holz, 200); C.step(s, .05); const w = s.fleet.filter(v => !C.FLEET[v.type].air); for (const a of w) for (const b of w) if (a !== b) { let d = Math.abs(a.d - b.d); d = Math.min(d, C.LOOP - d); hit = Math.min(hit, d - (C.FLEET[a.type].len + C.FLEET[b.type].len) / 2); } } return [s.sold.holz / 600, hit]; };
  const a = rate([]), b = rate(['wagen']), c = rate(['wagen', 'sattel']), d = rate(['wagen', 'sattel', 'luftschiff']);
  ok(a[0] < b[0] && b[0] < c[0] && c[0] < d[0], 'Jedes Fahrzeug bringt mehr Durchsatz: ' + [a, b, c, d].map(q => q[0].toFixed(1)).join(' < ') + ' Waren je Sekunde');
  ok(d[1] > 0.05, 'Fahrzeuge fahren nie ineinander (kleinste Lücke ' + d[1].toFixed(2) + ')');
  const many = ['lkw', 'lkw', 'wagen', 'wagen', 'wagen', 'sattel', 'sattel', 'sattel'], e = rate(many), f = rate(many, true);
  ok(e[1] > .05 && f[1] > .05, 'Auch neun Straßenfahrzeuge fahren nie ineinander (' + Math.min(e[1], f[1]).toFixed(2) + ')'); ok(f[0] > e[0] * 1.15, 'Der zweite Ladeplatz hilft bei vollem Fuhrpark: ' + e[0].toFixed(1) + ' auf ' + f[0].toFixed(1) + ' Waren je Sekunde');
  const s = C.newState(); ok(!C.buyVehicle(s, 'sattel') && !C.buyVehicle(s, 'lkw') && !C.buyDock(s), 'Kein Kauf ohne Geld'); const z = rich(); ok(C.vehicleCost(z, 'lkw') === 250 && C.buyVehicle(z, 'lkw') && C.vehicleCost(z, 'lkw') === 400 && C.buyVehicle(z, 'lkw') && !C.buyVehicle(z, 'lkw'), 'Höchstens drei je Sorte, jedes teurer');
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
  const s = rich(), m = s.buildings[0], R = 4.8, d = (f, t) => Math.hypot(C.colOf(t) - f.x - .5, C.rowOf(t) - f.y - .5), n = f => s.trees.filter(t => d(f, t) <= R).length; s.trees = [C.idx(6, 13), C.idx(6, 19), C.idx(22, 13)];
  const f1 = C.build(s, 'forst', 8, 13), f2 = C.build(s, 'forst', 8, 18), far = C.build(s, 'forst', 20, 13), w = C.build(s, 'foerster', 11, 17);
  ok(C.served(s, w).length === 2 && !C.served(s, w).includes(far), 'Betreut die zwei nahen Holzfäller, nicht den fernen');
  run(s, 600); ok(s.trees.every(t => t === C.idx(22, 13) || d(f1, t) <= R || d(f2, t) <= R), 'Jeder Setzling steht im Kreis eines Holzfällers'); ok(s.trees.some(t => d(w, t) > 3.6), 'Pflanzt auch außerhalb des eigenen Kreises');
  ok(Math.abs(n(f1) - n(f2)) <= 2 && n(f1) >= 10 && s.trees.length < 28, 'Verteilt gleichmäßig und hört dann auf: ' + n(f1) + ' und ' + n(f2) + ' Bäume');
  C.link(s, f1, m); C.link(s, f2, m); run(s, 600); const a = s.sold.holz; run(s, 600); ok(s.sold.holz - a > 350, 'Eine Försterei versorgt zwei Holzfäller dauerhaft: ' + (s.sold.holz - a) + ' Holz, rund 480 bei vollem Tempo, in 600 s');
  C.removeBuilding(s, f1.id); C.removeBuilding(s, f2.id); const k = s.trees.length; run(s, 100); ok(C.status(s, w) === 'keinholzer' && s.trees.length <= k, 'Ohne Holzfäller in Reichweite pflanzt sie nicht und meldet es');
}
{ // Vorrang für den Auftrag
  const make = (item, prio) => { const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 12; y < 22; y++) s.trees.push(C.idx(5, y), C.idx(6, y)); s.prio = prio; s.goal = C.GOALS.length; s.orders = [{ who: 'x', text: '', items: { [item]: 1e6 }, have: { [item]: 0 }, stars: 1, reward: 1 }];
    const f = C.build(s, 'forst', 8, 13), g = C.build(s, 'saege', 12, 16), w = C.build(s, 'werkstatt', 16, 17); C.link(s, f, m); C.link(s, f, g); C.link(s, g, m); C.link(s, g, w); C.link(s, w, m); return { s, f, g, w, m }; };
  const flow = (item, prio, sec) => { const q = make(item, prio), g0 = q.s.goal; run(q.s, sec); return [q.s.sold, q.s.goal === g0]; };
  const [a] = flow('brett', true, 200), [b] = flow('brett', false, 200), [c] = flow('moebel', true, 400), [d] = flow('moebel', false, 400);
  ok(a.brett > b.brett * 1.6, 'Bretterauftrag: ' + a.brett + ' statt ' + b.brett + ' Bretter in 200 s'); ok(c.moebel > d.moebel * 1.6, 'Möbelauftrag: ' + c.moebel + ' statt ' + d.moebel + ' Möbel in 400 s');
  ok(a.holz > 0 && a.moebel > 0, 'Die übrigen Abnehmer bekommen weiter etwas ab');
  const q = make('moebel', true), o = C.outlets(q.s, q.f); ok(o.first.length === 1 && o.first[0].to === q.g.id && C.outlets(q.s, q.g).first[0].to === q.w.id, 'Vorrang gilt über die ganze Kette');
  C.removeBuilding(q.s, q.w.id); C.removeRoute(q.s, q.s.routes.find(r => r.from === q.g.id).id); run(q.s, 60); const h = q.s.sold.holz; run(q.s, 120); ok(q.s.sold.holz - h > 35, 'Bei Stau am bevorzugten Ziel geht alles an die anderen (' + (q.s.sold.holz - h) + ' Holz in 120 s)');
  const e = rich(); e.goal = 0; ok(C.wanted(e).length === 0, 'Bauziele ohne Ware verteilen gleichmäßig'); e.stock = { ...e.stock, holz: 30, brett: 30, moebel: 30 }; e.goal = C.GOALS.length; e.orders = [{ who: 'x', text: '', items: { brett: 99 }, have: { brett: 0 }, stars: 1, reward: 1 }]; run(e, 1); ok(e.fleet[0].load.brett >= 2 * (e.fleet[0].load.moebel || 0) && e.fleet[0].load.brett > 0, 'Fahrzeuge laden die gesuchte Ware zuerst');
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
  const o = JSON.parse(C.save(C.newState())); for (const k of ['gv', 'young', 'used', 'stumps', 'planted', 'fleet', 'open', 'orders', 'act', 'stars', 'done', 'seed']) delete o[k]; for (const k of ['erz', 'stahl', 'werkzeug']) { delete o.stock[k]; delete o.sold[k]; } o.unlocked = ['werkstatt']; o.sold.brett = 50; o.truck = { phase: 'fahrt' }; o.goal = 9; const G = c => (C.rowOf(c)) * 28 + C.colOf(c); o.trees = o.trees.filter(c => !C.isleOf(C.colOf(c), C.rowOf(c))).map(G); delete o.isles; const s = C.load(JSON.stringify(o)); run(s, 5);
  ok(s && s.goal === 12 && s.trees.length > 25, 'Spielstand aus Paket 1 lässt sich weiterspielen');
}
{ // Von Hand auf bestehende Bänder ziehen: jedes Feld jedes Bandes durchprobieren
  const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 12; y < 22; y++) s.trees.push(C.idx(5, y), C.idx(6, y));
  const f = [12, 16, 20].map(y => C.build(s, 'forst', 8, y)), g = C.build(s, 'saege', 14, 17), wall = []; for (let y = 11; y < 24; y++) { const b = C.build(s, 'beet', 12, y); if (b) wall.push(b); }
  f.forEach(q => C.link(s, q, m)); C.link(s, g, m); C.link(s, f[1], g); wall.forEach(b => C.removeBuilding(s, b.id)); run(s, 15);
  const pairs = q => q.routes.map(r => r.from + '>' + r.to).sort().join(), all = q => q.routes.every(r => C.routeDirs(r).every(d => d >= 0) && (!r.into || q.routes.some(t => t.id === r.into && t.to === r.to))); let good = 0, why = {}, bad = 0;
  for (const A of [...f, g]) for (const t of s.routes) for (const c of t.cells) { const r = C.tryJoin(s, A, t.id, c); if (r.err) { why[r.err] = 1; continue; } good++; const n = r.s.routes.find(q => q.from === A.id && q.to === t.to); if (!n || n.into !== t.id || !all(r.s) || pairs(r.s).split(',').some((p, i, a) => a.indexOf(p) !== i)) bad++; }
  ok(good > 20 && !bad, 'Einmünden von Hand klappt an ' + good + ' Stellen, sonst mit Begründung: ' + Object.keys(why).join(' | '));
  const own = s.routes.filter(r => r.to === m.id && !r.into), r = own.length > 1 && C.tryJoin(s, C.byId(s, own[1].from), own[0].id, own[0].cells[1]); ok(!r || (r.s && pairs(r.s) === pairs(s) && r.replaced), 'Ein eigenes Band zum selben Ziel wird ersetzt statt verdoppelt');
}
{ // Bandstufen
  const flow = (lv, two) => { const s = rich(), m = s.buildings[0]; s.trees = [C.idx(6, 14), C.idx(6, 17)]; const a = C.build(s, 'forst', 8, 13), b = C.build(s, 'forst', 8, 17), r = C.link(s, a, m); if (two) C.link(s, b, m); for (let i = 1; i < lv; i++) C.improveBelt(s, r.id, true); let n = 0, gap = 9; s.fleet = []; run(s, 5); const n0 = s.stock.holz; for (let i = 0; i < 1200; i++) { a.out = b.out = 4; C.step(s, .05); for (const q of s.routes) for (let k = 1; k < q.items.length; k++) gap = Math.min(gap, q.items[k - 1].d - q.items[k].d); } return [(s.stock.holz - n0) / 60, gap]; };
  const a = [1, 2, 3].map(l => flow(l)), b = [1, 2, 3].map(l => flow(l, true)); ok(a.every((q, i) => q[0] > C.BELTS[i].cap * .93), 'Durchsatz je Stufe: ' + a.map(q => q[0].toFixed(1)).join(', ') + ' Waren je Sekunde'); ok(b.every((q, i) => q[0] > a[i][0] * .8), 'Mit Einmündung: ' + b.map(q => q[0].toFixed(1)).join(', ')); ok([...a, ...b].every(q => q[1] > .49), 'Auf keiner Stufe überlappen Waren');
  const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 12; y < 22; y++) s.trees.push(C.idx(5, y), C.idx(6, y)); const f = [13, 17].map(y => C.build(s, 'forst', 8, y)), g = C.build(s, 'saege', 12, 16), r = f.map(q => C.link(s, q, g)), o = C.link(s, g, m), v = s.money; const main = s.routes.find(q => C.feeders(s, q).length) || r[0]; const u = C.beltUpgrade(s, main, true); C.improveBelt(s, main.id, true); C.improveBelt(s, o.id); C.improveBelt(s, o.id);
  ok(u.list.every(q => C.beltLv(q) === 2) && C.beltLv(o) === 3 && !C.improveBelt(s, o.id), 'Aufwerten mit Zubringern, höchstens Stufe 3'); const lv = q => q.routes.map(x => x.from + '>' + x.to + ':' + C.beltLv(x)).sort().join(), l0 = lv(s), mv = C.tryMove(s, g.id, 13, 19); ok(mv.s && lv(mv.s) === l0, 'Verschieben behält die Stufen'); const op = C.optimize(mv.s, 0); ok(!op || lv(op.s) === l0, 'Optimieren behält die Stufen'); ok(lv(C.load(C.save(s))) === l0, 'Speichern behält die Stufen');
  for (const q of s.routes.slice()) C.removeRoute(s, q.id); ok(s.money === v + r[0].cells.length * 2 + r[1].cells.length * 2 + o.cells.length * 2, 'Abriss erstattet Bänder samt Aufpreis');
}
{ // Hafen
  const s = rich(), P = spots(s, 'hafen'); ok(P.length >= 12 && P.every(p => C.pier(...p).len < 7), 'Plätze für den Hafen: ' + P.length); const p = P.sort((a, b) => Math.hypot(a[0] - 12, a[1] - 22) - Math.hypot(b[0] - 12, b[1] - 22))[0], h = C.build(s, 'hafen', ...p), f = C.build(s, 'forst', ...best(s, 'forst')); ok(h && C.link(s, f, h) && C.canPlace(s, 'hafen', ...P.find(q => Math.abs(q[0] - p[0]) < 5 && Math.abs(q[1] - p[1]) < 5 && Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])) > 2)) === 'Zu nah am nächsten Hafen', 'Hafen gebaut und angeschlossen, der nächste braucht Abstand');
  h.stock.stahl = 200; const c = s.money; run(s, 12); ok(h.ship.phase === 'fahrt' && s.sold.stahl === 120 && Math.abs(s.money - c - 120 * 16 * 1.1) < 900, 'Schiff fährt mit 120 Waren und 10 % Aufschlag'); run(s, 85); ok(s.sold.stahl === 200, 'Es kommt zurück und holt den Rest'); run(s, 60); const q = C.load(C.save(s)); run(q, 5); ok(q.buildings.some(b => b.ship), 'Hafen übersteht Speichern'); h.stock.brett = 7; const k = s.stock.brett; C.removeBuilding(s, h.id); ok(s.stock.brett === k + 7, 'Beim Abriss zieht das Lager zum Verkaufshof um');
}
{ // Hafen aus altem Spielstand, der jetzt vor einer Nachbarinsel läge
  const s = rich(), G = c => C.rowOf(c) * 28 + C.colOf(c), f = C.build(s, 'forst', ...best(s, 'forst')), h = C.build(s, 'hafen', ...spots(s, 'hafen').filter(q => !C.isleOf(...q))[0]); C.link(s, f, h); const o = JSON.parse(C.save(s)); const hb = o.buildings.find(b => b.type === 'hafen'); hb.x = 13; hb.y = 22; hb.stock = { stahl: 5 }; delete hb.ship.sail; o.gv = 3; delete o.isles; o.trees = o.trees.filter(c => !C.isleOf(C.colOf(c), C.rowOf(c))).map(G); o.routes = []; o.money = 100;
  ok(!C.pier(13, 22), 'Platz vor der Ebene ist kein Hafenplatz mehr'); const n = C.load(JSON.stringify(o)), z = n.buildings.find(b => b.type === 'hafen'); ok(z && C.pier(z.x, z.y) && z.stock.stahl === 5 && n.money >= 100, 'Alter Hafen wird an den nächsten freien Uferplatz gesetzt: ' + (z && z.x + ',' + z.y)); run(n, 30);
}
{ // Überlauf bei Stau
  const make = (far, lv, glv) => { const s = rich(); s.trees = []; for (let y = 9; y < 24; y++) for (let x = 3; x < 8; x++) s.trees.push(C.idx(x, y)); const m = s.buildings[0], f = C.build(s, 'forst', 8, 14), g = C.build(s, 'saege', ...(far ? [21, 19] : [12, 16])); for (let i = 1; i < lv; i++) C.improve(s, f.id); for (let i = 1; i < glv; i++) C.improve(s, g.id); C.link(s, f, g); C.link(s, g, m); s.goal = C.GOALS.length; return { s, f, g, m }; };
  const go = (q, sec) => { let idle = 0; for (let i = 0; i < sec * 20; i++) { q.s.used = {}; C.step(q.s, .05); if (q.f.out >= 4 && !q.f.busy) idle++; } return idle / sec / .2; };
  const a = make(0, 5, 1), i0 = go(a, 300); ok(i0 > 40 && C.status(a.s, a.f) === 'stau', 'Ohne Ausweg steht der Holzfäller ' + i0.toFixed(0) + ' % der Zeit');
  for (const [far, glv, name] of [[0, 1, 'nah'], [1, 1, 'weit'], [1, 5, 'weit, schnelle Säge']]) { const u = make(far, 5, glv), v = make(far, 5, glv); go(u, 60); go(v, 60); const p = C.planSpill(v.s, v.f.id); if (p.err || p.to !== 1) { ok(false, 'Überlauf geplant: ' + (p.err || p.to)); continue; } const r = C.link(v.s, v.f, v.m); r.spill = true; const made = q => q.s.sold.brett + q.s.stock.brett + q.s.fleet.reduce((n, w) => n + (w.phase === 'laden' ? w.load.brett || 0 : 0), 0), b0 = made(u), b1 = made(v); go(u, 300); const idle = go(v, 300); ok(idle < 3 && made(v) - b1 >= (made(u) - b0) * .95, name + ': Holzfäller steht ' + idle.toFixed(0) + ' %, Säge bleibt versorgt (' + (made(v) - b1) + ' statt ' + (made(u) - b0) + ' Bretter), ' + v.s.sold.holz + ' Holz umgelenkt'); }
  const w = make(0, 1, 5), q = C.link(w.s, w.f, w.m); q.spill = true; go(w, 300); ok(w.s.sold.holz <= 2, 'Ohne Stau läuft nichts über den Überlauf (' + w.s.sold.holz + ')');
  const z = make(0, 5, 1); z.s.auto = true; go(z, 120); ok(z.s.routes.some(r => r.spill && r.from === z.f.id), 'Automatik baut den Überlauf selbst'); const mv = C.tryMove(z.s, z.f.id, 8, 17); ok(mv.s && mv.s.routes.filter(r => r.spill).length === 1, 'Überlauf bleibt beim Verschieben Überlauf'); ok(C.load(C.save(z.s)).routes.some(r => r.spill), 'und beim Speichern');
  const y = make(0, 5, 1), g2 = C.build(y.s, 'saege', 12, 20); C.link(y.s, g2, y.m); go(y, 60); ok(C.planSpill(y.s, y.f.id).to === g2.id, 'Eine Fabrik mit Bedarf geht vor Verkaufen');
}
{ // Forschung, Erfolge, neue Waren
  const s = rich(); ok(!C.research(s, 'kraft'), 'Forschung braucht Ansehen'); s.stars = 200; for (const k in C.TECH) for (let i = 0; i < 4; i++) C.research(s, k); ok(Object.keys(C.TECH).every(k => C.tech(s, k) === 3) && s.money === 1e5 - 6 * 10300, 'Sechs Themen mit je drei Stufen'); ok(C.loadCap(s, 20) === 32 && C.treeWood(s) === 19 && C.priceOf(s, 'brett') > 8.5, 'Ladung, Holz und Preise steigen');
  run(s, 1); ok(s.ach.includes('wissen'), 'Erfolg wird erkannt'); const n = s.ach.length, m0 = s.money; run(s, 1); ok(s.ach.length === n && s.money === m0, 'und nur einmal belohnt'); ok(C.ACHIEVE.every(a => a.n > 0 && a.of(s) >= 0) && new Set(C.ACHIEVE.map(a => a.id)).size === C.ACHIEVE.length, C.ACHIEVE.length + ' Erfolge sind gültig'); ok(C.ACHIEVE.find(a => a.id === 'alles').n === Object.keys(C.ITEMS).length, 'Sortiment zählt alle Waren');
  const q = rich(), h = q.buildings[0], r = C.build(q, 'radwerk', 12, 16), k = C.build(q, 'kuechen', 12, 20); C.link(q, r, h); C.link(q, k, h); for (let i = 0; i < 4000; i++) { r.inb = { stahl: 6, werkzeug: 3 }; k.inb = { moebel: 3, stahl: 3 }; C.step(q, .05); } ok(q.sold.fahrrad > 20 && q.sold.kueche > 25, 'Fahrräder und Küchen werden gebaut und verkauft');
  const o = JSON.parse(C.save(q)); delete o.sold.fahrrad; delete o.stock.kueche; delete o.tech; delete o.ach; const l = C.load(JSON.stringify(o)); run(l, 5); ok(l.money > 0 && l.sold.fahrrad >= 0 && l.stock.kueche >= 0, 'Spielstand ohne die neuen Felder läuft weiter');
}
const wood = s => { s.trees = []; for (let y = 9; y < 24; y++) for (let x = 3; x < 8; x++) s.trees.push(C.idx(x, y)); }, pairsOf = q => q.routes.map(r => r.from + '>' + r.to).sort().join(), roadCells = s => C.occupancy(s).filter(o => o && o.road).length;
const gone = s => s.carts.reduce((n, c) => n + (c.n || 0), 0), got = (s, k) => s.sold[k] + s.stock[k], line = (s, x0, y0, x1, y1) => { const l = []; for (let x = x0, y = y0; ; x += Math.sign(x1 - x), y += Math.sign(y1 - y)) { l.push(C.idx(x, y)); if (x === x1 && y === y1) break; } for (const c of l) if (!s.road[c]) C.build(s, 'strasse', C.colOf(c), C.rowOf(c)); return l; };
{ // Straßen frei ziehen: alles am Rand ist angeschlossen
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 12, 16), w = C.build(s, 'werkstatt', 16, 16); ok(C.status(s, f) === 'ohneband', 'Ohne Straße fehlt der Anschluss');
  const v = s.money, a = line(s, 8, 15, 18, 15); ok(v - s.money === a.length * 4, 'Straße für ' + (v - s.money)); ok([f, g, w].every(b => C.net(s).gates.has(b.id)) && C.status(s, f) !== 'ohneband' && !s.routes.length, 'Drei Gebäude hängen dran, keine feste Verbindung');
  run(s, 60); ok(g.inb.holz > 0 && (w.inb.brett > 0 || w.busy), 'Holz und Bretter finden ihren Weg'); ok(w.out > 0, 'Möbel entstehen, der Hof fehlt noch'); line(s, 14, 15, 14, 13);
  C.connect(s, w, m); const r = s.routes.length; run(s, 60); ok(got(s, 'moebel') > 2, 'Möbel erreichen den Hof: ' + got(s, 'moebel')); const q = C.load(C.save(s)); run(q, 30); ok(got(q, 'moebel') > got(s, 'moebel') - 1 && q.carts.length > 0, 'speichern und laden');
  const cells = Object.keys(s.road).map(Number), back = C.removeRoad(s, cells); ok(back === cells.length * 4 && !Object.keys(s.road).length, 'Abriss erstattet jedes Feld'); run(s, 1); ok(!s.carts.length, 'Karren ohne Straße bringen ihre Ladung zum Hof');
}
{ // Kein Gegenstand geht verloren oder entsteht
  const s = rich(); wood(s); s.prio = false; const f = C.build(s, 'forst', 8, 16), m = s.buildings[0]; C.link(s, f, m, 0, -1, true); let made = 0, last = 0; for (let i = 0; i < 2400; i++) { const o = f.out + gone(s) + s.stock.holz + s.fleet.reduce((n, v) => n + (v.phase === 'laden' ? v.load.holz || 0 : 0), 0) + s.sold.holz, b = f.busy; C.step(s, .05); const p = f.out + gone(s) + s.stock.holz + s.fleet.reduce((n, v) => n + (v.phase === 'laden' ? v.load.holz || 0 : 0), 0) + s.sold.holz; if (p < o || p > o + 1) made++; } ok(made === 0, 'Bilanz stimmt in jedem Schritt');
}
{ // Weg nach Tempo: Asphalt schlägt den kürzeren Feldweg
  const s = rich(); wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 16, 16); line(s, 10, 16, 15, 16); const lang = line(s, 10, 17, 10, 19).concat(line(s, 11, 19, 15, 19), line(s, 15, 18, 15, 17)); let bad = false; for (const c of lang) s.road[c] = 3; C.layCells(s, []); const way = () => { s.carts = []; f.out = 3; for (let i = 0; i < 100 && !s.carts.length; i++) C.step(s, .05); return s.carts[0].way; }; ok(way().includes(C.idx(12, 19)), 'Karren nehmen die schnellere Asphaltstraße'); for (const c of lang) s.road[c] = 1; C.layCells(s, []); ok(way().includes(C.idx(12, 16)), 'bei gleichem Belag den kürzeren Weg');
}
{ // Bedarf entscheidet: zwei Sägewerke, Überschuss zum Hof
  const s = rich(), m = s.buildings[0]; wood(s); const f = [13, 16, 19].map(y => C.build(s, 'forst', 8, y)), g = [C.build(s, 'saege', 12, 15), C.build(s, 'saege', 12, 19)]; f.forEach(q => C.layCells(s, [])); for (const q of [...f, ...g]) C.link(s, q, m, 0, -1, true); for (const q of g) C.link(s, f[1], q, 0, -1, true); for (const q of f) for (let i = 0; i < 2; i++) C.improve(s, q.id); run(s, 120); const work = g.map(q => q.inb.holz || 0); ok(g.every(q => q.use > 0.4) && got(s, 'holz') > 10 && got(s, 'brett') > 60, 'Beide Sägen versorgt, ' + got(s, 'brett') + ' Bretter, ' + got(s, 'holz') + ' Holz Überschuss'); ok(s.carts.length < 40 && s.back > 20, s.carts.length + ' Karren, ' + s.back + ' Waren als Rückfracht');
  const t = C.build(s, 'werkstatt', 16, 17); C.link(s, t, g[0], 0, -1, true); C.link(s, t, m, 0, -1, true); run(s, 90); ok(got(s, 'moebel') > 2, 'Neue Tischlerei läuft von selbst an: ' + got(s, 'moebel') + ' Möbel');
}
{ // Bänder und Straßen kreuzen sich
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 17, 16), k = C.build(s, 'saege', 12, 12), e = C.build(s, 'werkstatt', 12, 20);
  const belt = C.link(s, k, e), road = C.link(s, f, g, 0, -1, true), x = road.way.find(c => belt.cells.includes(c)); ok(x !== undefined && belt.over[belt.cells.indexOf(x)] === 1, 'Band liegt als Brücke über der Straße'); run(s, 40); ok(g.busy || g.out > 0 || g.inb.holz > 0, 'Karren fahren darunter durch'); C.removeRoad(s, road.way); ok(!belt.over.includes(1), 'Brücke verschwindet mit der Straße');
  const r2 = C.link(s, f, g, 0, -1, true); C.removeRoute(s, belt.id); const b2 = C.link(s, k, e); ok(b2 && b2.cells.every((c, i) => !r2.way.includes(c) || b2.over[i]), 'Neues Band führt über die Straße');
}
{ // Hersteller mit eigenem Band und Straße; Umzug behält den Anschluss
  const s = rich(), m = s.buildings[0]; wood(s); const f = [13, 16, 19].map(y => C.build(s, 'forst', 8, y)), g = C.build(s, 'saege', 13, 16), w = C.build(s, 'werkstatt', 17, 16); f.forEach(q => C.link(s, q, g)); C.link(s, g, m); C.link(s, w, m); for (let i = 0; i < 2; i++) C.improve(s, g.id); C.link(s, g, w, 0, -1, true); run(s, 120); ok(got(s, 'moebel') > 5 && got(s, 'brett') > 10, 'Band und Straße teilen: ' + got(s, 'brett') + ' Bretter, ' + got(s, 'moebel') + ' Möbel');
  const mv = C.tryMove(s, w.id, 18, 20); ok(mv.s && C.net(mv.s).gates.has(w.id), 'Nach dem Verschieben wieder an der Straße');
}
{ // Lange Bänder zu Straßen
  const s = rich(), m = s.buildings[0]; wood(s); const f = [13, 16, 19].map(y => C.build(s, 'forst', 8, y)), g = C.build(s, 'saege', 13, 20); f.forEach(q => C.link(s, q, m)); C.link(s, f[2], g); C.link(s, g, m); run(s, 20);
  const txt = C.save(s), main = s.routes.find(r => C.feeders(s, r).length), one = C.bury(s, main.id); ok(one.s && one.s.routes.length === s.routes.length - 1 && Object.keys(one.s.road).length > 0 && C.save(s) === txt, 'Hauptband wird Straße, Zubringer bleiben angeschlossen');
  const all = C.bury(s, -2); ok(all.s && !all.s.routes.length && [...f, g].every(b => C.onRoad(all.s, C.byId(all.s, b.id))), 'Alles auf Straßen: ' + all.freed + ' Felder frei, Kosten ' + all.cost); const h = got(s, 'holz'); run(all.s, 60); ok(got(all.s, 'holz') > h && got(all.s, 'brett') > 3, 'Der Betrieb läuft weiter');
}
{ // Bänder versperren den Weg
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 14, 16), h = C.build(s, 'saege', 14, 21); const r0 = C.link(s, f, g); r0.cells = []; for (let x = 7; x <= 11; x++) r0.cells.push(C.idx(x, 14)); r0.cells.push(C.idx(11, 15), C.idx(11, 16), C.idx(11, 17), C.idx(11, 18)); for (let x = 10; x >= 7; x--) r0.cells.push(C.idx(x, 18)); for (let y = 17; y >= 15; y--) r0.cells.push(C.idx(7, y)); r0.a = C.idx(7, 13); r0.b = C.idx(7, 14); r0.over = r0.cells.map(() => 0); delete r0.dirs;
  const k = C.clearWay(s, f.id, h.id); ok(k.s && C.onRoad(k.s, C.byId(k.s, f.id)) && C.net(k.s).gates.has(h.id), 'Versperrter Weg wird frei gemacht');
}
{ // Drohnen versorgen eine Fabrik, zu der kein Band führt, obwohl der Hersteller eines hat
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 12, 16), w = C.build(s, 'werkstatt', 16, 16); C.link(s, f, g); C.link(s, g, m); C.link(s, w, m); C.build(s, 'drohne', 12, 20); let leer = 0, last = {}; const d = s.buildings.at(-1);
  for (let i = 0; i < 4000; i++) { C.step(s, .05); d.drones.forEach((q, j) => { if (last[j] === 'hin' && q.mode === 'ruht') leer++; last[j] = q.mode; }); }
  const mb = s.sold.moebel + s.stock.moebel, br = s.sold.brett + s.stock.brett; ok(mb > 10 && br > 20 && leer < 4, 'Tischlerei ohne Band: ' + mb + ' Möbel, dazu ' + br + ' Bretter übers Band, ' + leer + ' Leerflüge');
}
{ // Ausbaustufen
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 13, 18); C.link(s, f, g, 0, -1, true); C.link(s, g, m, 0, -1, true); const all = Object.keys(s.road).map(Number), p = C.roadPiece(s, all[0]), v = s.money; ok(C.improveRoad(s, p) && v - s.money === p.length * 6, 'Stück mit ' + p.length + ' Feldern gepflastert'); C.improveRoad(s); C.improveRoad(s); ok(Object.values(s.road).every(l => l === 3) && !C.improveRoad(s), 'Ganzes Netz asphaltiert, höher geht es nicht'); const w = s.money; ok(C.removeRoad(s, all) === all.length * 19 && s.money - w === all.length * 19, 'Abriss erstattet auch den Belag');
}
{ // Volle Kette bei hohen Stufen: Asphalt schafft mehr
  const mk = lv => { const s = rich(), m = s.buildings[0]; wood(s); for (let y = 9; y < 24; y++) for (let x = 0; x < 3; x++) s.trees.push(C.idx(x, y)); const f = [13, 16, 19].map(y => C.build(s, 'forst', 8, y)), g = C.build(s, 'saege', 13, 18), w = C.build(s, 'werkstatt', 17, 14); for (const b of [...f, g, w]) while (C.improve(s, b.id)); f.forEach(q => C.link(s, q, g, 0, -1, true)); C.link(s, g, w, 0, -1, true); C.link(s, w, m, 0, -1, true); for (let i = 1; i < lv; i++) C.improveRoad(s); run(s, 90); return s; };
  const a = mk(1), b = mk(3); ok(got(b, 'moebel') > 25 && got(a, 'moebel') > 25, 'Möbel in 90 s: Feldweg ' + got(a, 'moebel') + ', Asphalt ' + got(b, 'moebel')); ok(a.back > 10 && a.carts.length < 90, 'Rückfracht ' + a.back + ', Karren ' + a.carts.length);
}
{ // Glas und Keramik
  const s = rich(), m = s.buildings[0]; wood(s); s.goal = C.GOALS.length; s.isles = [1]; ok(C.canPlace(s, 'sandgrube', 12, 16) === 'Muss direkt am Strand stehen', 'Sandgrube nur am Strand'); const at = (t, x0, y0) => { let b = null, bd = 1e9; for (let y = C.LO; y < C.HI; y++) for (let x = C.LO; x < C.HI; x++) if (!C.canPlace(s, t, x, y) && Math.hypot(x - x0, y - y0) < bd) { bd = Math.hypot(x - x0, y - y0); b = [x, y]; } return C.build(s, t, ...b); };
  const f = C.build(s, 'forst', 8, 14), f2 = C.build(s, 'forst', 8, 18), q = [at('sandgrube', 14, 26), at('tongrube', 12, 21), at('saege', 12, 14), at('toepferei', 15, 14), at('glashuette', 12, 18), at('fensterbau', 16, 18)]; ok(q.every(Boolean), 'Alle fünf Gebäude finden Platz'); for (const b of [f, f2, ...q]) C.link(s, b, m, 0, -1, true); for (const b of q) for (const a of [f, f2, ...q]) if (a !== b && C.TYPES[b.type].in[C.outOf(a)] && !C.canLink(s, a, b) === false) C.link(s, a, b, 0, -1, true);
  run(s, 240); ok(got(s, 'geschirr') > 5 && got(s, 'fenster') > 2, 'Kette läuft: ' + got(s, 'geschirr') + ' Geschirr, ' + got(s, 'glas') + ' Glas, ' + got(s, 'fenster') + ' Fenster');
  const n = C.newState(); ok(!C.isOpen(n, 'tongrube') && (n.sold.moebel = 30, C.isOpen(n, 'toepferei')) && !C.isOpen(n, 'glashuette') && (n.sold.geschirr = 15, C.isOpen(n, 'sandgrube')), 'Freischaltung der Reihe nach');
}
{ // Vom Gebäude zur nächsten Straße
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 16, 20); ok(C.findStub(s, f).err && !C.wantsRoad(s, f), 'Ohne Straße kein Anschluss'); const l = line(s, 12, 14, 12, 20), v = s.money, p = C.layStub(s, f, C.idx(12, 17)); ok(p && v - s.money === p.way.length * 4 && p.way.length === 2 && C.net(s).gates.has(f.id), 'Stichstraße: ' + p.way.length + ' Felder für ' + (v - s.money)); ok(C.findStub(s, f, l[0]).err, 'Doppelt anschließen geht nicht');
  ok(C.wantsRoad(s, g) && C.layStub(s, g) && C.net(s).gates.has(g.id), 'Nächste Straße wird gefunden'); run(s, 40); ok(g.inb.holz > 0 || g.busy, 'Holz kommt an'); C.layStub(s, m); run(s, 60); ok(got(s, 'brett') > 3, 'Verkaufshof angeschlossen, Bretter werden verkauft');
  const w = C.build(s, 'werkstatt', 20, 14); const q = line(s, 19, 14, 19, 15); ok(C.net(s).gates.has(w.id) && C.wantsRoad(s, w), 'Eigenes Straßenstück ohne Verbindung'); const e = C.layStub(s, w); ok(e && !C.wantsRoad(s, w) && C.net(s).part[q[0]] === C.net(s).part[l[0]], 'Zwei Netze werden verbunden'); const x = s.money; s.money = 0; const z = C.build({ ...s, money: 1e4 }, 'saege', 20, 19); ok(!z || !C.layStub(s, z), 'Ohne Geld nicht'); s.money = x;
}
{ // Billige Ware wird auch bei vollem Verkaufshof verkauft
  const s = rich(); s.goal = C.GOALS.length; s.stock.moebel = 3000; s.stock.glas = 60; const g = s.sold.glas, m = s.sold.moebel; run(s, 200); ok(s.sold.glas - g >= 20 && s.sold.moebel - m > (s.sold.glas - g) * 2, 'Glas bleibt nicht liegen: ' + (s.sold.glas - g) + ' Glas neben ' + (s.sold.moebel - m) + ' Möbeln');
}
{ // Aufträge: nur Machbares, Ziel und Auftrag zählen beide, Abholung ab Lager
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 14), f2 = C.build(s, 'forst', 8, 18), g = C.build(s, 'saege', 12, 16); s.goal = C.GOALS.length; for (const b of [f, f2, g]) C.link(s, b, m, 0, -1, true); C.link(s, f, g, 0, -1, true); s.orders = [0, 1, 2].map(i => ({ who: 'x', text: '', items: { fahrrad: 3 }, have: { fahrrad: 0 }, stars: 1, reward: 10 })); ok(C.fixOrders(s) === 3 && s.orders.every(o => Object.keys(o.items).every(k => C.canMake(s, k))), 'Unmögliche Aufträge werden getauscht: ' + s.orders.map(o => Object.keys(o.items)).join('/'));
  s.act = 0; const d = s.done; run(s, 400); ok(s.done > d + 2, 'Aufträge werden fertig: ' + (s.done - d)); s.goal = C.GOALS.findIndex(q => q.item === 'fenster'); s.orders[0] = { who: 'x', text: '', items: { geschirr: 50 }, have: { geschirr: 0 }, stars: 1, reward: 10 }; ok(C.wanted(s).join() === 'geschirr,fenster', 'Auftrag und Ziel zählen beide');
}
{ // Voller Hafen: Auftrag wird ab Lager bedient, Überschuss kommt zum Verkaufshof
  const s = rich(), m = s.buildings[0]; wood(s); s.goal = C.GOALS.length; let h = null; for (let y = 0; y < 28 && !h; y++) for (let x = 0; x < 28 && !h; x++) if (!C.canPlace(s, 'hafen', x, y)) h = C.build(s, 'hafen', x, y); C.link(s, h, m, 0, -1, true); ok(C.net(s).gates.has(h.id) && C.net(s).gates.has(1), 'Hafen und Hof an der Straße'); Object.assign(h.stock, { geschirr: 597, glas: 447, holz: 1653, moebel: 339 }); s.orders = [{ who: 'c', text: '', items: { geschirr: 50 }, have: { geschirr: 0 }, stars: 1, reward: 510 }, null, null].map((o, i) => o || { who: 'y' + i, text: '', items: { kueche: 9 }, have: { kueche: 0 }, stars: 1, reward: 1 }); const d = s.done, g = s.sold.glas; run(s, 10); ok(s.done > d, 'Geschirr-Auftrag in zehn Sekunden fertig'); run(s, 120); ok(s.sold.glas > g + 15, 'Glas wird verkauft: ' + (s.sold.glas - g)); ok(h.stock.moebel < 300, 'Karren entlasten den Hafen: Möbel ' + h.stock.moebel);
}
{ // Hafenausbau: größere Schiffe, ab Stufe 3 ein zweites
  const go = lv => { const s = rich(), h = C.build(s, 'hafen', ...spots(s, 'hafen').filter(q => !C.isleOf(...q))[0]); s.money = 1e6; s.goal = C.GOALS.length; s.prio = false; const v = s.money; for (let i = 1; i < lv; i++) C.improve(s, h.id); const cost = v - s.money; h.stock.stahl = 20000; const a = s.sold.stahl; let both = 0; for (let i = 0; i < 20 * 300; i++) { h.stock.stahl = 290; C.step(s, .05); if (h.ship2 && h.ship.phase === 'laden' && h.ship2.phase === 'laden') both++; } return { s, h, cost, n: s.sold.stahl - a, both }; };
  const a = go(1), b = go(3), c = go(5); ok(b.n > a.n * 3 && c.n > b.n * 1.3, 'Verschifft in fünf Minuten: Stufe 1 ' + a.n + ', Stufe 3 ' + b.n + ', Stufe 5 ' + c.n); ok(!a.h.ship2 && b.h.ship2 && !b.both && !c.both, 'Zweites Schiff ab Stufe 3, am Kai lädt nur eines'); ok(b.cost === 1500 * 11 && C.upCost(c.h) === 120000, 'Kosten bis Stufe 3: ' + b.cost);
  const q = C.load(C.save(c.s)); run(q, 60); ok(q.sold.stahl > c.s.sold.stahl, 'speichern und laden'); const st = c.s.stock.stahl, m = c.s.money, x = c.h.stock.stahl; C.removeBuilding(c.s, c.h.id); ok(c.s.money - m === 1500 * 77 && c.s.stock.stahl >= st + x, 'Abriss erstattet Ausbau und Ware');
}
{ // Direkte Bänder bleiben, Netz verdichten
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 12, 16), f2 = C.build(s, 'forst', 8, 21), a = C.link(s, f, g); ok(C.direct(s, a) && C.bury(s, -1).err && C.bury(s, -1).kept === 1 && C.bury(s, 0).err, 'Direktes Band wird nicht angetastet'); ok(C.bury(s, a.id).s && C.bury(s, -2).s, 'auf Wunsch geht es trotzdem');
  const b = C.link(s, f2, m); const k = C.bury(s, -1); ok(C.direct(s, b) ? k.err : k.s && k.s.routes.length === 1, 'Nur Bänder mit Umweg werden Straße');
  const z = rich(); wood(z); const p = C.build(z, 'forst', 8, 13), q = C.build(z, 'saege', 8, 21); line(z, 10, 13, 22, 13); line(z, 22, 14, 22, 21); line(z, 21, 21, 10, 21); const w = C.densify(z); ok(w.s && w.saved > 15 && w.cost < 60 && z.money > w.s.money, 'Abkürzung gefunden: ' + w.count + ' für ' + w.cost + ', spart ' + w.saved + ' Felder'); ok(C.densify(w.s).err, 'danach ist das Netz dicht'); C.improveRoad(z); C.improveRoad(z); const y = C.densify(z); ok(Object.values(y.s.road).every(l => l === 3) && y.cost === w.cost / 4 * 19, 'Neue Stücke bekommen den Belag des Netzes');
}
{ // Straßen von zwei Seiten an einen Hof hängen danach zusammen
  const s = rich(), m = s.buildings[0]; wood(s); const a = C.build(s, 'forst', 8, 14), b = C.build(s, 'saege', 19, 12); C.link(s, a, m, 0, -1, true); C.link(s, b, m, 0, -1, true); ok(new Set(Object.values(C.net(s).part)).size === 1, 'Ein gemeinsames Netz am Verkaufshof'); run(s, 60); ok(got(s, 'brett') > 3, 'Holz kommt am Hof vorbei zum Sägewerk');
}
{ // Weideinsel und Textil
  const s = rich(), m = s.buildings[0]; s.money = 1e6; ok(!C.buyIsle(s, 4) && C.buyIsle(s, 2) && C.buyIsle(s, 4), 'Weideinsel erst nach der Waldinsel'); ok(C.canPlace(s, 'weide', 12, 18) === 'Geht nur auf der Weideinsel', 'Schafweide nur dort'); const w = spots(s, 'weide'); ok(w.length > 20 && w.every(q => C.isleOf(...q) === 4), w.length + ' Plätze für Weiden');
  const on = (t, x0, y0) => C.build(s, t, ...spots(s, t).sort((a, b) => Math.hypot(a[0] - x0, a[1] - y0) - Math.hypot(b[0] - x0, b[1] - y0))[0]), a = on('weide', -13, 38), b = on('weide', -9, 41); C.connect(s, a, m); wood(s); s.sold.wolle = 20; s.sold.stoff = 20; const sp = on('spinnerei', -11, 33), sn = on('schneiderei', -8, 34), po = on('polsterei', -14, 34), f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 12, 16), t = C.build(s, 'werkstatt', 16, 16);
  for (const q of s.routes.slice()) C.removeRoute(s, q.id); for (const q of [f, g, t, sp, sn, po, a, b]) ok(C.link(s, q, m, 0, -1, true), q.type + ' erreicht den Hof über die Dämme'); s.goal = C.GOALS.length; run(s, 420); ok(got(s, 'kleidung') > 3 && got(s, 'sofa') > 3, 'Textilkette läuft: ' + got(s, 'kleidung') + ' Kleidung, ' + got(s, 'sofa') + ' Sofas');
  let bad = 0, n = 0; for (const q of spots(s, 'hafen')) { n++; const r = C.shipRoute({ x: q[0], y: q[1] }); for (const [x, z] of r.pts.slice(1)) if (C.sea(x, z) < 1.4) bad++; } ok(n > 40 && !bad, 'Schiffsweg frei von ' + n + ' Plätzen, auch an der Weideinsel');
}
{ // Materialfluss je Gebäude und für die Insel
  const s = rich(), m = s.buildings[0]; wood(s); s.goal = C.GOALS.length; s.prio = false; const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 16, 20); line(s, 12, 14, 12, 20); C.layStub(s, f, C.idx(12, 17)); C.layStub(s, g); C.layStub(s, m); run(s, 90);
  const v = C.flowView(s, { id: g.id }), a = C.flowView(s), h = C.flowView(s, { k: 'holz' }); ok(v.get.holz > 5 && v.give.brett > 5 && Math.abs(v.get.holz - v.give.brett) < 6 && v.ends[f.id].out.holz && v.ends[1].in.brett, 'Fluss am Sägewerk: ' + Math.round(v.get.holz) + ' Holz hin, ' + Math.round(v.give.brett) + ' Bretter weg je Minute');
  ok([...a.cells.values()].some(e => e[0]) && [...a.cells.values()].some(e => e[1]) && ![...h.cells.values()].some(e => e[1]) && !h.ends[1], 'Karte trennt Fabrik und Verkauf, Filter zeigt nur Holz'); const q = C.load(C.save(s)); ok(C.flowView(q).cells.size > 0, 'Fluss ist nach dem Laden gleich da');
}
{ // Stufen 6 bis 15
  const s = rich(); s.money = 1e9; wood(s); const g = C.build(s, 'saege', 12, 16), d = C.build(s, 'drohne', 16, 16); const at = []; for (const lv of [0, 8, 12, 16, 20, 25, 27, 29, 32, 35, 38]) { s.stars = 0; for (let i = 0; i < lv; i++) s.stars += 4 + 2 * i; ok(C.rank(s).lvl === lv, 'Ansehen ' + lv); while (C.improve(s, g.id)); while (C.improve(s, d.id)); at.push(g.lv); } ok(at.join() === '5,6,7,8,9,10,11,12,13,14,15' && C.upCost(g) === 0 && d.lv === 15, 'Stufen nach Ansehen: ' + at.join(', '));
  s.goal = C.GOALS.length; s.prio = false; const m = s.buildings[0]; g.inb.holz = 1e6; let n = 0; for (let i = 0; i < 1200; i++) { C.step(s, .05); n += g.out; g.out = 0; } ok(n > 510 && n < 600, 'Stufe 15 sägt ' + n + ' Bretter in der Minute'); run(s, 1); const q = C.load(C.save(s)); ok(q.buildings.find(b => b.id === g.id).lv === 15, 'gespeichert');
}
{ // Lagerhaus: sammelt für Aufträge, hält Vorrat, hilft aus
  const s = rich(), m = s.buildings[0]; wood(s); s.seed = 6; s.money = 1e6; s.goal = C.GOALS.length; s.sold.brett = 99; const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 16, 20), l = C.build(s, 'lager', 9, 20); const f2 = C.build(s, 'forst', 8, 12); line(s, 12, 14, 12, 20); C.layStub(s, f, C.idx(12, 17)); C.layStub(s, f2); C.layStub(s, g); C.layStub(s, l); C.layStub(s, m); for (let i = 0; i < 4; i++) C.improve(s, f2.id); s.prio = false; s.sold.brett = 0; s.orders = []; for (let i = 0; i < 3; i++) C.improve(s, f.id); run(s, 150);
  const h = C.goodsOf(l).holz || 0; ok(h >= 20, 'Vorrat füllt sich von selbst: ' + h + ' Holz'); ok(C.setReserve(s, l, 'holz', 1) === 50 && C.reserveOf(s, l, 'holz') === 50, 'Vorrat einstellbar'); C.removeBuilding(s, f.id); C.removeBuilding(s, f2.id); run(s, 60); ok((C.goodsOf(l).holz || 0) < h && got(s, 'brett') + s.stock.brett + (C.goodsOf(l).brett || 0) > 5, 'Bei Engpass gibt das Lager Holz an die Säge: noch ' + (C.goodsOf(l).holz || 0));
  C.goodsOf(l).brett = 20; if (l.item === 'brett') l.out = 20; s.prio = true; s.orders = [{ who: 'k', text: '', items: { brett: 15 }, have: { brett: 0 }, stars: 1, reward: 100 }]; s.act = 0; s.stock.brett = 0; const d = s.done; run(s, 5); ok(s.done === d + 1, 'Kunden holen Auftragsware direkt aus dem Lagerhaus'); const o = JSON.parse(C.save(s)), q = o.buildings.find(b => b.type === 'lager'); delete q.come; delete q.min; q.item = 'holz'; q.out = 25; const z = C.load(JSON.stringify(o)); run(z, 5); ok(C.storeSum(C.byId(z, l.id)) > 0, 'Alter Lagerbestand bleibt erhalten');
}
{ // Spielstand übertragen
  const s = rich(); C.build(s, 'forst', ...best(s, 'forst')); s.orders = [{ who: '<img src=x>', text: '', items: { holz: 1 }, have: { holz: 0 }, stars: 1, reward: 1 }]; const r = C.readSave(C.save(s)); ok(r.s && r.s.buildings.length === 2 && r.s.money === s.money && !/[<>]/.test(r.s.orders[0].who), 'Gesicherter Stand kommt heil an, ohne HTML'); ok(['', 'x', '{}', '[]', 'null', '{"v":2,"buildings":[],"routes":[]}'].every(t => C.readSave(t).err), 'Unsinn wird abgelehnt'); const o = JSON.parse(C.save(s)); ok(/neueren/.test(C.readSave(JSON.stringify({ ...o, gv: 999 })).err), 'neuere Version wird erkannt'); ok(C.readSave(JSON.stringify({ ...o, buildings: [...o.buildings, { type: 'gibtsnicht', x: 1, y: 1 }] })).err, 'unbekannte Gebäude werden abgelehnt');
}
{ // Hochbahnnetz mit Umsteigen
  const s = rich(), m = s.buildings[0]; s.money = 1e8; s.goal = C.GOALS.length; s.prio = false; for (const k of [1, 2, 3, 4, 5]) C.buyIsle(s, k); s.sold.stahl = 99; s.sold.brett = 99; s.sold.wolle = 99; const mid = k => k ? [C.ISLES[k].x + 13, C.ISLES[k].z + 13] : [14, 18], at = (t, k, dx = 0) => { const [x, y] = mid(k), l = spots(s, t).filter(q => C.isleOf(...q) === k).sort((a, b) => Math.hypot(a[0] - x - dx, a[1] - y) - Math.hypot(b[0] - x - dx, b[1] - y)); return l.length ? C.build(s, t, ...l[0]) : null; };
  const st = [4, 1, 0, 3, 5, 2].map(k => at('bahnhof', k)), T = C.timetable(s).time; ok(st.every(b => b && C.lineOf(s, b)) && st.every(a => st.every(b => T[a.id][b.id] !== undefined)), 'Sechs Bahnhöfe, alle verbunden mit ' + s.rails.length + ' Strecken');
  const w = at('weide', 4, 4), sp = at('spinnerei', 0, 4); for (let i = 0; i < 3; i++) C.improve(s, w.id); C.layPath(s, w, st[0]); C.layPath(s, sp, st[2]); s.rails = s.rails.filter(l => !(l.from === st[0].id && l.to === st[2].id) && !(l.to === st[0].id && l.from === st[2].id)); ok(C.timetable(s).time[st[0].id][st[2].id] !== undefined, 'ohne direkte Strecke bleibt der Umweg'); run(s, 200); ok(got(s, 'stoff') > 0 || sp.out > 0 || sp.busy, 'Wolle erreicht mit Umsteigen die Spinnerei ohne Straße: ' + s.railed + ' Fahrten');
  const z = C.load(C.save(s)); run(z, 20); ok(z.rails.length === s.rails.length, 'Netz übersteht Speichern');
}
{ // Brücke mit Gebäude vor der Auffahrt
  const s = rich(); s.money = 1e7; for (const k of [1, 2, 3, 4, 5]) C.buyIsle(s, k); const L = C.LINKS[1], y = C.rowOf(L.cells[0]), x = C.colOf(L.cells[0]) - 2; const f = C.build(s, 'saege', x, y); line(s, x - 3, y - 3, x - 3, y + 4); ok(f && C.buyLink(s, 1), 'Sägewerk steht vor der Auffahrt'); const e = C.linkEnds(s, 1)[0]; ok(!e.open && e.block === f.id, 'Hindernis wird erkannt'); const mv = C.tryMove(s, f.id, x - 5, y); ok(mv.s && C.linkEnds(mv.s, 1)[0].open, 'Nach dem Versetzen schließt sich die Brücke von selbst an');
}
{ // Güterzug
  const s = rich(), m = s.buildings[0]; s.money = 1e7; s.goal = C.GOALS.length; s.prio = false; for (const k of [1, 2]) C.buyIsle(s, k); s.sold.stahl = 99; s.sold.brett = 99;
  const on = (t, k, i) => { const l = spots(s, t).filter(q => C.isleOf(...q) === k && Math.hypot(q[0] - C.ISLES[2].x - 13, q[1] - C.ISLES[2].z - 13) < (k ? 6 : 99)); return C.build(s, t, ...l[Math.floor(l.length * i)]); }, f = [on('forst', 2, .2), on('forst', 2, .8)], g = C.build(s, 'saege', 12, 16), h = C.build(s, 'saege', 12, 20); for (const q of f) for (let i = 0; i < 4; i++) C.improve(s, q.id);
  const a = on('bahnhof', 2, .5); ok(a && !s.rails.length && !C.canPlace(s, 'bahnhof', 16, 16) && spots(s, 'bahnhof').every(q => Math.max(Math.abs(q[0] - a.x), Math.abs(q[1] - a.y)) >= 6), 'Bahnhöfe halten Abstand'); const b = C.build(s, 'bahnhof', 16, 16); ok(s.rails.length === 1 && s.rails[0].way.length > 10, 'Strecke mit ' + (s.rails[0] && s.rails[0].way.length) + ' Feldern'); const rc = [...C.railCells(s)][5]; ok(C.canPlace(s, 'saege', C.colOf(rc), C.rowOf(rc)) !== null && !s.trees.includes(rc), 'Strecke bleibt frei');
  for (const q of f) C.link(s, q, a, 0, -1, true) || C.layPath(s, q, a); for (const q of [g, h, m]) C.layStub(s, q); for (const q of [g, h, m]) C.layPath(s, b, q); for (const q of [f[0], f[1]]) C.layPath(s, q, a);
  const all = () => ['holz'].reduce((n, k) => n + s.stock[k] + s.sold[k] + (a.stock[k] || 0) + (b.item === k ? b.out : b.come[k] || 0) + (s.rails[0].load[k] || 0), 0); run(s, 150); ok(s.railed > 30 && (g.use > 0.1 || h.use > 0.1) && got(s, 'brett') > 10, 'Zug brachte ' + s.railed + ' Waren, ' + got(s, 'brett') + ' Bretter'); 
  const q = C.load(C.save(s)); run(q, 40); ok(q.railed > s.railed && q.rails.length === 1, 'speichern und laden'); const mv = C.tryMove(q, b.id, 18, 20); ok(mv.err || mv.s.rails.length === 1, 'Bahnhof lässt sich versetzen: ' + (mv.err || 'neue Strecke')); C.removeBuilding(q, a.id); run(q, 20); ok(!q.rails.length && Object.values(q.stock).every(x => x >= 0 && Number.isFinite(x)), 'Abriss räumt die Strecke ab');
}
{ // Hochbrücken zwischen Außeninseln
  const s = rich(), m = s.buildings[0]; s.money = 1e6; ok(C.LINKS.every(L => L.cells.length > 10 && L.x1 - L.x0 >= 6), 'Spannweiten ' + C.LINKS.map(L => L.x1 - L.x0)); ok(!C.buyLink(s, 0), 'erst mit beiden Inseln'); for (const k of [1, 2, 3, 4, 5]) C.buyIsle(s, k); const w = (t, k) => C.build(s, t, ...spots(s, t).filter(q => C.isleOf(...q) === k)[8]); s.sold.brett = 99; s.sold.moebel = 99; s.sold.wolle = 99; const a = w('weide', 4), b = w('spinnerei', 1); ok(a && b && C.link(s, b, m, 0, -1, true), 'Spinnerei auf der Weiten Ebene'); line(s, C.colOf(C.LINKS[0].cells[0]) - 6, 36, C.colOf(C.LINKS[0].cells[0]) - 6, 38);
  const v = s.money; ok(C.buyLink(s, 0) && v - s.money === 80000 && !C.buyLink(s, 0), 'Westbrücke gekauft'); C.layStub(s, a); const n = C.net(s), p = q => new Set(n.gates.get(q.id).map(g => n.part[g.c])); ok(n.gates.has(a.id) && [...p(a)].some(x => p(b).has(x)), 'Beide Inseln hängen zusammen, ohne die Hauptinsel'); s.goal = C.GOALS.length; run(s, 90); ok(got(s, 'stoff') > 2 || b.busy, 'Wolle fährt über die Brücke'); ok(C.rise(C.LINKS[0].x0, 25) === 0 && C.rise((C.LINKS[0].x0 + C.LINKS[0].x1) / 2, 25) > 1.2 && C.rise(0, 0) === 0, 'Bogen'); ok(C.canPlace(s, 'saege', C.colOf(C.LINKS[0].cells[4]), 38) === 'Hier ist Wasser', 'keine Gebäude auf der Brücke');
  let bad = 0, k = 0; for (const q of spots(s, 'hafen')) { k++; const r = C.shipRoute({ x: q[0], y: q[1] }); for (const [x, z] of r.pts.slice(1)) if (C.sea(x, z) < 1.4 || (z > 23.5 && z < 26.5 && C.LINKS.some(L => x > L.x0 && x < L.x1) && C.rise(x, 25) < 1)) bad++; } ok(k > 40 && !bad, 'Schiffe fahren unter der Mitte durch: ' + bad);
}
{ // Hauptstraße
  const s = rich(), m = s.buildings[0]; wood(s); s.money = 1e6; s.goal = C.GOALS.length; s.prio = false; const l = line(s, 8, 15, 18, 15), v = s.money, p = C.planWide(s, l); ok(p.len === 11 && p.fresh.length === 11, 'Elf Felder, elf neue daneben: ' + p.len); ok(C.applyWide(s, p) && v - s.money === p.cost && p.cost === 11 * 60 + 11 * 64, 'kostet ' + p.cost);
  const w = C.net(s).wide, D = C.DIRS; ok(p.all.every(c => { const d = w[c], q = C.idx(C.colOf(c) + D[(d + 3) % 4][0], C.rowOf(c) + D[(d + 3) % 4][1]); return d < 4 && w[q] === (d + 2) % 4; }), 'Gegenspur liegt immer links'); ok(C.roadPiece(s, l[3]).length === 22, 'Stück umfasst beide Fahrbahnen'); ok(!C.planWide(s, Object.keys(s.road).map(Number)).all.length, 'nicht noch breiter');
  const q = C.load(C.save(s)); ok(Object.keys(C.net(q).wide).length === 22, 'gespeichert'); const x = s.money, back = C.removeRoad(s, l); ok(back === 11 * 64 + 11 * 45 && s.money === x + back && Object.values(s.road).every(z => z === 3), 'Abriss einer Seite: Rest wird Asphalt');
}
{ // Kurven der Hauptstraße
  const s = rich(); wood(s); s.trees = []; s.money = 1e6; const l = line(s, 8, 15, 15, 15).concat(line(s, 15, 16, 15, 21)), p = C.planWide(s, l, 3); C.applyWide(s, p); const n = C.net(s), B = Object.keys(n.bend); ok(B.length === 4, 'Eine Kurve aus vier Feldern: ' + B.length); const k = n.bend[B[0]]; ok(B.every(c => n.bend[c] === k) && Object.keys(n.wide).length === p.all.length, 'alle Felder gültig');
  const old = C.load(C.save(s)), c = B.map(Number).sort((a, b) => Math.hypot(C.colOf(b) - 13.5 - k.x, C.rowOf(b) - 13.5 - k.z) - Math.hypot(C.colOf(a) - 13.5 - k.x, C.rowOf(a) - 13.5 - k.z))[0]; ok(old.wide[c] === 4, 'Außenecke ist dabei'); delete old.road[c]; delete old.wide[c]; const v = old.money, q = C.load(C.save(old)); ok(!Object.keys(C.net(q).bend).length, 'ohne Ecke keine Kurve'); C.mendCorners(q); ok(Object.keys(C.net(q).bend).length === 4 && q.money === v, 'Fehlende Ecke wird kostenlos ergänzt');
}
{ // Umkreis wächst, Bahn zweigleisig
  const r = (type, lv) => C.reachOf({ type, lv }); ok(r('forst', 1) === 4.8 && r('forst', 10) === 7.5 && r('foerster', 1) === 3.6 && r('foerster', 10) === 6.3 && r('drohne', 1) === 9.5 && r('drohne', 10) === 14, 'Umkreis wächst mit der Stufe'); const s = rich(); s.trees = []; for (let i = 0; i < 6; i++) s.trees.push(C.idx(14 + i % 3, 20 + (i > 2 ? 1 : 0))); ok(C.forestAt(s, 'forst', 9, 20, 1) < C.forestAt(s, 'forst', 9, 20, 8), 'Holzfäller auf Stufe 8 erreicht mehr Bäume');
  const l = { a: C.idx(5, 10), way: [], b: C.idx(14, 13) }; for (let x = 6; x <= 14; x++) l.way.push(C.idx(x, 10)); l.way.push(C.idx(14, 11), C.idx(14, 12)); l.tun = l.way.length + 1; const H = C.railHalf(l), P = []; for (let u = 0; u <= 2 * H; u += .02) P.push(C.railPoint(l, u)); let jump = 0, rev = 0; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1]; jump = Math.max(jump, Math.hypot(dx, dz)); if (dx * P[i][3] + dz * P[i][4] < 0) rev++; } ok(jump < .06 && !rev, 'Umlauf ohne Sprung, Zug fährt nur vorwärts: ' + jump.toFixed(3) + ', ' + rev);
}
{ // Gleise kreuzen auf verschiedener Höhe
  const s = rich(), w1 = [], w2 = []; for (let i = 0; i < 13; i++) { w1.push(C.idx(5 + i, 12)); w2.push(C.idx(11, 6 + i)); } s.rails = [{ id: 1, way: w1 }, { id: 2, way: w2 }]; const h = C.railLift(s); ok(h[1].every(v => v === 0) && h[2][6] >= .6 && h[2][0] < .3 && h[2].every((v, i) => !i || Math.abs(v - h[2][i - 1]) < .45), 'Zweite Strecke führt über die erste: ' + h[2].map(v => v.toFixed(1)).join(' '));
}
{ // Erdöl
  ok(C.fame(20).toFixed(2) === '0.60' && C.fame(23).toFixed(2) === '0.63' && C.fame(0) === 0, 'Preise steigen über Ansehen 20 hinaus'); const s = rich(); s.money = 1e8; for (const k of [1, 2, 3, 4, 5]) C.buyIsle(s, k); s.sold.radio = 30; s.sold.stahl = 60; s.trees = [];
  const spots = []; for (let y = C.LO; y < C.HI; y++) for (let x = C.LO; x < C.HI; x++) if (!C.canPlace(s, 'bohrinsel', x, y)) spots.push([x, y]); const on = new Set(spots.map(q => C.isleOf(...q))); ok(spots.length > 60 && on.size === 6, spots.length + ' Plätze für Bohrinseln auf ' + on.size + ' Inseln');
  let port = null; for (let y = C.LO; y < C.HI && !port; y++) for (let x = C.LO; x < C.HI && !port; x++) if (!C.canPlace(s, 'hafen', x, y)) port = C.build(s, 'hafen', x, y); const r = []; for (const q of spots) if (r.length < 4 && !C.canPlace(s, 'bohrinsel', ...q)) r.push(C.build(s, 'bohrinsel', ...q)); ok(r.length === 4 && r.every(b => { const p = C.rigAt(b.x, b.y, b.rig); return C.sea(...p) >= 1.6 && !C.inLane(p, port) && r.every(q => q === b || Math.hypot(p[0] - C.rigAt(q.x, q.y, q.rig)[0], p[1] - C.rigAt(q.x, q.y, q.rig)[1]) >= 3.4); }), 'Bohrinseln stehen frei, nicht in der Fahrrinne'); const q = C.load(C.save(s)); ok(q.buildings.filter(b => b.rig).length === 4, 'gespeichert');
  const far = spots.find(p => !C.canPlace(s, 'bohrinsel', ...p)), mv = C.tryMove(s, r[0].id, ...far); ok(mv.s && C.byId(mv.s, r[0].id).rig && C.byId(mv.s, r[0].id).x === far[0], 'Bohrinsel lässt sich verschieben'); run(s, 30); ok(r[0].out > 0, 'fördert Öl');
}
{ // Erdölkette auf der Weiten Ebene
  const s = rich(); s.money = 1e8; C.buyIsle(s, 1); s.trees = []; s.prio = false; s.goal = C.GOALS.length; const T = ['raffinerie', 'gummiwerk', 'spielwerk', 'reifenwerk', 'tvwerk'], b = T.map((t, i) => C.build(s, t, 8 + (i % 3) * 3, 36 + (i > 2 ? 4 : 0))); ok(b.every(Boolean), 'fünf Fabriken stehen'); for (let i = 0; i < 60 * 20; i++) { b[0].inb.oel = b[1].inb.oel = 4; b[2].inb.kunststoff = b[4].inb.kunststoff = 4; b[3].inb.gummi = 4; b[3].inb.stahl = b[4].inb.glas = 4; b[4].inb.kabel = 4; for (const q of b) { q.made = (q.made || 0) + q.out; q.out = 0; } C.step(s, .05); } ok(b.map(q => q.made).join() === '15,15,12,12,8' || b.every(q => q.made >= 7), 'je Minute: ' + b.map(q => q.made + ' ' + C.TYPES[q.type].out).join(', '));
}
{ // Band zum Hof bringt nur Überschuss
  const s = rich(), m = s.buildings[0]; s.money = 1e7; s.goal = C.GOALS.length; s.prio = false; s.trees = []; for (let y = 9; y < 24; y++) for (let x = 3; x < 8; x++) s.trees.push(C.idx(x, y)); s.stock.erz = 3000; const e = s.money; run(s, 200); ok(s.stock.erz < 700 && s.money > e, 'Großhändler räumt den Hof: noch ' + s.stock.erz + ' Erz');
  const f = C.build(s, 'forst', 8, 16); C.link(s, f, m); const g = C.build(s, 'saege', 16, 20); C.layPath(s, f, g); g.inb.holz = 4; ok(C.onRoad(s, f), 'Holzfäller hat Band und Straße'); s.stock.holz = 0; for (let i = 0; i < 4; i++) C.improve(s, f.id); s.fleet = []; run(s, 300); ok(s.stock.holz <= 135&& g.out > 3, 'Säge zuerst, der Hof nimmt über das Band höchstens 120 je Ware: ' + s.stock.holz);
}
{ // Eingekesselt: Platz für die Straße schaffen
  const s = rich(); s.money = 1e6; C.buyIsle(s, 5); s.isles = [3, 5]; s.trees = []; s.sold.oel = s.sold.radio = 99; const r = C.build(s, 'raffinerie', 37, 43), b = C.build(s, 'bohrinsel', 40, 44); s.trees.push(C.idx(39, 44)); s.trees = []; ok(r && b && [[39, 44], [37, 42], [38, 42]].every(q => C.build(s, 'beet', ...q)), 'Blumenbeet verstellt die Lücke'); C.layCells(s, [[43, 41], [43, 42], [42, 43], [43, 43], [42, 44]].map(q => C.idx(...q))); ok(!C.net(s).gates.has(r.id) && C.findStub(s, r).err, 'Raffinerie eingekesselt: ' + C.findStub(s, r).err); const m = C.freeWay(s, r.id); ok(m.s && C.net(m.s).gates.has(r.id) && C.net(m.s).gates.has(b.id) && new Set([r, b].flatMap(q => C.net(m.s).gates.get(q.id).map(g => C.net(m.s).part[g.c]))).size === 1, 'Nach dem Verrücken sind beide angeschlossen: ' + (m.err || C.TYPES[C.byId(m.s, m.moved).type].name + ' rückt'));
}
{ // Zug lädt reihum: kleine Mengen bleiben neben großen nicht liegen
  const s = rich(), id = [901, 902]; s.buildings.push(...id.map((i, n) => ({ id: i, type: 'bahnhof', x: 8 + n * 9, y: 16, lv: 1, paid: 0, inb: {}, out: 0, p: 0, stock: {}, come: {}, rr: 0 }))); const way = [11, 12, 13, 14, 15, 16].map(x => C.idx(x, 16));
  s.rails = [{ id: 903, from: 901, to: 902, a: C.idx(10, 16), b: C.idx(17, 16), way, cells: way, over: way.map(() => 0), tun: 7, d: 0, mode: 'steht', end: 0, t: 0, n: 0, load: {}, key: 'x' }]; const A = C.byId(s, 901); A.stock = { '902|holz': 900, '902|kunststoff': 5 };
  for (let i = 0; i < 40; i++) C.railStep(s, .05); const l = s.rails[0].load; ok(l['902|kunststoff'] === 5 && l['902|holz'] > 5, 'Zug nimmt die kleine Menge mit: ' + JSON.stringify(l));
}
{ // Zuglänge und eigene Strecken, geprüft an der großen Fabrik mit drei Bahnhöfen
  const s = rich(); s.money = 5e6; for (const i of [1, 2, 3]) C.buyIsle(s, i); s.trees = []; s.sold.stahl = 99; s.goal = C.GOALS.length; const put = k => { for (let y = C.LO; y < C.HI; y++) for (let x = C.LO; x < C.HI; x++) if (C.isleOf(x, y) === k && !C.canPlace(s, 'bahnhof', x, y)) return C.build(s, 'bahnhof', x, y); }, B = [0, 1, 2].map(put); C.pairStations(s);
  ok(B.every(Boolean) && s.rails.length >= 2, 'Drei Bahnhöfe, ' + s.rails.length + ' Strecken'); const l = s.rails[0], c0 = C.railCap(s, l), m0 = s.money; ok(C.growTrain(s, l) && C.railCap(s, l) === Math.round(c0 * 1.6) && s.money === m0 - 120000, 'Längerer Zug: ' + c0 + ' ➜ ' + C.railCap(s, l));
  ok(C.railCap(C.load(C.save(s)), l) === C.railCap(s, l), 'Zuglänge bleibt nach dem Laden'); const has = (z, a, b) => z.rails.some(l => [a, b].includes(l.from) && [a, b].includes(l.to)); let gap = null; for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) if (!has(s, B[a].id, B[b].id)) gap = [B[a].id, B[b].id];
  if (gap) { const p = C.planLine(s, ...gap); ok(p.s && has(p.s, ...gap) && p.cost > 40000, 'Eigene Strecke: ' + (p.err || p.cost)); const n = p.s.rails.find(l => gap.includes(l.from) && gap.includes(l.to)), d = C.dropLine(p.s, n.id); ok(d.s && !has(d.s, ...gap) && d.s.money === s.money, 'Stilllegen erstattet alles: ' + (d.err || 'ja')); ok(C.dropLine(s, l.id).err, 'Letzte Verbindung lässt sich nicht stilllegen'); }
  else { const d = C.dropLine(s, l.id); ok(d.s && d.s.money === s.money + 120000 && d.s.rails.length === s.rails.length - 1, 'Stilllegen erstattet den Ausbau: ' + (d.err || 'ja')); const p = C.planLine(d.s, l.from, l.to); ok(p.s && has(p.s, l.from, l.to), 'Eigene Strecke: ' + (p.err || p.cost)); }
  const m1 = s.money, paid = Object.entries(s.tracks).filter(([k]) => k.split('-').includes(String(l.from))).reduce((n, q) => n + q[1].paid, 0), b = C.byId(s, l.from).paid; C.removeBuilding(s, l.from); ok(s.money - m1 >= paid + b, 'Abriss eines Bahnhofs erstattet auch die Zuglänge');
}
{ // Strom: Windräder an Land und im Meer, Biokraftwerk, schnellere Fabriken
  const s = rich(); s.money = 1e6; s.trees = []; s.goal = 0; const g = C.build(s, 'saege', 16, 20), w0 = C.work(s, g); ok(C.gridOf(s).part === 0 && C.gridOf(s).need > 0, 'Ohne Strom läuft alles wie bisher'); s.time += 2; const a = C.build(s, 'windrad', 12, 18); s.time += 2; ok(a && C.gridOf(s).part === 1 && Math.abs(C.work(s, g) / w0 - 1.4) < .001, 'Ein Windrad versorgt ein Sägewerk: ' + (C.work(s, g) / w0).toFixed(2));
  const wet = []; for (let y = C.LO; y < C.HI; y++) for (let x = C.LO; x < C.HI; x++) if (C.terrain(x, y) === 'wasser' && !C.canPlace(s, 'windrad', x, y)) wet.push([x, y]); ok(wet.length > 60, 'Plätze im flachen Wasser: ' + wet.length); const b = C.build(s, 'windrad', ...wet[0]); ok(b && C.wattOf(b) === 5 && C.canPlace(s, 'windrad', wet[0][0] + 1, wet[0][1]), 'Im Meer 5 MW, mit Abstand'); ok(C.canPlace(s, 'saege', ...wet[1]), 'Andere Gebäude bleiben an Land');
  const p = C.build(s, 'biowerk', 8, 14); line(s, 8, 16, 12, 16); C.step(s, .05); ok(C.status(s, p) === 'wartet:weizen' && C.wattOf(p) > 20, 'Biokraftwerk wartet auf Weizen'); p.inb.weizen = 6; run(s, 8); ok(p.use > .5 && p.inb.weizen <= 2, 'verbrennt Weizen: ' + p.inb.weizen + ' übrig'); const c = C.load(C.save(s)); ok(c.buildings.filter(q => q.type === 'windrad').length === 2, 'Windräder bleiben nach dem Laden'); const m = s.money; C.improve(s, b.id); ok(b.lv === 2, 'Windrad ausbaubar'); C.removeBuilding(s, b.id); ok(s.money > m, 'Abriss erstattet Bau und Ausbau');
}
{ // Papier und Druck: vom Stroh bis zum Brettspiel
  const s = rich(); s.money = 1e7; s.trees = []; s.goal = C.GOALS.length; s.prio = false; s.sold.radio = 99; s.sold.papier = s.sold.karton = 99; const m = s.buildings[0], T = ['papierwerk', 'kartonwerk', 'druckerei', 'spieleverlag'], l = T.map((k, i) => C.build(s, k, 8 + i * 3, 14)); ok(l.every(Boolean), 'Vier Papierfabriken stehen'); line(s, 8, 16, 18, 16); C.layStub(s, m); for (const b of l) C.layStub(s, b);
  for (let i = 0; i < 240; i++) { l[0].inb.weizen = 6; l[2].inb.stoff = 6; l[3].inb.spielzeug = 6; run(s, 1); } ok(['buch', 'brettspiel'].every(k => s.sold[k] + s.stock[k] > 5), 'je vier Minuten: ' + ['papier', 'karton', 'buch', 'brettspiel'].map(k => got(s, k) + ' ' + k).join(', '));
  ok(['papier', 'karton', 'buch', 'brettspiel'].every(k => C.load(C.save(s)).stock[k] >= 0), 'neue Waren bleiben gespeichert'); const o = JSON.parse(C.save(s)); for (const k of ['papier', 'karton', 'buch', 'brettspiel']) { delete o.stock[k]; delete o.sold[k]; } o.buildings = o.buildings.filter(b => !T.includes(b.type)); const c = C.load(JSON.stringify(o)); ok(c.stock.papier === 0 && c.sold.buch === 0, 'Alter Spielstand bekommt die neuen Waren');
}
{ // Förderbänder automatisch: Karrenverkehr zwischen Holzfäller und Säge wird ein Band
  const s = rich(), m = s.buildings[0]; wood(s); s.money = 1e5; s.goal = C.GOALS.length; s.prio = false; ok(C.planBelts(s).err, 'Ohne Verkehr kein Vorschlag');
  const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 16, 20); line(s, 12, 14, 12, 20); C.layStub(s, f, C.idx(12, 17)); C.layStub(s, g); C.layStub(s, m); f.lv = g.lv = 5; run(s, 150); const r0 = Object.keys(s.road).length, p = C.planBelts(s), b = p.s && p.routes.find(r => r.from === f.id && r.to === g.id); ok(b && p.cost > 0 && p.s.money === s.money - p.cost && !s.routes.length && Object.keys(p.s.road).length === r0, 'Vorschlag: ' + (p.err || p.count + ' Band, ' + p.trips + ' Fahrten, ' + p.cost + ' Münzen')); run(p.s, 60); ok(p.s.routes.some(r => r.flow > 0), 'Das Band läuft');
  // Hochband: Straße darunter bleibt offen, Hochbänder kreuzen sich, Umzug nimmt es mit
  const h = rich(); h.money = 1e6; wood(h); const A = C.build(h, 'forst', 8, 16), B = C.build(h, 'saege', 16, 20); for (let y = 14; y < 22; y++) line(h, 11, y, 14, y); h.trees = []; const links = o => o.filter(q => q && q.road).map(q => q.link).join(), l0 = links(C.occupancy(h)), q = C.link(h, A, B, 0, -1, false, true), o = C.occupancy(h);
  ok(q && q.high && links(o) === l0 && q.cells.some(c => o[c].road && o[c].high) && C.routePoint(q, 2)[2] === C.HIGH_H, 'Hochband über der Straße, Kreuzungen darunter bleiben verbunden'); ok(q && C.canPlace(h, 'beet', C.colOf(q.cells[0]), C.rowOf(q.cells[0])), 'Unter dem Hochband wird nicht gebaut');
  const c = C.load(C.save(h)); ok(c.routes[0].high, 'Hochband bleibt nach dem Laden'); const v = C.tryMove(h, B.id, 17, 20); ok(v.s && v.s.routes.some(r => r.high), 'Umzug nimmt das Hochband mit: ' + (v.err || 'ja')); const m0 = h.money; C.removeRoute(h, q.id); ok(h.money - m0 === q.cells.length * 12 && !C.occupancy(h).some(q => q && q.high), 'Abriss erstattet voll');
}
{ // Fremde Spielstände
  const s = rich(), q = JSON.parse(C.save(s)); q.buildings.push({ ...q.buildings[0], id: 99, type: 'raumhafen' }); ok(C.readSave(JSON.stringify(q)).err.includes('neueren Version'), 'Unbekanntes Gebäude heißt: neuere Version'); ok(C.readSave(C.save(s)).s, 'eigener Stand lesbar');
}
{ // Plätze tauschen und Straßen ausdünnen
  const s = rich(), m = s.buildings[0]; wood(s); s.trees = s.trees.filter(c => C.colOf(c) < 6); s.money = 1e6; s.goal = C.GOALS.length; s.prio = false; const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 22, 17), w = C.build(s, 'werkstatt', 11, 17); g.lv = 3; const l = line(s, 8, 15, 24, 15); line(s, 13, 16, 14, 16); C.layStub(s, m); C.layStub(s, g); C.layStub(s, w); const dead = line(s, 24, 10, 24, 14); run(s, 260); g.inb.holz = 3; const n0 = Object.keys(s.road).length;
  const p = C.swapPair(s, g.id, w.id), a = p.s && C.byId(p.s, g.id), b = p.s && C.byId(p.s, w.id); ok(p.s && a.x === 11 && b.x === 22 && a.lv === 3 && a.inb.holz === 3 && Object.keys(p.s.road).length === n0 && [a, b].every(q => C.net(p.s).gates.has(q.id)), 'Tausch: Stufe und Vorrat ziehen mit, Straßen bleiben'); ok(C.swapPair(s, g.id, m.id).err && g.x === 22, 'Verkaufshof tauscht nicht');
  const q = C.planSwaps(s); ok(q.s && q.gain > .1 && q.pairs.length >= 1, 'Vorschlag macht Wege kürzer: ' + (q.err || Math.round(q.gain * 100) + ' %')); const t = C.thinRoads(s), G = z => [...C.net(z).gates.keys()].sort().join(); ok(t.s && t.n >= 5 && dead.every(c => !t.s.road[c]) && G(t.s) === G(s), 'Leere Straße verschwindet: ' + (t.err || t.n + ' Felder')); run(t.s, 60); run(q.s, 60); ok(t.s.sold.brett > s.sold.brett - 5 && q.s.earned >= s.earned, 'Betrieb läuft weiter');
}
{ // Industrieinsel
  const s = rich(); s.money = 1e7; ok(!C.buyIsle(s, 6) && C.buyIsle(s, 2), 'erst nach der Waldinsel'); s.trees = s.trees.filter(c => C.isleOf(C.colOf(c), C.rowOf(c)) !== 2); line(s, -8, 16, -4, 16); const f = C.build(s, 'saege', -8, 17), v = s.money; ok(C.buyIsle(s, 6) && s.money === v - 1500000, 'gekauft'); const b = s.buildings.find(b => b.type === 'bahnhof'), n = C.net(s); ok(b && C.isleOf(b.x, b.y) === 6 && b.paid === 0 && n.gates.has(b.id) && n.part[n.gates.get(b.id)[0].c] === n.part[n.gates.get(f.id)[0].c], 'Bahnhof und Straße sind schon da');
  let land = 0; for (let y = C.LO; y < C.HI; y++) for (let x = C.LO; x < C.HI; x++) if (C.isleOf(x, y) === 6 && C.terrain(x, y) === 'wiese') land++; ok(land > 330, 'Bauland: ' + land + ' Felder'); const q = C.load(C.save(s)); ok(q.isles.includes(6), 'gespeichert');
}
{ // Labor, Großprojekte, Stadt
  const s = rich(), I = Object.keys(C.ITEMS); s.money = 1e9; C.buyIsle(s, 1); s.trees = []; s.goal = C.GOALS.length; s.prio = false; for (const k of I) s.sold[k] = 0; ok(!C.startLab(s, 'robot'), 'ohne Labor keine Forschung'); s.sold.radio = 100; const l = C.build(s, 'labor', 8, 14); ok(l && C.canPlace(s, 'labor', 18, 14) && C.startLab(s, 'robot') && !C.startLab(s, 'zug2'), 'Labor steht, ein Thema zur Zeit');
  for (const k of ['stahl', 'kabel', 'radio']) s.stock[k] = 1000; const w0 = C.work(s, { type: 'saege', x: 8, y: 20 }), m0 = s.money; run(s, 5); C.stopLab(s); ok(s.stock.stahl + s.sold.stahl + s.fleet.reduce((a, v) => a + (v.load.stahl || 0), 0) >= 999, 'Abbrechen gibt die Ware zurück: ' + s.stock.stahl); C.startLab(s, 'robot'); for (let i = 0; i < 100; i++) { for (const k of ['stahl', 'kabel', 'radio']) s.stock[k] = 200; run(s, 1); } ok(C.know(s, 'robot') === 1 && !s.lab && Math.abs(C.work(s, { type: 'saege', x: 8, y: 20 }) / w0 - 1.1) < .001, 'Roboterarme erforscht, 10 % schneller'); ok(C.labItems(s, 'robot').stahl === 1000, 'zweite Stufe kostet mehr');
  s.sold.lampe = 60; const t = C.build(s, 'leuchtturm', 8, 34); ok(t && !t.done && C.isOpen(s, 'rakete') === false, 'Baustelle Leuchtturm'); let bau = 0; for (let i = 0; i < 200 && !t.done; i++) { for (const k in C.TYPES.leuchtturm.items) s.stock[k] = 100; run(s, 1); bau += s.ev.splice(0).filter(e => e.e === 'bau').length; } ok(t.done && bau === 3, 'Leuchtturm vollendet nach ' + bau + ' Bauabschnitten'); const q = C.load(C.save(s)); ok(q.buildings.find(b => b.type === 'leuchtturm').done && C.know(q, 'robot') === 1, 'gespeichert');
  const p = C.priceOf(s, 'brett'); s.city = { lvl: 0, base: { ...s.sold } }; for (const k in C.CITY[1].items) s.sold[k] += C.CITY[1].items[k]; run(s, 12); ok(s.city.lvl === 1 && C.priceOf(s, 'brett') > p && C.cityHave(s, 'stahl') < 200, 'Stadt wächst zum ' + C.CITY[1].name);
  const f = C.build(s, 'flughafen', 12, 34) || (s.sold.reifen = 50, C.build(s, 'flughafen', 12, 34)); f.done = 1; s.fleet = []; s.stock.radio = 200; const v = s.sold.radio; run(s, 45); ok(s.sold.radio - v >= 140, 'Frachtflugzeug verkauft ' + (s.sold.radio - v)); ok(C.isOpen(s, 'rakete'), 'Rakete ist offen');
}
{ // Zweiter Zug, Recycling, automatische Försterei
  const s = rich(); s.money = 1e8; C.buyIsle(s, 1); s.trees = []; s.sold.stahl = 60; const a = C.build(s, 'bahnhof', 12, 20), b = C.build(s, 'bahnhof', 12, 38), l = s.rails[0]; ok(a && b && l, 'Strecke steht'); s.know = { zug2: 1 }; const key = (A, B) => B.id + '|brett'; let both = 0, crash = 0; for (let i = 0; i < 20 * 120; i++) { a.stock[key(a, b)] = 50; C.step(s, .05); const v = C.trainsOf(s, l); if (v.every(q => q.mode === 'fährt')) { both++; if (v[0].end === v[1].end) crash++; } } ok(both > 200 && !crash && (s.railed || 0) > 100, 'Zwei Züge gegenläufig, ' + s.railed + ' Waren');
  const r = rich(); r.money = 1e7; r.goal = C.GOALS.length; r.know = { recycl: 3 }; const g = C.build(r, 'saege', 8, 16); let used = 0, n = 0; g.inb.holz = 1000; for (let i = 0; i < 20 * 400; i++) { C.step(r, .05); n += g.out; g.out = 0; } used = 1000 - g.inb.holz; ok(used / n > .8 && used / n < .9, 'Recycling spart: ' + used + ' Holz für ' + n + ' Bretter');
  const w = rich(); wood(w); w.know = { selbst: 1 }; const n0 = w.trees.length, h = C.build(w, 'forst', 8, 13); for (let i = 0; i < 20 * 300; i++) { h.out = 0; C.step(w, .05); } ok(w.trees.length >= n0 - 4 && Object.keys(w.young).length > 0, 'Wald wächst nach: ' + n0 + ' auf ' + w.trees.length);
}
{ // Beton, Hightech, Luftfahrt
  const s = rich(), I = Object.keys(C.ITEMS); ok(I.every(k => k === 'geschirr' || Object.keys(C.TYPES).some(t => C.TYPES[t].out === k)), 'Jede Ware hat einen Hersteller'); s.money = 1e9; s.trees = []; for (const k of [1, 2, 6]) C.buyIsle(s, k); s.trees = []; for (const k of I) s.sold[k] = 200; s.goal = C.GOALS.length; s.prio = false; const T = ['zementwerk', 'fertighaus', 'chipfabrik', 'computerwerk', 'handywerk', 'bauxitmine', 'aluhuette', 'flugzeugwerk'], b = []; ok(C.canPlace(s, 'bauxitmine', 8, 36), 'Bauxit nur auf der Industrieinsel');
  for (const t of T) { let q = null; for (let y = -20; y < 8 && !q; y++) for (let x = -20; x < 4 && !q; x++) if (!C.canPlace(s, t, x, y)) q = C.build(s, t, x, y); b.push(q); } ok(b.every(Boolean), 'acht neue Werke stehen'); const n = b.map(() => 0); for (let i = 0; i < 20 * 120; i++) { b.forEach((q, j) => { const U = C.TYPES[q.type]; for (const k in U.in) q.inb[k] = U.in[k] * 2; n[j] += q.out; q.out = 0; }); C.step(s, .05); } ok(n.every((v, j) => v >= 120 / C.TYPES[T[j]].t * 1.1 * .85), 'in zwei Minuten: ' + T.map((t, j) => n[j] + ' ' + C.TYPES[t].out).join(', ')); s.stars = 5000; const o = [0, 1, 2].flatMap(k => Array.from({ length: 60 }, () => C.makeOrder(s, k))); ok(o.every(q => ['bauxit', 'alu'].includes(Object.keys(q.items)[0])), 'Kunden bestellen nur, was die Fabrik schon kann');
}
{ // Autowerk
  const s = rich(); s.money = 1e8; C.buyIsle(s, 1); s.trees = []; s.prio = false; s.goal = C.GOALS.length; ok(!C.isOpen(s, 'motorenwerk'), 'Motorenwerk noch gesperrt'); s.sold.reifen = 30; s.sold.motor = 10; const b = ['motorenwerk', 'karosserie', 'autowerk'].map((t, i) => C.build(s, t, 8 + i * 3, 36)); ok(b.every(Boolean), 'drei Werke stehen'); const n = [0, 0, 0]; for (let i = 0; i < 120 * 20; i++) { b[0].inb.stahl = 4; b[0].inb.werkzeug = 2; b[1].inb.stahl = 6; b[1].inb.glas = 2; Object.assign(b[2].inb, { karosse: 2, motor: 2, reifen: 8, kabel: 4 }); C.step(s, .05); b.forEach((q, j) => { n[j] += q.out; q.out = 0; }); } ok(n[0] >= 19 && n[1] >= 19 && n[2] >= 10, 'in zwei Minuten: ' + n.join(', ')); s.stars = 5000; const o = [0, 1, 2].flatMap(k => Array.from({ length: 30 }, () => C.makeOrder(s, k))); ok(o.some(q => q.items.auto) && o.every(q => Object.values(q.items).every(v => v >= 1)), 'Kunden bestellen Autos: ' + Math.max(...o.map(q => q.items.auto || 0)));
}
{ // Hauptstraßen nur, wo genug fährt
  const s = rich(), m = s.buildings[0]; wood(s); s.trees = s.trees.filter(c => C.colOf(c) < 6); s.money = 1e6; s.goal = C.GOALS.length; s.prio = false; const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 20, 17); const l = line(s, 11, 15, 25, 15); C.layStub(s, f, C.idx(12, 15)); C.layStub(s, g, C.idx(19, 15)); C.layStub(s, m, C.idx(14, 15)); const p = C.planWide(s, l, 3); C.applyWide(s, p); const W = () => Object.keys(C.net(s).wide).length, G = () => [...C.net(s).gates.keys()].sort().join(), g0 = G(), w0 = W(), r0 = Object.keys(s.road).length;
  run(s, 200); ok(W() === w0 && w0 >= 20, 'Neue Hauptstraße bekommt Zeit: ' + w0 + ' Felder'); s.ev = []; run(s, 120); const e = s.ev.find(q => q.e === 'schmal'), r = Object.keys(s.road).length; ok(e && W() === 0 && r <= r0 - 8 && e.back > 0, 'Leere Hauptstraße geht zurück: ' + r0 + ' auf ' + r + ' Felder'); ok(new Set(Object.values(C.net(s).part)).size === 1 && G() === g0, 'Alles bleibt angeschlossen'); ok(!C.busyRoad(s).length && C.trafficAt(s, C.idx(17, 15)) > 0, 'Hier lohnt sich kein Ausbau'); const v = s.sold.brett; run(s, 60); ok(s.sold.brett > v, 'Betrieb läuft weiter');
}
{ // Verkehr auf der Hauptstraße: rechts fahren, mehr Durchsatz
  const mk = wide => { const s = rich(), m = s.buildings[0]; wood(s); s.money = 1e6; s.goal = C.GOALS.length; s.prio = false; const f = [13, 16, 19].map(y => C.build(s, 'forst', 8, y)), g = C.build(s, 'saege', 20, 17); const l = line(s, 11, 15, 19, 15); for (const c of l) s.road[c] = 3; C.layCells(s, []); for (const b of [...f, g, m]) C.layStub(s, b); if (wide) C.applyWide(s, C.planWide(s, l, 3)); let bad = 0, all = 0; for (let i = 0; i < 120; i++) { run(s, 1); const w = C.net(s).wide; for (const c of s.carts) if (c.way && c.mode !== 'steht') for (let j = 0; j + 1 < c.way.length; j++) if (w[c.way[j]] < 4 && w[c.way[j + 1]] < 4) { const d = D2(c.way[j], c.way[j + 1]); all++; if (d === (w[c.way[j]] + 2) % 4) bad++; } } return { s, bad, all, n: got(s, 'brett') }; };
  const D2 = (a, b) => C.DIRS.findIndex(d => d[0] === C.colOf(b) - C.colOf(a) && d[1] === C.rowOf(b) - C.rowOf(a)); const a = mk(false), b = mk(true); ok(b.all > 50 && b.bad / b.all < .05, 'Falschfahrer: ' + b.bad + ' von ' + b.all); ok(b.n >= a.n - 3, 'Bretter ' + a.n + ' und breit ' + b.n);
}
{ // LKWs auf der Straße
  const mk = (lv, on) => { const s = rich(), m = s.buildings[0]; wood(s); s.isles = [1, 2]; s.goal = C.GOALS.length; s.prio = false; const W = spots(s, 'forst').filter(q => C.isleOf(...q) === 2), f = C.build(s, 'forst', ...W[Math.floor(W.length / 2)]), g = C.build(s, 'forst', ...spots(s, 'forst').filter(q => C.isleOf(...q) === 2).pop()), h = C.build(s, 'saege', 8, 21); for (const q of [f, g, h]) for (let i = 0; i < 4; i++) C.improve(s, q.id); for (const q of [f, g, h]) C.link(s, q, m, 0, -1, true); C.link(s, f, h, 0, -1, true); for (const c in s.road) s.road[c] = lv; C.layCells(s, []); let big = 0, small = 0, over = 0; for (let i = 0; i < 180; i++) { run(s, 1); big = Math.max(big, s.carts.filter(c => c.big).length); small = Math.max(small, s.carts.filter(c => !c.big).length); if (s.carts.some(c => c.n > 13)) over++; } return { s, big, small, over, len: Math.max(...s.carts.map(c => c.way ? c.way.length : 0)) }; };
  const a = mk(1), b = mk(3); ok(!a.big && b.big > 0 && b.small > 0 && !b.over, 'LKWs nur auf Pflaster und Asphalt: ' + b.big + ' neben ' + b.small + ' Karren'); ok(b.s.hauled > 20, 'LKWs bringen ' + b.s.hauled + ' Waren');
  const q = C.load(C.save(b.s)); run(q, 20); ok(q.carts.length > 0, 'speichern und laden mit LKWs'); const all = () => Object.values(q.stock).reduce((x, y) => x + y, 0); const v = q.carts.reduce((x, c) => x + (c.n || 0), 0), w = all(); C.removeRoad(q, Object.keys(q.road).map(Number)); C.step(q, 1e-6); ok(!q.carts.length && all() === w + v, 'Ohne Straße landet auch die LKW-Ladung am Hof');
}
{ // Kupferinsel und Elektronik
  const s = rich(), m = s.buildings[0]; s.money = 2e6; ok(!C.buyIsle(s, 5) && C.buyIsle(s, 3) && C.buyIsle(s, 5) && s.money === 2e6 - 154000, 'Kupferinsel erst nach der Berginsel'); const w = spots(s, 'kupfermine'); ok(w.length > 12 && w.every(q => C.isleOf(...q) === 5), w.length + ' Plätze für Kupferminen'); wood(s); Object.assign(s.sold, { kupfer: 20, kabel: 20, glas: 20, geschirr: 20 });
  const on = (t, x0, y0) => C.build(s, t, ...spots(s, t).sort((a, b) => Math.hypot(a[0] - x0, a[1] - y0) - Math.hypot(b[0] - x0, b[1] - y0))[0]), L = [on('kupfermine', 38, 37), on('kupfermine', 39, 43), on('kabelwerk', 37, 34), on('lampenwerk', 34, 36), on('radiowerk', 36, 31), on('forst', 8, 16), on('forst', 8, 19), on('saege', 12, 16), on('sandgrube', 14, 24), on('glashuette', 16, 20)];
  ok(L.every(q => q && C.link(s, q, m, 0, -1, true)), 'Alles erreicht den Hof über die Dämme'); s.goal = C.GOALS.length; run(s, 500); ok(got(s, 'lampe') > 3 && got(s, 'radio') > 3, 'Elektronik läuft: ' + got(s, 'lampe') + ' Lampen, ' + got(s, 'radio') + ' Radios');
  let bad = 0, n = 0; for (const q of spots(s, 'hafen')) { n++; const r = C.shipRoute({ x: q[0], y: q[1] }); for (const [x, z] of r.pts.slice(1)) if (C.sea(x, z) < 1.4) bad++; } ok(n > 40 && !bad, 'Schiffsweg frei von ' + n + ' Plätzen, auch an der Kupferinsel');
}
{ // Stand mit gv 5: Bäume der Kupferinsel kommen dazu, mehrere Häfen bleiben nutzbar
  const s = rich(); s.isles = [1, 3]; const hs = []; for (const q of spots(s, 'hafen').sort((a, b) => b[0] + b[1] - a[0] - a[1])) if (hs.length < 3 && !C.canPlace(s, 'hafen', ...q)) hs.push(C.build(s, 'hafen', ...q)); const o = JSON.parse(C.save(s)); o.gv = 5; delete o.sold.radio; delete o.stock.radio; const add = [[29, 24], [29, 36], [23, 40]].filter(([x, y]) => C.terrain(x, y) === 'wiese'); o.buildings.filter(b => b.ship).forEach((b, i) => { if (add[i]) [b.x, b.y] = add[i]; });
  o.trees = o.trees.filter(c => C.isleOf(C.colOf(c), C.rowOf(c)) !== 5); const q = C.load(JSON.stringify(o)); ok(q.gv === 11 && q.sold.radio === 0 && q.trees.some(c => C.isleOf(C.colOf(c), C.rowOf(c)) === 5) && q.buildings.filter(b => b.ship).every(b => C.pier(b.x, b.y)), 'Alter Stand bekommt die Kupferinsel, Häfen: ' + q.buildings.filter(b => b.ship).length);
}
{ // Alte Karte: Hafen, vor dem jetzt die Weideinsel liegt, zieht um
  const s = rich(); s.isles = [1, 2]; let moved = 0, kept = 0, lost = 0; for (const [x, y] of [[-10, 24], [-9, 23], [-12, 24], [-14, 24], [-6, 22], [5, 36], [4, 38], [20, 18]]) { const o = JSON.parse(C.save(s)); o.gv = 4; const h = { ...C.build({ ...rich() }, 'hafen', ...spots(rich(), 'hafen')[0]), x, y, id: 77 }; if (C.terrain(x, y) !== 'wiese' || C.terrain(x + 1, y + 1) !== 'wiese') continue; o.buildings.push(h); o.nextId = 99; const q = C.load(JSON.stringify(o)), k = q && q.buildings.find(b => b.id === 77); if (!k) lost++; else if (k.x === x && k.y === y) kept++; else moved++; if (k && !C.shipRoute(k)) lost++; } ok(!lost && moved + kept > 0, 'Hafen bleibt nutzbar: ' + kept + ' unverändert, ' + moved + ' versetzt');
}
{ // Statistik und Hinweise
  const s = rich(), m = s.buildings[0]; wood(s); s.goal = C.GOALS.length; const f = [13, 16, 19].map(y => C.build(s, 'forst', 8, y)), g = C.build(s, 'saege', 12, 16); f.forEach(q => C.link(s, q, g)); C.link(s, g, m); const e0 = s.earned, sold0 = s.sold.brett; run(s, 150);
  const made = C.rate(s, 'made', 'holz'); ok(made > 20 && made < 80, 'Holz pro Minute gemessen: ' + made.toFixed(1)); ok(Math.abs(C.rate(s, 'used', 'holz') - C.rate(s, 'made', 'brett')) < 4, 'Verbrauch passt zur Herstellung'); const inc = Object.values(s.stat.inc).reduce((a, n) => a + n, 0); ok(Math.abs(inc - (s.earned - e0) - 250 * s.ach.length) < 30, 'Einnahmen stimmen mit dem Verdienst überein'); ok(s.stat.mins.length === 2, 'Verlauf je Minute'); ok(g.use > .8 && g.use <= 1, 'Auslastung Sägewerk ' + Math.round(g.use * 100) + ' %');
  const w = C.build(s, 'werkstatt', 17, 16); ok(C.advice(s).some(a => a.go === w.id && /nicht angeschlossen/.test(a.text)), 'Hinweis: nicht angeschlossen'); C.link(s, w, m); for (let i = 0; i < 3; i++) C.improve(s, w.id); C.link(s, g, w); C.removeBuilding(s, f[0].id); C.removeBuilding(s, f[1].id); run(s, 90); const a = C.advice(s); ok(a.some(q => /^Bretter fehlen\. Mehr/.test(q.text)), 'Hinweis: ' + (a[0] && a[0].text)); { const e = rich(); wood(e); const p = C.build(e, 'forst', 8, 16), z = C.build(e, 'saege', 14, 16); C.connect(e, p, e.buildings[0]); C.connect(e, z, e.buildings[0]); run(e, 30); ok(C.advice(e).some(q => q.text === 'Holz fehlt. Es gibt keine Verbindung Holzfäller ➜ Sägewerk.'), 'Hinweis: Verbindung fehlt'); }
  C.removeBuilding(s, f[2].id); run(s, 30); ok(C.advice(s).some(q => /Holz fehlt\. Dafür brauchst du: Holzfäller/.test(q.text)), 'Hinweis: Hersteller fehlt ganz');
  const q = C.load(C.save(s)); ok(q.stat.mins.length === s.stat.mins.length, 'Statistik wird gespeichert'); const o = JSON.parse(C.save(s)); delete o.stat; ok(C.load(JSON.stringify(o)).stat.log.length === 0, 'Alte Spielstände bekommen eine leere Statistik');
}
{ // Alte Spielstände mit festen Straßenverbindungen
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 12, 16), p = C.findRoad(s, f, g), q = C.findRoad(s, g, m); s.pave = { [p.way[0]]: 2 }; delete s.road; delete s.carts; s.routes.push({ id: 900, from: f.id, to: g.id, ...p, paid: 0, items: [{ k: 'holz', d: 1, n: 1 }], back: [] }, { id: 901, from: g.id, to: m.id, ...q, paid: 0, items: [], back: [] }); const v = s.money, n = C.load(C.save({ ...s, road: undefined })); ok(n && !n.routes.length && n.road[p.way[0]] === 2 && n.money === v, 'Feste Verbindungen gehen im freien Netz auf'); run(n, 60); ok(got(n, 'brett') > 3, 'und laufen weiter');
}
{ // Spielstände mit Seilbahnen
  const s = rich(), m = s.buildings[0]; wood(s); const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 12, 16); s.routes.push({ id: 900, from: f.id, to: g.id, a: 1, b: 2, cells: [], over: [], p: [0, 0, 1, 1], tun: 3, paid: 18, lv: 2, items: [{ k: 'holz', d: 1 }] }, { id: 901, from: g.id, to: m.id, a: 1, b: 2, cells: [], over: [], p: [0, 0, 1, 1], tun: 5, paid: 30, items: [] }); const v = s.money, q = C.load(C.save(s));
  ok(pairsOf(q) === pairsOf(s) && q.routes.every(r => r.cells.length && !r.p) && q.money >= v && C.beltLv(q.routes[0]) === 2, 'Seilbahnen werden wieder Bänder, ohne Kosten und mit Stufe'); run(q, 60); ok(q.sold.brett + q.stock.brett > 3, 'Ware läuft'); ok(C.load(C.save(q)).money === q.money, 'nur einmal');
}
{ // Drohnen: ganze Kette ohne ein einziges Band
  const make = lv => { const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 9; y < 24; y++) for (let x = 3; x < 8; x++) s.trees.push(C.idx(x, y)); const f = C.build(s, 'forst', 8, 14), g = C.build(s, 'saege', 12, 14), w = C.build(s, 'werkstatt', 12, 18), d = C.build(s, 'drohne', 16, 16); for (let i = 1; i < lv; i++) C.improve(s, d.id); return { s, f, g, w, d, m }; };
  const a = make(1); ok(C.reached(a.s, a.d).length === 4 && C.status(a.s, a.f) !== 'ohneband', 'Station erreicht alle vier Gebäude, kein Band nötig'); let peak = 0; const total = q => q.s.buildings.reduce((n, b) => n + b.out, 0); for (let i = 0; i < 6000; i++) { a.s.used = {}; C.step(a.s, .05); peak = Math.max(peak, ...Object.values(a.g.inb)); }
  ok(a.s.sold.moebel > 15 && a.s.routes.length === 0, 'Möbel ganz ohne Bänder: ' + a.s.sold.moebel + ' in 300 s'); ok(peak <= 6 && total(a) >= 0 && a.s.buildings.every(b => b.out >= 0), 'Niemand wird überfüllt (höchstens ' + peak + ')');
  const b = make(1); C.link(b.s, b.f, b.g); C.link(b.s, b.g, b.w); C.link(b.s, b.w, b.m); run(b.s, 200); ok((b.d.moved || 0) < 5, 'Wo Bänder reichen, halten sich Drohnen zurück (' + (b.d.moved || 0) + ')');
  const c = make(5); ok(run(c.s, 1) === undefined && c.d.drones.length === 11, 'Stufe 5 hat 11 Drohnen'); run(c.s, 7); C.removeBuilding(c.s, c.g.id); run(c.s, 20); const mv = C.tryMove(c.s, c.d.id, 16, 19); ok(mv.s && mv.s.buildings.find(q => q.type === 'drohne').drones.length === 0, 'Abriss und Versetzen im Flug gehen gut'); const z = C.load(C.save(c.s)); run(z, 20); ok(Object.values(z.stock).every(n => n >= 0 && Number.isFinite(n)), 'Speichern mitten im Flug geht gut');
}
{ // Nachbarinseln
  const s = rich(), cnt = [0, 0, 0, 0, 0]; for (let c = 0; c < C.N * C.N; c++) if (C.terrain(C.colOf(c), C.rowOf(c)) === 'wiese') cnt[C.isleOf(C.colOf(c), C.rowOf(c))]++;
  ok(cnt[1] > 180 && cnt[2] > 120 && cnt[3] > 90, 'Bauland: Hauptinsel ' + cnt[0] + ', dazu ' + cnt.slice(1).join(' + ') + ' Felder');
  const p = [13, 38]; ok(C.canPlace(s, 'saege', ...p) === 'Diese Insel gehört dir noch nicht', 'Fremde Insel ist gesperrt'); for (const k of [1, 2, 3]) C.buyIsle(s, k); ok(s.isles.length === 3 && !C.buyIsle(s, 1) && s.money === 1e5 - 7700, 'Drei Inseln gekauft');
  const m = s.buildings[0], far = [[13, 38], [-10, 17], [36, 18]].map(q => { const z = spots(s, 'saege').sort((a, b) => Math.hypot(a[0] - q[0], a[1] - q[1]) - Math.hypot(b[0] - q[0], b[1] - q[1]))[0]; return C.build(s, 'saege', ...z); }); const rs = far.map(b => C.link(s, b, m)); ok(rs.every(r => r && C.routeDirs(r).every(d => d >= 0)), 'Bänder laufen über die Dämme zur Hauptinsel: ' + rs.map(r => r && r.cells.length + (r.into ? '+' : '')).join(', ') + ' Felder');
  ok(spots(s, 'bergwerk').filter(q => C.isleOf(...q) === 3).length > 12, 'Bergwerkplätze auf der Berginsel: ' + spots(s, 'bergwerk').filter(q => C.isleOf(...q) === 3).length); ok(spots(s, 'forst').filter(q => C.isleOf(...q) === 2 && C.forestAt(s, 'forst', ...q) === 1).length > 40, 'Volle Holzfällerplätze auf der Waldinsel');
  let bad = 0, n = 0, L = []; for (const q of spots(s, 'hafen')) { n++; const r = C.shipRoute({ x: q[0], y: q[1] }); L.push(r.len); for (const [x, z] of r.pts.slice(1)) if (C.sea(x, z) < 1.4) bad++; } ok(n > 40 && !bad, 'Schiffsweg frei von allen ' + n + ' Hafenplätzen, Länge ' + Math.min(...L).toFixed(0) + ' bis ' + Math.max(...L).toFixed(0));
}
{ // Brotkette und Lagerhaus
  const s = rich(), m = s.buildings[0]; ok(!C.isOpen(s, 'feld'), 'Weizen gibt es erst mit der ersten Insel'); C.buyIsle(s, 1); s.trees = [C.idx(6, 13), C.idx(6, 14), C.idx(6, 15), C.idx(5, 13), C.idx(5, 14), C.idx(5, 15)];
  const a = C.build(s, 'feld', 10, 34), b = C.build(s, 'feld', 14, 36), w = C.build(s, 'muehle', 12, 32), f = C.build(s, 'forst', 8, 14), k = C.build(s, 'baeckerei', 13, 18), l = C.build(s, 'lager', 12, 22);
  ok(a && b && w && f && k && l && C.link(s, a, w) && C.link(s, b, w) && C.link(s, w, l) && C.link(s, l, k) && C.link(s, f, k) && C.link(s, k, m), 'Brotkette mit Lager über den Damm gebaut'); ok(C.canLink(s, f, l), 'Das Lager nimmt auch weitere Sorten');
  s.trees.push(...Array.from({ length: 30 }, (_, i) => C.idx(4 + i % 4, 10 + (i >> 2)))); run(s, 200); const n = s.sold.brot; run(s, 200); ok(s.sold.brot - n > 25, 'Brot kommt dauerhaft an: ' + (s.sold.brot - n) + ' in 200 s');
  C.removeBuilding(s, k.id); for (let i = 0; i < 600; i++) { s.sold.brett = 0; s.orders = []; run(s, 1); } ok(C.storeSum(l) === 200 && C.status(s, l) === 'ohneband', 'Ohne Abnehmer füllt sich das Lager bis 200'); const z = C.load(C.save(s)); ok(C.storeSum(C.byId(z, l.id)) === 200, 'Lagerbestand übersteht Speichern');
  C.improve(s, l.id); ok(C.storeCap(l) === 300, 'Stufe 2 fasst 300'); const q = s.stock.mehl; C.removeBuilding(s, l.id); ok(s.stock.mehl >= q + 200, 'Beim Abriss geht der Bestand zum Verkaufshof');
}
{ // Stahlkette
  const s = rich(), m = s.buildings[0]; ok(!C.isOpen(s, 'bergwerk') && !C.isOpen(s, 'schmiede'), 'Bergwerk und Schmiede sind anfangs gesperrt');
  ok(spots(s, 'bergwerk').length >= 8 && C.canPlace(s, 'bergwerk', 14, 20) === 'Muss direkt an den Felsen stehen', 'Plätze fürs Bergwerk: ' + spots(s, 'bergwerk').length);
  const e1 = C.build(s, 'bergwerk', 12, 6), e2 = C.build(s, 'bergwerk', 8, 10), st = C.build(s, 'stahlwerk', 12, 13), f = C.build(s, 'forst', 8, 15), g = C.build(s, 'saege', 12, 18), w = C.build(s, 'schmiede', 17, 16);
  ok(e1 && e2 && st && f && g && w && C.link(s, e1, st) && C.link(s, e2, st) && C.link(s, f, g) && C.link(s, st, w) && C.link(s, g, w) && C.link(s, w, m), 'Stahlkette lässt sich bauen');
  const a = s.routes.find(r => r.from === st.id && r.to === w.id), b = s.routes.find(r => r.from === g.id && r.to === w.id); ok(a.into !== b.id && b.into !== a.id, 'Stahl und Bretter teilen sich kein Band zur Schmiede');
  run(s, 300); const n = s.sold.werkzeug; run(s, 300); ok(n > 8 && s.sold.werkzeug > n + 15, 'Werkzeuge kommen dauerhaft an: ' + n + ', dann ' + s.sold.werkzeug);
}
{ // Stufen
  const go = lv => { const s = rich(), m = s.buildings[0]; s.trees = []; for (let y = 8; y < 24; y++) for (let x = 4; x < 8; x++) if (C.terrain(x, y) === 'wiese') s.trees.push(C.idx(x, y)); const f = C.build(s, 'forst', 8, 14); C.link(s, f, m); const c = s.money; for (let i = 1; i < lv; i++) C.improve(s, f.id); run(s, 100); return { s, f, c }; };
  const a = go(1), b = go(5); ok(b.s.sold.holz > a.s.sold.holz * 2.8, 'Stufe 5 schafft deutlich mehr: ' + a.s.sold.holz + ' zu ' + b.s.sold.holz); ok(C.upCost(b.f) === 720 && !C.improve(b.s, b.f.id), 'Ab Stufe 6 zählt das Ansehen');
  const s = rich(), g = C.build(s, 'saege', 12, 15), v = s.money; C.improve(s, g.id); C.removeBuilding(s, g.id); ok(s.money === v + 80, 'Abriss erstattet auch die Stufen'); const p = C.newState(); p.money = 100; const q = C.build(p, 'saege', 12, 15); ok(!C.improve(p, q.id), 'Kein Ausbau ohne Geld');
}
{ // Kundenaufträge
  const s = rich(); s.seed = 5; s.goal = C.GOALS.length; run(s, 1); ok(s.orders.length === 0, 'Aufträge erst nach den ersten Brettern'); s.sold.brett = 12; run(s, 1); ok(s.orders.length === 3, 'Dann stehen drei zur Wahl');
  let bad = 0, seen = new Set(), big = 0; for (let k = 0; k < 3000; k++) { s.stars = k % 200; Object.assign(s.sold, k > 1500 ? { moebel: 30, stahl: 50, werkzeug: 30, geschirr: 15, glas: 15, wolle: 15, stoff: 15, kupfer: 15, kabel: 15, isles: s.isles.push(4, 5) } : {}); C.swapOrder(s, k % 3); const o = s.orders[k % 3]; for (const i in o.items) { seen.add(i); big = Math.max(big, o.items[i]); if (!(o.items[i] >= 3) || !Object.keys(C.TYPES).some(t => C.TYPES[t].out === i && C.isOpen(s, t))) bad++; } if (!(o.reward > 0) || !o.who) bad++; }
  ok(bad === 0 && seen.size === 24, '3000 erzeugte Aufträge sind alle lieferbar, größte Menge ' + big);
  s.stars = 0; s.done = 0; s.act = 1; s.orders = [0, 1, 2].map(i => ({ who: 'k' + i, text: '', items: { brett: 10 }, have: { brett: 0 }, stars: i + 1, reward: 100 })); s.stock.brett = 15; run(s, 40);
  ok(s.done === 1 && s.stars === 2 && s.orders[1].who !== 'k1' && s.orders[0].have.brett === 5, 'Der gewählte Auftrag wird zuerst bedient, der Rest zählt für andere');
  s.stars = 40; ok(C.rank(s).lvl === 5 && C.priceOf(s, 'brett') > 6, 'Ansehen steigt und hebt die Preise'); const q = C.load(C.save(s)); ok(JSON.stringify(q.orders) === JSON.stringify(s.orders), 'Aufträge überstehen Speichern');
}
{
  // Mehrere Häfen
  const s = rich(); s.money = 1e6; s.goal = C.GOALS.length; s.prio = false; const hs = []; for (const q of spots(s, 'hafen')) if (!C.canPlace(s, 'hafen', ...q)) { const h = C.build(s, 'hafen', ...q); if (h) hs.push(h); if (hs.length > 3) break; }
  ok(hs.length === 3, 'Bis zu drei Häfen: ' + hs.length); for (const h of hs) h.stock.stahl = 100; run(s, 30); ok(hs.every(h => h.ship.phase === 'fahrt') && s.sold.stahl === 300, 'Jeder Hafen hat sein eigenes Schiff');
  const q = C.load(C.save(s)); ok(q.buildings.filter(b => b.ship).length === 3, 'Alle Häfen überstehen das Speichern'); C.removeBuilding(q, hs[1].id); run(q, 5); ok(q.buildings.filter(b => b.ship).length === 2, 'Einer lässt sich abreißen');
}
{
  // Fabriken zuerst: Holz geht ins Sägewerk, solange dort Platz ist, erst dann zum Hof
  const go = want => { const s = rich(), m = s.buildings[0]; wood(s); s.goal = C.GOALS.length; s.prio = want; const f = C.build(s, 'forst', 8, 16), g = C.build(s, 'saege', 16, 20); line(s, 12, 14, 12, 20); C.layStub(s, f, C.idx(12, 17)); C.layStub(s, g); C.layStub(s, m);
    if (want) { s.orders = [{ name: 'Test', items: { holz: 12 }, have: { holz: 0 }, reward: 1, xp: 1 }]; s.act = 0; } let early = 0; for (let i = 0; i < 90; i++) { run(s, 1); if (!want && (g.inb.holz || 0) < 1 && !g.busy && i > 40) early++; } return { hof: got(s, 'holz'), brett: got(s, 'brett'), early }; };
  const a = go(false), b = go(true); ok(a.hof <= 2 && a.brett > 5 && b.hof > a.hof, 'Fabrik zuerst: ohne Auftrag ' + a.hof + ' Holz am Hof, mit Auftrag ' + b.hof + ' (Bretter ' + a.brett + ' und ' + b.brett + ')');
}
{ // Gelände
  const s = rich(); let land = 0; for (let i = 0; i < C.N * C.N; i++) if (C.terrain(C.colOf(i), C.rowOf(i)) === 'wiese' && !C.isleOf(C.colOf(i), C.rowOf(i))) land++;
  ok(land > 300 && s.trees.length > 25, 'Insel mit ' + land + ' Feldern und ' + s.trees.length + ' Bäumen');
  ok(C.canPlace(s, 'saege', 0, 0) === 'Hier ist Wasser' && C.canPlace(s, 'saege', 16, 9) !== null, 'Wasser und Straße sind gesperrt');
  ok(spots(s, 'forst').length >= 15, 'Genug Plätze für Holzfäller: ' + spots(s, 'forst').length);
}
console.log(fails ? '\n' + fails + ' Test(s) fehlgeschlagen.' : '\nAlle Tests bestanden.');
process.exit(fails ? 1 : 0);
