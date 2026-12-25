# ADR-0008: Versioned, platform-neutral widget definition rendered by one generic widget window

- Status: Accepted (kickoff brief), with review notes
- Date: 2026-12-25

## Context

Pinned widgets must survive restarts and app upgrades. Other RSA apps might show widgets later. Building a separate window type for each kind of widget would not scale.

## Decision

- A widget is described by a JSON definition with a `schemaVersion` field. The draft is `WidgetDefinitionV1` in [ARCHITECTURE.md §3.3](../ARCHITECTURE.md#33-widget-definition-platform-neutral-and-placement-rsa-max-only).
- The definition describes content only. Desktop placement (bounds, display, keep on top) is stored separately as a `WidgetPlacement`, because it belongs to RSA-max.
- All widgets use one generic widget window type that renders any valid definition.
- Entries that are unknown, newer or invalid are skipped and logged; older ones are migrated forward.

## Consequences

- Restoring widgets is data-driven and testable without a UI.
- New widget kinds add a renderer component and a schema version, not a new window type.
- The schema is a long-lived contract: changes need migrations and tests.

## Review notes

1. **"One generic widget window" means one window type with one instance per widget**, not one shared window containing all widgets. A separate OS window per widget is what lets users drag each one anywhere on the desktop. The cost is one renderer process per widget, which is the main threat to M4 (under 600 MB with 5 widgets). An early spike should measure this before F4 is planned (agreed 2026-12-25). **Spike result 2026-12-25:** 5 widgets plus the main window use 257 MB of private memory on macOS (about 21 MB per extra widget), well under 600 MB, so the decision stands. A lighter non-React widget bundle saves only about 2 MB per widget and is not worth a second renderer codebase. See [the spike report](../spikes/M4-memory.md). Windows is not yet measured.
2. **Platform-neutral is not yet shared.** No other RSA app reads this format today. Treat it as RSA-max-owned until another team agrees to it, so we don't freeze a cross-app contract by accident.
