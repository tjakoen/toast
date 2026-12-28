---
id: 0032
status: accepted
---
# License the code under MIT

## Context
The handoff left one question open: MIT or AGPL. The repo has been MIT since the first commit, and
docs/overview.md already says TOAST is MIT licensed and built to be forked. TOAST is a Worker that
runs as a hosted service, which is the case the AGPL network clause was written for: someone could
run a modified copy as a service and never share their changes. The audience is remote teams, and
the release gate (M8) is that a stranger self-hosts it in under ten minutes.

## Decision
License the code under MIT, as it is today. Keep the LICENSE file and the README badge.

The reasons, in order of weight:
- The goal is adoption by teams, and many companies bar AGPL code from their machines and
  their cloud accounts. A copyleft licence would block the exact reader this project is for
  and the people most likely to contribute a content pack at work.
- What AGPL protects against is a company running a closed, modified TOAST as a product. That is a
  small risk for a party game with no accounts, no data and a free self-host path, and a
  competing hosted copy would still need to match the art and the content packs.
- The copyleft would cover only the code. The painted art, the prompts and the content packs
  have their own terms, and AGPL is a poor fit for them. Mixing licences across one repo
  would make the Deploy to Cloudflare story harder to explain.
- The dependencies (htmx, qrcode-generator and my own GRAIN and PANTRY) all allow MIT.

## Consequences
Anyone can fork, host, sell or close a modified copy. The project keeps no legal lever over a
commercial clone, and accepts that. The way to stay ahead of a clone is the content packs and the
games, which are the contribution paths in docs/overview.md.

This decision covers the code only. It does not settle the art. ADR 0004 stays proposed until the
image terms of the generator are confirmed to allow redistribution in a public repo, and the art may
need its own licence notice in the README.
