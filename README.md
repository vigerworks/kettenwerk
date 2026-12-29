# Kettenwerk

Gemütliches 3D-Aufbauspiel für Handy und Browser. Auf einer Insel entstehen aus Holz Bretter und Möbel, der LKW bringt sie in die Stadt. Kein Zeitdruck, keine Pleite.

## Spielen
- Gebäude in der Leiste antippen, verschieben, „Bauen“ drücken
- Vom Hersteller zum Abnehmer ziehen: Das Förderband sucht sich seinen Weg, auch um Ecken und als Brücke über andere Bänder
- Gebäude oder Band antippen: ansehen oder abreißen (volle Erstattung)
- Ein Finger verschiebt, zwei Finger zoomen, der runde Knopf dreht die Ansicht

Der Spielstand liegt im Browser des Geräts.

## Aufbau
- `index.html`: das ganze Spiel. Zwischen `CORE-START` und `CORE-END` steht die reine Spiellogik, darunter Darstellung und Bedienung
- `manifest.webmanifest`, `sw.js`, `icon.svg`: installierbare App mit Offline-Betrieb
- `tests/core.test.js`: Logiktests, Start mit `node tests/core.test.js`

Grafik mit Three.js, alle Modelle entstehen im Code.
