---
id: 0002
status: accepted
---
# Push HTML fragments, keep no game state in the browser

## Context
Sixteen games with cheating to prevent (Who Broke Prod has secret roles) and phones that drop off calls.

## Decision
The room renders HTML and pushes it over the socket with htmx out-of-band swaps. The browser shows what it was sent last.

## Consequences
A reconnect is a fresh render, secrets never reach the wrong phone, and every rule is testable on the server. Animations stay in CSS on the client.
