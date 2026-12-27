# Kettenwerk

Fabrik-Puzzle im Browser (Casual Game, ohne Zeitdruck). Arbeitstitel.

- `index.html`: das Spiel, eine Datei ohne Abhängigkeiten
- `tests/core.test.js`: Tests der Spiellogik

Start: `index.html` im Browser öffnen. Tests: `node tests/core.test.js`

Konzept und Arbeitspakete: siehe Abschnitt "Arbeitspakete" im Projekt-Dokument. Stand: Paket 1 (Grundgerüst).

## Feldgeschichten (Entwurf, Paket 1)

3D-Hofspiel im Stil von FarmVille, Arbeitstitel im Ordner `feldgeschichten/`. Paket 1: Szene mit Kamera, Felder pflügen und säen.

- `feldgeschichten/index.html`: das Spiel (Three.js über CDN)
- `feldgeschichten/test.js`: Tests der Hof-Logik, Start: `node feldgeschichten/test.js`
