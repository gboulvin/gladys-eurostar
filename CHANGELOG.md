# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-14

### Added

- First version of the Eurostar integration, created from the Gladys JavaScript template.
- "Eurostar next departure" device (minutes before departure, next train text) built on Eurostar's open GTFS timetable, scheduled times only (no delays in the open data).
- "Departure soon" scene trigger, "Get the next departure" and "Refresh the timetable" scene actions, "Next Eurostar trains" dashboard widget, "Test the timetable" action.
- Manifest texts in English, French, German and Spanish; documentation in the same four languages; new cover.

### Removed

- The template's demo devices, weather provider, scenes and widget.

[Unreleased]: https://github.com/gboulvin/gladys-eurostar/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/gboulvin/gladys-eurostar/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/gboulvin/gladys-eurostar/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-eurostar/releases/tag/v1.1.0
