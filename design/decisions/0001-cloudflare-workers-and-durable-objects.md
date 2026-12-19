---
id: 0001
status: accepted
---
# Host on Cloudflare Workers with one Durable Object per room

## Context
A party game needs a server that holds a room's state and pushes to every player at once. The team should be able to self-host for free.

## Decision
Static assets and a thin Worker in front, and one Durable Object per room using the WebSocket hibernation API.

## Consequences
An idle room costs nothing and a busy one is a single object, so there is no shared database to scale. BATCH runs on Bun, which Workers does not, so its HTMLRewriter composition is ported rather than reused as is (see the overview).
