# ADR 0009: Motion that shows the gate working

- **Status:** accepted
- **Date:** 2026-12-23

## Context

The interface from ADR 0008 was clear but still. The half of the demo's hero beside the headline was empty, and nothing on the page showed what the product does until you scrolled.

## Decision

- One orchestrated moment: on `/demo`, a needle sews one stitch per gate check over a **real recorded run**, failed checks spring loose, then the verdict appears. It takes about three seconds and can be replayed.
- Everywhere else, motion answers an action or shows a change: the run trace is drawn step by step, disclosures open to their height, the navigation marker slides, a ticket's subject travels from the list to the ticket, chart bars grow from their axis.
- CSS only, plus React's `<ViewTransition>`, which the App Router already ships. No animation library.
- Every animation ends in the normal static style, so the page is complete without JavaScript, with reduced motion, and in browsers that lack view transitions or scroll timelines.

## Consequences

- The seam still only ever shows real check results. It must not be used as decoration.
- If a recording is missing, the hero leaves that example out rather than showing an invented one.
- Browsers without `interpolate-size` open disclosures instantly.
