// Prüft die Spiellogik aus index.html ohne Browser: node tests/core.test.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const core = html.split('// CORE-START')[1].split('// CORE-END')[0];
const C = new Function('//' + core + ';return {N,DIRS,TYPES,GOALS,terrain,newState,build,canPlace,link,canLink,findPath,removeBuilding,removeRoute,step,status,save,load,routePoint,routeLen,routeDirs,occupancy,forestAt,price,goalAt,idx,byId}')();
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
{ // Gelände
  const s = rich(); let land = 0; for (let i = 0; i < C.N * C.N; i++) if (C.terrain(i % C.N, i / C.N | 0) === 'wiese') land++;
  ok(land > 300 && s.trees.length > 25, 'Insel mit ' + land + ' Feldern und ' + s.trees.length + ' Bäumen');
  ok(C.canPlace(s, 'saege', 0, 0) === 'Hier ist Wasser' && C.canPlace(s, 'saege', 16, 9) !== null, 'Wasser und Straße sind gesperrt');
  ok(spots(s, 'forst').length >= 15, 'Genug Plätze für Holzfäller: ' + spots(s, 'forst').length);
}
console.log(fails ? '\n' + fails + ' Test(s) fehlgeschlagen.' : '\nAlle Tests bestanden.');
process.exit(fails ? 1 : 0);
