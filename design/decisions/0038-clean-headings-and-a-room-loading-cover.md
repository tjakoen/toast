# 0038: Clean headings, and a cover while a room loads

Date: 2026-12-30

## Status

Accepted.

## Context

GRAIN's accent font is Redaction 70, a deliberately degraded cut. At heading sizes on the host
screen it read as a rendering fault. Separately, the first visit to a game room showed the bare
page layout until the room's art had downloaded, which read as an unfinished screen.

## Decision

TOAST overrides the accent font token with the clean Redaction cut. The pixel cut stays for the
TOAST wordmark. While a room's art loads, a plain loading screen covers the layout. A timer of
eight seconds removes it, so a stalled download never hides the host's controls.

## Consequences

Headings lose the grain texture. The first entry to a room shows a short loading screen.
