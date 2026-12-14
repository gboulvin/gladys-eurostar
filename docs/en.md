# Eurostar

Next Eurostar departures from the official open timetable (cloud). Times are the scheduled ones: the open data carries no delays.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Eurostar** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab. Pick the **departure station** and, optionally, the **arrival station** (a station name or a city: Paris-Nord, London, Brussels...). Leave the arrival empty to follow every train leaving the departure station. **Departure alert** sets the delay of the scene trigger, and **Refresh interval** how often the next train is refreshed. The **Test the timetable** button checks the download. The timetable is downloaded from Eurostar's open data and cached once a day.

## Usage

The **Eurostar next departure** device (add it from the discovered devices) shows the minutes until the next departure and a text such as `17:31 · 9040 → Paris-Nord`. The times are those of the schedule, in the local time of each station: the open feed publishes no delays, so a late train is not reported.

## Scenes and dashboards

- **Trigger "Departure soon"**: fires once per train when it leaves within the configured delay. Variables: train, origin, destination, departure_time, minutes.
- **Action "Get the next departure"**: outputs found, train, departure_time, minutes, for the configured route or for stations chosen in the scene.
- **Action "Refresh the timetable"**: downloads the timetable again.
- **Widget "Next Eurostar trains"**: the next four departures with the minutes left, and a refresh button.
