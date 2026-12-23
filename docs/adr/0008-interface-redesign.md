# ADR 0008: Interface redesign

- **Status:** accepted
- **Date:** 2026-12-23

## Context
The interface worked but was unstyled shadcn defaults: grey on white, 24–32 px buttons, raw enum
values (`UNSUPPORTED_NUMBER`, `other_sensitive`) and JSON on screen. Bangla fell back to a system
font because only the Latin subset of Geist was loaded. The main user reviews on a phone. The
second audience is someone opening `/demo` for a minute.

## Decision
- **The gate is the signature.** `Seam` draws one stitch per gate check: flat = passed, loose =
  holding the reply. It appears wherever a gate decision does (queue, ticket, trace, demo) and is
  always real data, never decoration. Shape carries the meaning, so it doesn't rely on colour.
- **"Held" is not an error.** A held reply is the system working, so failed checks are amber. Red is
  kept for risk flags, errors and rejecting.
- **One typeface, Anek Bangla**, for both scripts. Its width axis gives headings their own voice.
- **Plain language lives in `src/lib/labels.ts`.** Every enum, check and violation code has one
  owner-facing wording. Raw data stays available in the trace.
- **Dark mode follows the device** through CSS variables. There is no toggle.
- **Phone first:** a bottom tab bar, a fixed approve bar on tickets, 44 px main controls.
- **`/demo` opens on a recorded run**, so visitors see a result before spending any quota.
  Recordings are shown to everyone, so a run only replaces one when both the subject and the body
  are the untouched sample. Before this, a visitor could edit the subject and steer the shared one.

No new dependencies. The pipeline, gate, auth and RLS are unchanged.

## Consequences
- A new gate check, violation code or event needs a line in `labels.ts`. Without one it falls back
  to the humanised code.
- The interface is English only. A Bangla version can start from `labels.ts`, but a native speaker
  should review the wording.
