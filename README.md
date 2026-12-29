# Trainingsplan-Web-App

Statische, responsive PWA zum Verwalten eines persönlichen Trainingsplans (Tages-, Wochen-, Monats- und Gesamtansicht). Kein Benutzerkonto, Kalender, Push oder Analytics.

## Veröffentlichung

Nur die Dateien in diesem Web-App-Ordner auf GitHub Pages veröffentlichen (Branch main, root). Die persönliche JSON-Plan-Datei **separat und privat** aufbewahren. Sie enthält individuelle Trainingsdaten und Reisezeiträume.

## iPhone / iPad

Die HTTPS-Adresse in Safari öffnen, Teilen → Zum Home-Bildschirm, dann das neue Icon öffnen. Den persönlichen Plan einmal aus Dateien/OneDrive importieren. Nach dem ersten vollständigen Laden kann die App auch offline genutzt werden.

## Plan und Sicherung

Der Plan, die Erledigungen und Notizen werden pro Browser bzw. installiertem Web-App-Kontext lokal gespeichert. Sie synchronisieren sich nicht automatisch. Regelmäßig eine JSON-Sicherung unter Plan verwalten exportieren. Bei Planaktualisierung die neue JSON-Datei importieren, vorhandene Einträge mit gleichem Datum und Titel können ihren Status und die persönlichen Notizen behalten.

Planformat: Schema 1; meta mit title, version, source, start, end; entries mit id, date (ISO-Datum), phase, title, type (strength/bike/rest/review), content, goal, planNote, notes, status (planned/done/skipped), review (boolean).

Bei neuen Trainingsplan-Versionen auch die private App-Plan-Datei aktualisieren. Die Web-App selbst benötigt dafür keine neue Veröffentlichung.

## Version 2

Tagesnotizen über die Schaltfläche **Notizen** speichern; sie werden in der Sicherung als dayNotes (Datum → Text) exportiert und bei Planaktualisierungen erhalten. Die Transparenz der Karten ist unter Plan verwalten einstellbar. Die vorhandenen lokal gespeicherten Trainingsdaten bleiben erhalten.

## Version 3

Referenzfotos können aufgenommen oder ausgewählt und zum Trainingstag in einer lokalen IndexedDB gespeichert werden (JPEG bis 1800 Pixel, ohne Standort-Metadaten). Keine Uploads. Fotos separat unter Plan verwalten sichern oder wiederherstellen. Die Planung und Abhakung von Referenzfotos, Körpermessungen und STRONG-Überprüfungen wird in der Plan-Sicherung gespeichert; fällige bzw. offene Kontrollen erscheinen in der App. Keine Push-Benachrichtigungen oder Kalendereinträge.
