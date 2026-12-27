# Kettenwerk

Isometrisches Produktionsspiel im Browser. In einer Fabrik werden Rohwaren (Holz, Erz) über Förderbänder, Sägen, Schmelzen und Montage zu Fertigwaren verarbeitet. Gabelstapler bringen Waren aus dem Lager zu den Maschinen. Die Aufträge kennen keinen Zeitdruck.

## Spielen

- Im Browser: `index.html` öffnen
- Als App: Die Seite über GitHub Pages öffnen und im Browser „Zum Startbildschirm hinzufügen“ bzw. „App installieren“ wählen. Danach läuft sie auch offline.

## Dateien

- `index.html`: das Spiel (Three.js über CDN)
- `manifest.webmanifest`, `icon.svg`, `sw.js`: App-Installation und Offline-Betrieb
- `tests/core.test.js`: Tests der Fabrik-Logik, Start: `node tests/core.test.js`

## Aufträge

1. Erste Bretter: 6 Bretter liefern
2. Regale: 3 Regale liefern
3. Großauftrag: 8 Regale liefern

Konzept: siehe `claude/kettenwerk-konzept.md` im Projekt.
