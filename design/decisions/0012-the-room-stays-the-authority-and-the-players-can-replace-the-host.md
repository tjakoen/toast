---
id: 0012
status: accepted
---
# The room stays the authority, and the players can replace the host

## Context
The request was for a data model like a blockchain: every member shares the data, and the room's data stays recoverable until everyone has disconnected. Two real risks sit behind it. The host screen is one browser holding one secret key, so losing that device loses control of the room. And the room's data lives in one place, so losing that place loses the game.

A pure peer-to-peer mesh was considered and rejected. TOAST has no player cap, and a mesh needs a connection from every player to every other player, which does not scale past a few dozen. It also needs a signalling server for the first handshake, so it is not serverless, and it has no single order for events, which the rules in room-state.ts depend on.

## Decision
The Cloudflare room stays the one authority. The Durable Object already writes the whole room to its own storage on every change, so the data survives every player disconnecting and comes back when anyone returns. That already meets the recoverability goal, and it holds even after the last player leaves.

What the Durable Object cannot survive is the host device vanishing. So the players now govern the host:

1. When the host screen has been gone for 20 seconds, the room opens a vote on the phones.
2. Each online player has one vote that they can change. More than half of the players who are online make a winner.
3. The winner's phone receives a fresh host key and opens the host screen with it. The old key stops working, so the old host screen cannot return and take over by surprise.
4. If the host comes back before a winner exists, the vote closes and nothing changes.

The rules are pure and tested in room-state.ts (openElection, voteHost, electionWinner, handOver, closeElection). The room only stores the vote and delivers the key to the winner's own socket.

Client-held copies of the room, a signed snapshot every phone keeps and can offer back to restore a lost room, are designed but not built. They guard against losing the Durable Object's storage, which Cloudflare does not do in normal operation. Building them needs a signing secret in the Worker's environment, because without a signature any phone could forge a room. They wait for a reason to exist.

## Consequences
A room outlives its host. A game never has to end because one laptop closed. The vote is a majority of the players present, so a room of two needs both to agree, and a lone player wins by voting for themself. A player who was not paying attention can be voted host and will see a prompt they did not ask for. They can ignore it, and the room carries on without a host screen until someone is chosen again.

## Open questions
Whether a returning old host should be able to challenge a handover. Whether a vote should also open when the host screen is present but idle. Whether the signed snapshot should be built when the first real storage-loss case appears.

## Update: seats carry a secret

An independent audit on 2026-12-21 found that a player id is public to everyone in the room, so any phone could join under another player's id, take that seat and its vote, and with enough of them win the host vote and receive the new host key. A seat now has a secret. The phone makes one and keeps it in localStorage under toast:seat, sends it with every join, and the room keeps it server-side in RoomState.seats, never in a fragment. Joining an existing id with the wrong or a missing secret fails with "That seat belongs to someone else." A socket that moves to another id also frees the old seat, so one client cannot build a majority from ghost seats. A seat created without a secret, which only tests and bots do, stays open.
