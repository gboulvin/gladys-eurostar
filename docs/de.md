# Eurostar

Nächste Eurostar-Abfahrten aus dem offiziellen offenen Fahrplan (Cloud). Es sind planmäßige Zeiten: die offenen Daten enthalten keine Verspätungen.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Eurostar** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration**. Wählen Sie den **Abfahrtsbahnhof** und optional den **Ankunftsbahnhof** (Bahnhofs- oder Stadtname: Paris-Nord, London, Brüssel ...). Ohne Ankunftsbahnhof werden alle Züge ab dem Abfahrtsbahnhof verfolgt. **Abfahrtswarnung** legt die Vorlaufzeit des Szenen-Auslösers fest, **Aktualisierungsintervall** wie oft der nächste Zug aktualisiert wird. Die Schaltfläche **Fahrplan testen** prüft den Download. Der Fahrplan stammt aus den offenen Daten von Eurostar und wird einen Tag zwischengespeichert.

## Verwendung

Das Gerät **Eurostar next departure** (aus den gefundenen Geräten hinzufügen) zeigt die Minuten bis zur nächsten Abfahrt und einen Text wie `17:31 · 9040 → Paris-Nord`. Die Zeiten sind planmäßig, in der Ortszeit jedes Bahnhofs: Der offene Feed enthält keine Verspätungen, ein verspäteter Zug wird daher nicht gemeldet.

## Szenen und Dashboards

- **Auslöser „Abfahrt bald“**: wird pro Zug einmal ausgelöst, wenn er innerhalb der eingestellten Zeit abfährt. Variablen: train, origin, destination, departure_time, minutes.
- **Aktion „Nächste Abfahrt abrufen“**: Ausgaben found, train, departure_time, minutes, für die eingestellte Strecke oder für in der Szene gewählte Bahnhöfe.
- **Aktion „Fahrplan aktualisieren“**: lädt den Fahrplan neu.
- **Widget „Nächste Eurostar-Züge“**: die nächsten vier Abfahrten mit den verbleibenden Minuten und eine Schaltfläche zum Aktualisieren.
