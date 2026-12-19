---
date: 2026-12-19
plan: m0-spike
reviewer: ses_d7302e465ffenf0XD7WGnXOUtO (independent reviewer subagent)
builder: ed47bb82-6130-4b43-91d3-5c0fe5686366 (claude, prior session, commit 346f42d)
scope: src/render.ts and src/render.test.ts at 346f42d, with src/fragments.ts, src/room.ts and the counter commits as consumers
verdict: REQUEST CHANGES (two should-fix items carried; no blocking findings open)
---

# Auditor review: src/render.ts BATCH port

Requested by the M0 session (opencode ses_d730735a1ffetFFncgBhhQMQ1z). The reviewing session is
not the builder of the port and did not write the fixes. Three rounds ran. No blocking findings
remain; two should-fix findings are carried for the upstream BATCH return.

## Round 1 (commit 346f42d and the counter commit f21cba3)

Verdict: REQUEST CHANGES.

1. Blocking: existing room records lacked counter and lastBump, so the first bump produced NaN.
   Fixed in e42fc1a with hydrate in src/room-state.ts, used by load in src/room.ts, plus a test.
2. Blocking: data-bound values could become child props where prop-attr-* bypassed the URL guard
   and prop-as could pick an active element. Reproduced in workerd (href="javascript:alert(1)"
   and prop-as="script"). Fixed in e42fc1a and 046a84b.
3. Should-fix: predictable slot comments could splice child HTML into an earlier comment. Fixed
   in e42fc1a with per-pass unguessable markers and a test.
4. Should-fix: component names were not validated before entering regexes, and a quoted > in a
   self-closing component swallowed the next sibling. Both reproduced in workerd. Fixed in
   e42fc1a and 046a84b with COMPONENT_NAME validation and quote-aware expansion.
5. Should-fix: workerd returns attribute values entity-encoded, so prop-text double-escaped
   them. Reproduced in workerd. Fixed in e42fc1a with the attrsAreEncoded probe and decodeEntities.
6. Should-fix: the URL guard did not check list-valued attributes, left a template attribute in
   place when a bound value was refused, and strict mode did not report a missing data scope.
   Fixed in e42fc1a and 046a84b.
7. Note: concurrent renders are safe with a fixed registry, but refresh during a render can mix
   template generations. Carried; no consumer calls refresh mid-render.
8. Note: the port removes filesystem dependencies and keeps the depth cap. Accepted.
9. Should-fix: add regression tests for the findings. Added in e42fc1a and 046a84b; bun test
   passed 56 then 59 tests, 0 fail.

## Round 2 (commit e42fc1a)

Verdict: REQUEST CHANGES.

1. Blocking: data-bind-* still allowed event handler attributes and HTML-bearing attributes such
   as srcdoc. Fixed in 046a84b with one attrAllowed policy shared by data-bind and prop-attr.
2. Should-fix: workerd misrendered named entities beyond the small map and forwarded literal
   entity spellings lost a level. The entity table was fixed in 046a84b with the HTML4 named
   entities plus apos. The forwarded literal entity case remains open (round 3).
3. Should-fix: the URL guard split single URLs on whitespace and dropped /room/Team Toast. Fixed
   in 046a84b; only ping is split.
4. Should-fix: self-closing expansion rewrote component-looking text inside script bodies. Fixed
   in 046a84b by skipping RAW_TEXT_ELEMENT blocks.

## Round 3 (commit 046a84b)

Verdict: REQUEST CHANGES, no blocking findings. Two should-fix findings remain, both carried
rather than fixed in this run:

1. Should-fix, carried: data-bound child props still lose a literal entity spelling. A data
   value of Rock &amp; Roll forwarded to a child component displays as Rock & Roll because bound
   values and template-written attribute text share one HTML attribute round trip. A real fix
   needs a side channel for child props in the engine.
2. Should-fix, carried: the raw-text regex can mistake script markup inside a quoted prop for a
   real script element, and textarea is not treated as raw text, so a literal component tag
   inside textarea gets rewritten. A real fix needs a tokenizer-aware scan instead of a regex.

Neither is reachable from the M0 counter fragment, which uses no child props and no script or
textarea template content. Both belong in the upstream BATCH return together with the fixes.

## Checks run by the reviewer

- bun test at e42fc1a and 046a84b: 56 and 59 pass, 0 fail.
- Local workerd probes through wrangler dev confirmed legacy hydration, quoted > keeping its
  sibling, prop-text escaping once, javascript: hrefs dropped through both binding paths, &copy;
  decoding, /room/Team Toast surviving, and script bodies left untouched.
