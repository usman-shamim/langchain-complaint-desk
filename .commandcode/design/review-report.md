# Review Report — langchain-complaint-desk (`web/`)

- **Mode:** `/design review`
- **Date:** 2026-12-16
- **Scope:** customer phone gate → chat desk → staff login → staff credit approvals.

## Score

**24 / 50**

**Verdict: Block** — HIGH accessibility and prompt-fidelity findings outrank the visual scores.

## Lenses

| Lens | Score | Read |
|---|---|---|
| First impression | 5/10 | Calm and clean, but the entry screen reads as a generic shadcn form with no Sukoon Fiber character, no domain context, and default scaffold title in the browser tab. |
| Hierarchy | 6/10 | Phone gate has one clear primary action and good heading/subtitle rhythm. Staff queue is a flat stack of equal cards with no pending count, customer identity, or scan lanes. |
| Color voice | 4/10 | Monochrome shadcn neutral with one raw amber banner. No single brand accent earns attention; warning state bypasses the theme tokens. |
| Type voice | 4/10 | Geist/Geist Mono from create-next-app with default Tailwind sizes. Legible, but chosen by the template, not by the product. |
| Interaction feel | 5/10 | Streaming thread, tool cards, error and waiting banners exist. Forms lack visible focus states and proper labels; mobile input zoom is unhandled. |

**Smell lens:** PRESENT (5/10) — scaffold identity, default type, center stack, untokenized warning colours; no gradients, blur, tile grids, or stat monuments.

## Primary flow walk

1. **Arrive** on phone gate: name is visible, one action, but the page is centered with no desk context (areas, hours, outage status) and the field has placeholder-only labelling.
2. **Submit phone** → chat: messages stream, tool calls appear, ticket/ETA answers come from the DB.
3. **Ask for credit** → graph pauses; customer sees a status banner with text (good), but the banner uses untokenized amber classes.
4. **Staff signs in** at `/staff/login`: same centered form pattern, placeholder-only fields, no focus ring.
5. **Staff reviews** `/staff`: sees raw thread UUID + tool name `issue_credit` + ticket/amount, with Approve/Reject. Decision context (customer name, area, ticket summary) is missing.

## Findings

| # | Severity | Discipline | Location | Before | After | Why |
|---|---|---|---|---|---|---|
| 1 | HIGH | Accessibility | `web/app/page.tsx:31`, `web/app/staff/login/page.tsx:27,34` | Placeholder-only inputs, no `<label>` | Visible labels + matching ids; placeholder as format hint | Escalation trigger: field's purpose is not announced and disappears on input |
| 2 | HIGH | Accessibility | `web/app/page.tsx:32`, `web/app/staff/login/page.tsx:28,35` | `outline-none` on inputs, no replacement focus style | Shared focus-visible ring token on every input | Escalation trigger: Tab lands with no visible focus |
| 3 | HIGH | Voice | `web/app/layout.tsx:16-17`, `web/components/assistant-ui/elements/thread.aui.tsx:470` | "Create Next App" metadata; "How can I help you today?" welcome | Sukoon Fiber Complaint Desk metadata; desk-specific welcome copy | Prompt fidelity: scaffold identity is visible on the product |
| 4 | MEDIUM | Surface | `web/app/staff/page.tsx:107,113` | Raw UUID and `issue_credit` shown; no customer/ticket context | Operate-queue rows with customer name/area, human label "Credit request", ticket/amount, UUID demoted to details | Staff cannot scan and trust the request quickly |
| 5 | MEDIUM | Color | `web/app/assistant.tsx:65`, `web/app/globals.css` | Raw amber utility colours; no warning tokens | Warning, warning-surface, warning-border tokens in OKLCH light/dark | State colors must be semantic tokens |
| 6 | MEDIUM | Type | `web/app/layout.tsx:2-13`, `web/app/globals.css:11-13` | Geist defaults, default Tailwind scale | Chosen product typeface + defined display/title/body/small scale tokens | Type voice is currently the template's |
| 7 | MEDIUM | Accessibility | Form inputs `text-sm` (14px) | iOS Safari auto-zooms on focus under 640px | `text-base sm:text-sm` | Responsive form fields need ≥16px on mobile |
| 8 | MEDIUM | Layout | `web/app/page.tsx:13`, `web/app/staff/login/page.tsx:16` | Centered min-h-dvh stack with no domain context | Left-aligned two-column desk entry / utility shell with areas and visit hours | Center stack is an unexamined default |

## Recommendations in order

1. `/design a11y` — findings 1, 2, 7.
2. `/design deslop` — findings 3, 5, 6, 8 and the staff queue (4).
3. `/design relayout` — if staff queue needs further structure after deslop.
4. `/design finish` — final pass and verification.

## Considered but rejected

| Location | Candidate | Rejected because |
|---|---|---|
| `web/app/assistant.tsx:65` | Amber banner as card-ification | Inline interrupt status is the right component; only colors need tokens |
| `web/app/staff/page.tsx:101` | Stacked bordered sections | Approvals are discrete items; context is the problem, not the card shape |
| `web/components/assistant-ui/elements/thread.aui.tsx:553` | Rounded-full send controls | One consistent icon-control role, not pill-everything |

## Verification

- Source inspection of all active app surfaces; rendered phone gate screenshot inspected once (1280×800 Chromium).
- `check.mjs` on `web/`: 0 FAIL / 0 WARN over 1 CSS file; 26 TSX files were not read.
- Not verified: staff queue/chat screenshots this pass; computed contrast for TSX component classes.
