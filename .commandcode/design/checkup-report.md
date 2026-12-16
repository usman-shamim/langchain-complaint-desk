# Checkup Report — langchain-complaint-desk (`web/`)

- **Mode:** `/design checkup`
- **Date:** 2026-12-16
- **Scope:** post-deslop `web/` interface — phone gate, chat desk, staff login, staff credit queue.
- **Register:** Product.

## Score

**50 / 60**

**Verdict: Needs changes** — no Critical/HIGH findings remain; two MEDIUM watch items are outstanding.

## Vital signs

| # | Vital | Status | Score | Evidence |
|---|---|---|---|---|
| 1 | Intentionality | Watch | 5/10 | Tokens are wired in `globals.css` (warm neutrals, copper brand/ring, warning tokens, Plex type scale), but the input/button recipes are still hand-repeated as long utility strings across `page.tsx`, `staff/login/page.tsx`, and `staff/page.tsx`; shared `components/ui/button.tsx` is not used by these surfaces. |
| 2 | Readability | Healthy | 10/10 | IBM Plex Sans with defined `text-display/title/body/small` scale; warm neutral surface; `check.mjs` reports 0 FAIL / 0 WARN across `globals.css` (72 oklch colors). |
| 3 | Usability | Watch | 5/10 | Phone gate → chat → staff approval works; staff queue now shows customer, area, credit request, formatted amount, and approved-by context. The chat view has no persistent header naming the desk or the active phone number, so a customer cannot confirm which account the session is using after passing the gate. |
| 4 | Responsiveness | Healthy | 10/10 | Inputs are 16px on mobile (`text-base ... sm:text-body`); phone gate is a two-column grid on desktop that stacks at 390px; staff rows use a stacked-to-two-column grid. Desktop 1280×800 and mobile 390×844 screenshots inspected. |
| 5 | Speed | Healthy | 10/10 | No heavy media or client data fetching; forms are server components/actions; chat stream is the only live network path. Source + rendered-page inspection only, no Lighthouse run. |
| 6 | Accessibility | Healthy | 10/10 | Every visible form field has a programmatic `<label htmlFor>` + matching `id`; inputs and buttons have `focus-visible` ring/border tokens; status banners use `role="status"` / `role="alert"`; stage state is carried by text + color, not color alone; generated thread motion includes `motion-reduce` classes. |

## Prescriptions

No Critical or HIGH findings. The two MEDIUM watch items:

| # | Severity | Discipline | Location | Before | After | Why |
|---|---|---|---|---|---|---|
| 1 | MEDIUM | Usability | `web/app/assistant.tsx:56` (chat container) | After submitting the phone gate, the chat screen renders only banners and `<Thread />`; no desk name, active phone, or way to change account. | Add a compact chat header: product name, masked active phone (e.g. `0300-****102`), and a “Change number” action that returns to the gate, while keeping the thread viewport height correct. | A customer cannot confirm which account the desk is answering as; a mistyped phone is silent and requires a full reload to change. |
| 2 | MEDIUM | Intentionality | `web/app/page.tsx:68,77`, `web/app/staff/login/page.tsx:38,53,59`, `web/app/staff/page.tsx:81,134,240,248` | The same input recipe (`rounded-md border border-input bg-background ... focus-visible:ring-2 ...`) and primary/outline button recipe are copied across three files; the existing shared `Button` component is not used. | Extract shared `Field`/`TextInput` and button usage (or class constants tied to tokens) and reuse them across the three surfaces; keep existing visual result. | Focus/contrast fixes currently need repeating in 5–10 locations; drift is one edit away. |

## Considered but rejected

| Location | Candidate | Rejected because |
|---|---|---|
| `web/components/assistant-ui/elements/thread.aui.tsx:553` | `rounded-full` icon controls as pill-everything | Consistent circular icon-control role; no competing pill treatment elsewhere. |
| `web/app/assistant.tsx:59-75` | Inline error/warning banners | Correct inline state presentation for a stream error and a paused graph interrupt; colors are now semantic tokens. |
| `web/app/staff/page.tsx:205` | `<details>` disclosure holding raw thread UUID/tool name | Hidden by default for support debugging; primary queue row uses human-readable customer, ticket, and amount. |
| `web/app/staff/login/page.tsx:7` | `Loading staff sign-in` Suspense fallback | Brief utility fallback naming the work; no layout concern. |

## Verification

Ran:
- `node ".../design/scripts/check.mjs" /home/usman/Projects/langchain/langchain-complaint-desk/web` → 0 FAIL, 0 WARN across 1 file; 72 oklch colors, 0 hex; **26 `.tsx` component files were not read**, so their styles/contrast are not measured by the script.
- Fetched rendered phone gate (`/`) and staff login (`/staff/login`) and authenticated `/staff` over HTTP: 200 responses; labels present; queue renders `Credit approvals`, `Pending queue`, `awaiting approval`.
- Inspected desktop 1280×800 and mobile 390×844 screenshots of the phone gate: two-column composition on desktop, clean single-column stack at 390px, labeled phone field, warm copper brand accent.
- Inspected current `globals.css`, `layout.tsx`, `page.tsx`, `assistant.tsx`, `staff/login/page.tsx`, `staff/page.tsx`, `thread.aui.tsx`.

Not verified:
- Computed-style contrast for TSX component classes (script did not read them).
- Live browser keyboard Tab walk and a browser click-through of the staff approval action this pass (source + authenticated HTTP rendering checked).
- Lighthouse/performance trace.

## Next modes

- `/design surface` — add the chat session header (masked active phone / change number) and tighten real-state coverage.
- `/design finish` — final pass, consolidate shared field/button recipes, re-check.
