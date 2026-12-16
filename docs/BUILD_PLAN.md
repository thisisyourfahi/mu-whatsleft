# MU What's Left — Build Plan

Detailed, task-by-task plan for building the site. Each task has a **Done when** line where useful.
🛑 = checkpoint: stop, show what's built, and work through the next part together before continuing.

## Context

At the end of every semester, Metropolitan University students lose track of 10–15 pending items (assignments, quizzes, CTs, projects). The goal is **not** a to-do app. Each batch/semester gets one public URL (`mu-whatsleft.com/cse-60-a-3.3`) that shows everything still due, in deadline order, as a playful **cork pinboard**: a grid of rectangular task cards, each spanning a different, random number of columns and rows, each with a live countdown.

---

## A1. Locked decisions

### Viewing & ticking
- Thread URL `/<slug>`, public, no account needed. The slug is always department-batch-section-semester, e.g. `/cse-60-a-3.3` (checkpoint 2). Capitals are fixed (`/CSE-60-A-3.3` → `/cse-60-a-3.3`); anything else that doesn't match exactly is "Page not found".
- Header: thread title + **"N left"** (your un-ticked, not-expired tasks). Footer: tiny "sign in to sync ticks" / "sign out" link + "report" link.
- Cork-board background. Tasks are an ordered list by `dueAt`, laid out as a **card grid** (see "Card grid" below).
- **Front** of a card: name (big) · due date + time (small, light) · live countdown `3d 04h 12m 09s`. Under 24 h, the countdown turns red.
- **Single tap** flips the card (waits ~300 ms to rule out a double-tap). It flips back on tap or after **~8 s**. **Back**: course code · type label · description · due date.
- **Double-tap** toggles the tick: strikethrough + faded card, stays in place. **No hint**.
- Keyboard: Enter = flip, Space = tick. `touch-action: manipulation` stops double-tap zoom.
- Past deadline: "Time's up", greyed out, for **24 h**, then hidden.
- Tick storage: localStorage per browser. When signed in, **synced to the account** (union merge on sign-in).
- Board refreshes about every **5 s** while the tab is visible (polling).

### Card grid (replaces the earlier free-form shapes)
- **No circles, triangles, stars, hexagons or other shapes.** Every task is a **rectangle** in a CSS grid.
- The variety comes from each card's **span**: a random number of columns and rows, e.g. 2 columns × 3 rows, 1 column × 5 rows.
  - Columns: **3 on phones**, **8 on laptops** (5 on tablets in between, to keep cards readable).
  - Card span: **1–3 columns × 2–5 rows**, short rows (~56 px) so row spans make real height differences. A 1-column card is always at least 3 rows tall so its text fits.
  - The span is picked at random when the task is created and saved, so the board looks the same for everyone on every visit. Editors can re-roll it.
- **Strict deadline order**: cards fill the grid left→right, top→bottom by `dueAt`, with no reordering to fill gaps. Where a span doesn't fit, cork shows through as an empty gap, like a real pinboard.
- **Tiny tilt**: each card is turned a random ±1–2°, as if pinned by hand. Still clearly a grid.
- **Color by task type**: Assignment, Quiz, CT, Project, Viva and Exam each have one color; a task with no type uses plain paper. Card style is otherwise identical. Palette: earthy / muted (checkpoint 1).
- Text scales to the card's size (CSS container queries), so a narrow card stacks its countdown onto two lines instead of clipping.

### Task fields
| Field | Rules | Shown |
|---|---|---|
| Name | 1–80 chars | Front, big |
| Due date + time | Both **required**, Asia/Dhaka (UTC+6), stored UTC | Front, small & light |
| Course code | Free text, suggestions from codes already used in that thread | Back |
| Type | Optional: Assignment / Quiz / CT / Project / Viva / Exam | Back as a label; also **sets the card's color** |
| Description | Optional, ≤500, plain text, links clickable | Back |

### Accounts & roles
Google sign-in (Better Auth). Editors are invited by Google email. Admins are listed in `ADMIN_EMAILS`.

| Action | Visitor | Signed-in | Editor | Creator | Admin |
|---|---|---|---|---|---|
| View, tick | ✓ | ✓ (synced) | ✓ | ✓ | ✓ |
| Create thread (max 10) | | ✓ | ✓ | ✓ | ✓ |
| Add/edit/delete tasks, re-roll look | | | ✓ | ✓ | ✓ |
| Rename, invite/remove editors | | | ✓ | ✓ | ✓ |
| Archive, delete thread | | | | ✓ | ✓ |
| Report a thread | ✓ | ✓ | ✓ | ✓ | |
| /admin: reports, delete/take over any thread | | | | | ✓ |

- Nobody except an admin can remove the creator.
- Editing happens **on the board** via an **"Edit board" toggle** (visible to editor+ only).

### Homepage
A small board of its own (redesigned 2026-12-12): cards that explain the site and work like a board's, so tap flips and double-tap ticks. One dark card, "Don't know your board's address?", turns over to the four fields (department, batch, section, semester); once the device remembers a batch, it opens that board straight away. Your own threads (active and archived) come above the cards when signed in. No demo link (checkpoint 2).

### Archive
The creator archives → the thread moves to `/archive/<slug>-<year>` (with `-2`, `-3` added on collision), read-only; ticks still work. The original slug is freed. Visiting the old slug shows "This thread was archived → view it / create a new one" until someone reuses it.

### Moderation
A footer "report" link on every thread. Each report is saved, emailed to the admins (Resend) and listed on `/admin`.

### Typography
**Courier Prime** is the site-wide default font (self-hosted via `next/font`, weights 400/700, so it looks the same on Android, iPhone and laptops; no requests to Google). Countdowns use it too, since it's monospaced and digits never jitter. **No accent font** (checkpoint 1): stamps and titles use Courier Prime too.

### Defaults (no discussion needed)
Rate limits on edits and reports · no analytics/trackers · security headers · plain-text descriptions with clickable links · error & loading states · manual backup script (Atlas M0 has no automatic backups).

### Still open (settled at checkpoints)
- ~~Type colors, span odds, row height, accent font, flip feel~~ → settled at checkpoint 1 (see the table under Checkpoint 1 in A5)
- ~~Slug rules, homepage copy~~ → settled at checkpoint 2 (see the table under Checkpoint 2 in A5)
- ~~Edit mode details~~ → settled at checkpoint 3 (see the table under Checkpoint 3 in A5)

---

## A2. Stack

| Part | Choice |
|---|---|
| Framework | Next.js (latest, App Router, TypeScript); dev and build use **webpack** (`--webpack`), because Turbopack didn't hot-reload Tailwind changes |
| Hosting | Vercel (free Hobby) |
| Database | MongoDB Atlas M0 + official `mongodb` driver (one shared client for app + auth) |
| Auth | Better Auth: Google provider + MongoDB adapter |
| Validation | zod |
| Styling | Tailwind CSS (via `@tailwindcss/postcss`); CSS grid + container queries for the cards; Courier Prime via `next/font` |
| Email | Resend (report notifications) |
| Tests | Vitest |

---

## A3. Data model

```ts
threads {            // unique index: slug
  _id, slug, title?, ownerId, editorEmails: string[],   // emails lowercase
  tasks: [{
    id,                       // nanoid; also the tick key
    title, dueAt: Date,       // UTC
    course?, type?, description?,         // type also sets the card color
    look: { colSpan, rowSpan, tilt },     // random once at creation, saved
                                          // colSpan 1–3, rowSpan 2–5, tilt ±1–2°
    createdBy, createdAt, updatedAt
  }],
  version: number,   // +1 on every change; polled by clients
  createdAt, updatedAt
}

archives {           // unique index: archiveSlug; index: originalSlug
  _id, archiveSlug, originalSlug, title?, ownerId, editorEmails, tasks, archivedAt
}

ticks {              // unique index: { userId, threadKey }
  userId,
  threadKey,         // = thread _id (survives archiving)
  taskIds: string[], updatedAt
}

reports {            // indexes: { status, createdAt }, { expiresAt } (deletes it)
  _id, threadId, path, reason,          // "/cse-60-a-3.3" when reported; reason ≤300
  reporterId,                           // userId, or null if signed out
  status: "open" | "dismissed" | "actioned", createdAt
}

limits {             // deleted automatically at expiresAt
  _id,                                  // "edit:<user id>:<minute>", "report:ip:<scrambled>:<hour>"
  count, expiresAt
}

// Better Auth manages: user, session, account, verification
```

**Slugs:** always `department-batch-section-semester` (T3.6), so they can't clash with the site's own pages and no reserved list is needed.

**Env vars (`.env.local`, gitignored):**
`MONGODB_URI, BETTER_AUTH_SECRET, BETTER_AUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, RESEND_API_KEY, REPORT_FROM_EMAIL, ADMIN_EMAILS`

---

## A4. Routes

| Route | Purpose |
|---|---|
| `/` | Home |
| `/new?slug=` | Create thread (sign-in required) |
| `/[slug]` | Board (+ edit mode for editors) · not-found / archived notice |
| `/archive/[archiveSlug]` | Read-only archived board |
| `/admin` | Admin only: reports + thread actions (404 for everyone else) |
| `/privacy` | What's saved about people, and the contact address |
| `/api/auth/[...all]` | Better Auth handler |
| `/api/threads/[slug]/version` | Tiny JSON `{ version }` for polling (`no-store`) |

## Project structure (target)

```
app/
  layout.tsx, page.tsx, new/page.tsx, admin/page.tsx
  [slug]/page.tsx, [slug]/not-found.tsx, [slug]/opengraph-image.tsx
  archive/[archiveSlug]/page.tsx
  api/auth/[...all]/route.ts
  api/threads/[slug]/version/route.ts
lib/
  env.ts, db.ts, auth.ts, auth-client.ts, threads.ts, actions.ts,
  permissions.ts, slug.ts, time.ts, look.ts, rate-limit.ts, email.ts
components/
  Board.tsx, TaskCard.tsx, Countdown.tsx, Footer.tsx, ReportDialog.tsx
  useNow.ts, useTicks.ts, useTapOrDoubleTap.ts, usePolling.ts
  edit/EditToggle.tsx, edit/AddTaskCard.tsx, edit/TaskEditor.tsx, edit/ThreadSettings.tsx
scripts/  seed.ts, backup.ts
tests/    time, look, slug, permissions, tap-timing, tick-merge
docs/     BUILD_PLAN.md, OVERVIEW.md
```

---

## A5. Tasks

### Phase 0: Accounts (you, guided by me)
- [x] **T0.1 MongoDB Atlas**: free M0 cluster, DB user, network access `0.0.0.0/0`.
  *Done when:* connection string is in `.env.local`.
- [x] **T0.2 Google OAuth**: consent screen (External), Web client, redirect `http://localhost:3000/api/auth/callback/google`.
  *Done when:* client ID/secret are in `.env.local`.
- [ ] **T0.3 Resend**: account + API key (sandbox sender is fine until the domain exists).
  *Done when:* key is in `.env.local`.
- [ ] **T0.4 GitHub + Vercel accounts** ready (used in Phase 8).

### Phase 1: Scaffold
- [x] **T1.1** `create-next-app` (TS, Tailwind, ESLint, App Router), `git init`, `.gitignore` covers `.env*`.
  *Done when:* dev server shows the default page and the first commit is made.
- [x] **T1.2** Install `mongodb better-auth zod nanoid resend`, dev `vitest`. Add a `test` script.
- [x] **T1.3** `lib/env.ts`: zod-checked env vars, validated lazily per setting on first use, with clear errors; `.env.example`.
- [x] **T1.4** Root layout: Courier Prime as the default font, CSS-only cork background, global CSS tokens (placeholder palette, radii), `prefers-reduced-motion` base rules, empty-board home page, template assets removed.

### Phase 2: Board with fake data (`/demo`)
- [x] **T2.1** `lib/time.ts`: `dhakaToUtc(date, time)`, `utcToDhaka`, `formatDue(dueAt)` → "21 December · 10:00 AM", `countdownParts(dueAt, now)` + `formatCountdown` → "3d 04h 12m 09s", `isPastDue`, `isExpired` (past + 24 h), `isDueSoon` (< 24 h left). Fixed UTC+6 offset, no Intl, so server and browser output match.
  *Done when:* tests pass for each, including month/year boundaries.
- [x] **T2.2** `components/useNow.ts`: a single module-level 1 s ticker aligned to second boundaries, exposed via `useSyncExternalStore`; it stops when there are no subscribers. Each tick reports the whole second it was scheduled for (so timer jitter never repeats or skips a second), or the real second if the tick is very late (throttled background tab).
- [x] **T2.3** `Countdown.tsx`: tabular numerals, red under 24 h, "Time's up" when past. It renders after mount (the server shows only the date), which avoids hydration mismatches. Two unbreakable halves ("3d 04h" / "12m 09s") so it wraps cleanly on narrow cards; `role="timer"` so screen readers aren't flooded. Its temporary home-page samples were replaced by `TempCardGrid` in T2.4.
- [x] **T2.4** Card grid + card style: the board grid (3 / 5 / 8 columns, ~56 px rows, strict order with no dense packing) and the card frame (rectangle, pinned shadow, color by type, tilt, `grid-column: span N` / `grid-row: span N`, container queries so text scales).
  *Done when:* the longest allowed title + countdown fit without clipping on the smallest card (1 column × 3 rows) at 375 px and 1280 px wide.
  Built as `.card-grid` / `.card` in `globals.css`, `components/Card.tsx` (front side), `components/useLineClamp.ts` (cuts a too-long title with "…" after the lines that fit), shared types in `lib/task.ts`. Long titles are cut only on the narrowest phone cards; the full title goes on the back (T2.6). Temporary sample board: `components/TempCardGrid.tsx` on the home page.
- [x] **T2.5** `lib/look.ts`: random `{colSpan (1–3), rowSpan (2–5; ≥3 when colSpan is 1), tilt (±1–2°)}` that avoids repeating any span used by the thread's last 3 tasks. `pickLook(recent, random?)`: the 11 sizes in `SPANS` are equally likely (changed in T2.10: narrow cards more likely); tilt rounded to 0.1°; `recent` is in creation order.
  *Done when:* tests pass.
- [x] **T2.6** `TaskCard.tsx`: front/back with a CSS 3D flip (`rotateY`; a fade under reduced motion). The whole card flips in place. Auto flip back after 8 s.
  Back: course · type, full title, description, due date; it **scrolls inside the card** when the text doesn't fit (your choice). The 8 s timer restarts on every scroll of the back; the back resets to the top when it flips back. Several cards can be flipped at once. For now a single tap (or Enter) flips; T2.7 adds tap vs double-tap. `Card.tsx` was renamed to `TaskCard.tsx`.
  Not done yet: links in descriptions aren't clickable (scheduled in T7.2, decided at checkpoint 1).
- [x] **T2.7** `useTapOrDoubleTap.ts`: one tap fires after 250 ms; two taps within 250 ms fire the double-tap action only. Keyboard: Enter = flip, Space = tick.
  *Done when:* tests with fake timers pass.
  Logic is the plain `createTapClassifier` (tested in `tests/tapTiming.test.ts`); the hook wraps it. `TaskCard` takes `ticked` + `onToggleTick` from its parent (the board owns tick state; T2.8 saves it). Double-tap works on either side (a flipped card stays flipped). Ticked look: title struck through on both sides, faces at 50% opacity and greyed. Text on cards can't be selected (so double-click doesn't highlight a word).
- [x] **T2.8** `useTicks.ts` (local only for now): key `mu-whatsleft:ticks:<threadKey>`, toggle, survives reload.
  Logic in `lib/ticks.ts` (`createTickStore`, tested against a fake storage); `components/useTicks.ts` wraps it with `useSyncExternalStore`. Also: syncs across tabs (storage event); tidies ticks for tasks no longer on the board on each toggle; ignores damaged saved data; if storage is blocked or full, ticks still work for that visit (memory only). Saved ticks appear right after load (the server can't see them). One shared ID rule (`isValidTickId`, 1–64 chars) for saving and loading, so a saved tick is always read back (fixes Lab Report 3 losing its tick: the sample board had used its 80-char title as the ID; samples now use short IDs `s1`…`s11`).
- [x] **T2.9** `Board.tsx` + header ("N left") + footer placeholder; `/demo` with ~12 fake tasks covering all types, lengths and urgencies (incl. one due in 2 minutes). Remove the temporary `TempCardGrid` from the home page.
  `lib/board.ts`: `visibleTasks` (deadline order, hides tasks > 24 h past due, live while the page is open) and `countLeft` (un-ticked shown tasks; "Time's up" ones still count). "N left" starts at the full count and drops once saved ticks load. `/demo` (`components/DemoBoard.tsx`): 13 fake tasks (12 shown; one 30 h past due is hidden), looks from `pickLook` with fixed seed 2026 (`lib/random.ts`). Home is back to the placeholder with a "See the demo board →" link.
- 🛑 **Checkpoint 1** (held 2026-12-11): you try it on phone + laptop. Pick the type colors and any accent font; tune span ranges, row height, flip, back layout and tap timing. Fix contrast: the red countdown is only ~2.5–2.8:1 on the placeholder CT (orange) and Exam (purple) colors; target ≥ 4.5:1 (darker red or different type colors). Also check: a ticked card (50% opacity over cork) is clearly "done" but its small text is hard to read; real-finger double-tap and swipe-on-back on a phone. **Gap:** the locked rule says a past-deadline card shows "Time's up" *and is greyed out*; only the "Time's up" text exists so far, and it must still look different from a ticked card. **Phone layout:** with equal odds for all 11 sizes, many cards are 3 columns wide = full width on phones, so the phone board reads like a stacked list (demo: 5 of 12).

  **Decided at checkpoint 1:**
  | Topic | Decision |
  |---|---|
  | Type colors | **Earthy / muted**: Assignment `#c9d8e4` dusty blue · Quiz `#f1e3b5` manila · CT `#ecc9a8` kraft · Project `#cfdcc3` sage · Exam `#e3cbd2` dusty rose · no type `#fbf6ea` paper |
  | Countdown red (< 24 h) | `#a3161f` (≥ 5:1 on every type color) |
  | "Time's up" card | **Grey card + stamp**: plain grey at full strength, no strikethrough, tilted "TIME'S UP" stamp |
  | Ticked card | **Unchanged**: 50% faded, greyed, title struck through |
  | Card sizes | **Narrow cards more likely**: width 1 / 2 / 3 columns ≈ 45% / 35% / 20%; rows equally likely among the allowed ones for that width; the last-3 no-repeat rule stays |
  | Row height | Keep 56 px |
  | Flip & tap | Keep: 0.5 s flip, 250 ms tap wait |
  | Fonts | Courier Prime only (no accent font) |
  | Clickable links in descriptions | Build in Phase 7 (added to T7.2) |
  | Still to do by you | Real-phone check of finger double-tap and swiping a card's back |

- [x] **T2.10** Checkpoint 1 changes:
  1. `globals.css`: earthy type colors + `--danger: #a3161f`; check every color pair ≥ 4.5:1.
  2. "Time's up" look: `data-past-due` on the card → grey face (full strength) + tilted "TIME'S UP" stamp (Courier Prime); must stay distinct from ticked; reduced-motion safe.
  3. `lib/look.ts`: weighted widths (45/35/20), rows equal within a width, last-3 rule kept; update tests (bounds, no-repeat, observed weights within tolerance). The /demo layout will change (same seed, new odds).
  4. Check at 375 / 768 / 1280 px; lint, tests, build.

  Built: past-deadline grey is `--past-due: #cfcdc9`, on both faces; `Board` passes `pastDue` to `TaskCard`. The stamp (`.stamp` in `Countdown.tsx`) replaces the "Time's up" text in the countdown's place and fits all 11 sizes down to 320 px wide. Past deadline *and* ticked: stamp plus the normal ticked look. `pickLook` picks the width first (`WIDTH_ODDS`), then the rows, so real shares stay within 3 points of 45/35/20 despite the last-3 rule. `tests/contrast.test.ts` reads the colors from `globals.css` and fails if card text or the red drops below 4.5:1 on any card color.

### Phase 3: Database + real boards
- [x] **T3.1** `lib/db.ts`: cached `MongoClient` (on `globalThis` in dev); `ensureIndexes()` for all collections.
  Built: `lib/db.ts` (`getMongoClient`, `getDb`; connects on first use, so `/demo` needs no database), `lib/db-schema.ts` (database name, `INDEXES`, `ensureIndexes`; usable from scripts), `npm run db:setup` (`scripts/db-setup.mts`: checks the connection and creates missing indexes; run once per database, safe to repeat).
  Checked on the real Atlas database: connects, indexes created, a duplicate slug is refused (error 11000), transactions work (needed for T5.5).
- [x] **T3.2** `lib/threads.ts`: types + `getThreadBySlug` (drops expired tasks, sorts by `dueAt`, strips `editorEmails` for non-editors), `getArchive`, `latestArchiveFor(originalSlug)`. `scripts/seed.ts` inserts `60a-3.1`.
  Built: all loaders return public data only (no owner, editor emails or `createdBy`, for anyone); edit mode gets its own loader in Phase 5. `getArchive` keeps every task, however old, and an archive keeps its thread's `_id` so ticks still match; the board itself still hides tasks > 24 h past due, so T5.5 must turn that off for archives. Sample thread: `npm run db:seed` (add or refresh) and `npm run db:seed:remove` (`scripts/db-seed.mts`); it never touches a thread with a real owner.
- [x] **T3.3** `/[slug]/page.tsx`: lowercase redirect, renders the Board with real data. `not-found.tsx` shows the archived notice if `latestArchiveFor` finds one, else "Nobody has made /60a yet. Create it?".
  Built: the page itself shows the "archived" and "nobody has made" notes (a `not-found` file can't know the address); `app/not-found.tsx` is the plain "Page not found" for addresses that can never be threads (draft rules in `lib/slug.ts`, settled at checkpoint 2). No "Create it" button until T4.3. A thread without a title shows its address in capitals. Loaders call `await io()` first, which Next.js requires before the MongoDB driver reads the clock. Because the page streams, redirects and "not found" happen in the browser with status 200 (Next.js adds `noindex`).
  **Real data:** `npm run db:seed` now puts 60A's actual pending tasks at `/60a-3.3` (list in `scripts/db-seed.mts`); the old `/60a-3.1` sample is gone. Times are assumed (CTs 10:00 AM, rest 11:59 PM), and so is the web project's date. Still to come from you: CT syllabus and submission details, codes for AI Lab and Web.
- [x] **T3.4** `/api/threads/[slug]/version` + `usePolling`: every 5 s while visible, fetch the version; if it changed, `router.refresh()`. Pause when hidden; refetch on focus.
  Built: `lib/poller.ts` (when to check; plain logic, tested on a fake clock) + `components/LiveUpdates.tsx` (connects it to the thread page). Once a minute after 5 minutes without a tap, scroll or key press, to stay within the free hosting plan. The address returns `{ key, version }`, or `null` when the thread is gone; failed checks are ignored and retried. **Every write to a thread must do `$inc: { version: 1 }`** (T5.2, T5.4), or open boards won't notice. No "updated" message for now.
- [x] **T3.5** `scripts/backup.ts`: JSON export of `threads`, `archives`, `ticks`, `reports` (run manually or weekly).
  Built: `npm run db:backup` saves every collection to `backups/<date>_<time>.json` (gitignored: it will hold email addresses) and reads the file back to check it. Accounts are included so restored threads keep their owner; sessions, one-time codes and Google tokens are not (`lib/backup.ts`). `npm run db:restore` lists what's missing from the database, `npm run db:restore apply` puts it back; it never changes or deletes existing data. It does bring back things deleted on purpose (e.g. by moderation), so check the list first. Consider a scheduled backup in Phase 8. **T4.1:** recheck the names of Better Auth's collections and token fields against `lib/backup.ts`.
- 🛑 **Checkpoint 2** (held 2026-12-12): settle slug rules and homepage copy.

  **Decided at checkpoint 2:**
  | Topic | Decision |
  |---|---|
  | Address format | **department-batch-section-semester**, all four parts always: `cse-60-a-3.3`. A batch without sections uses `a` |
  | Departments | Fixed list: `cse` `swe` `eee` `bba` `law` `eng` `eco` `ds` (Data Science, in case it starts) |
  | Typed loosely | Only the exact address works; capitals are the one exception and are fixed automatically |
  | Who gets an address | First come, first served; unfair ones are reported and handed over by the admin (T6.3) |
  | Changing it later | Fixed once created; only the title can change |
  | New semester | A new address each semester; the create page asks for the semester like any other part |
  | Homepage headline | **"Never miss a deadline again"** / "One board per batch, with every deadline counting down." |
  | Finding a board | Four small fields (department list, batch, section, semester) + "Show my board"; remembers the last choice on that device |
  | Demo link | Removed from the homepage; `/demo` itself stays for testing |
  | Times on our own board | Still unconfirmed guesses (CTs 10:00 AM, rest 11:59 PM, web project 20 Dec). Confirm before sharing the link |

- [x] **T3.6** Checkpoint 2 changes:
  1. `lib/slug.ts`: the new format and department list instead of the draft rules; build and split addresses (for the homepage fields and `/new`). Assumed limits: batch 1–999 without leading zeros, section one letter, semester 1.1–4.3. No reserved names needed any more: no page of ours can look like `cse-60-a-3.3`.
  2. A thread without a title shows "CSE 60A · 3.3".
  3. Move our board from `/60a-3.3` to `/cse-60-a-3.3`, keeping its ID so saved ticks survive; `db:seed` uses the new address.
  4. Tests; check the old address says "Page not found".

### Phase 4: Sign-in, creating threads, tick sync
- [x] **T4.1** `lib/auth.ts` (Better Auth, Google, MongoDB adapter), `app/api/auth/[...all]/route.ts`, `lib/auth-client.ts`. Footer link: "sign in to sync ticks" ↔ "signed in as … · sign out".
  Built: `lib/auth-options.ts` (the rules, tested with a stand-in Google in `tests/auth.test.ts`), `lib/auth.ts` (`getAuth`, `getCurrentUser`), `lib/auth-client.ts` (plain requests; Better Auth's browser package isn't used, so visitors download nothing extra), `components/AccountLink.tsx`. Signed in for 30 days, renewed by visiting. Stored: name, email, Google ID; **not** stored: picture, Google tokens, IP address, browser. Signed-out visitors cause no sign-in requests or lookups, and a sign-in problem never blocks a board. Indexes for the sign-in collections, with expired sessions removed automatically. `lib/backup.ts` matches the real collection and field names. The link says just "sign in" until T4.5; "report" returns in T6.1.
  Confirmed with a real Google sign-in (2026-12-12).
- [x] **T4.2** `lib/slug.ts`: normalize, validate, reserved list. → Done in T3.6 (`parseSlug`, `buildSlug`, `DEPARTMENTS`, `SEMESTERS`).
- [x] **T4.3** `/new` + `createThread` action: sign-in gate, the same four fields as the homepage + optional title, duplicate key (Mongo 11000) → friendly "taken" message, max 10 active threads per user. Redirects to the new board. Adds the "Create it" button to the "Nobody has made …" note.
  Built: `lib/new-thread.ts` (form rules, shared by browser and server), `lib/create-thread.ts` (database), `app/new/actions.ts` (checks everything again), `components/CreateThreadForm.tsx`, `components/BatchFields.tsx` (the four fields, to reuse in T4.4). Fields travel in the address (`/new?department=cse&…`), so they survive signing in. Titles ≤ 40 characters. A new board says "No tasks yet" (`isNew`); a board whose tasks are all over still shows nothing until T7.2. Our own `/cse-60-a-3.3` stays with the seed script until edit mode (T5.3), then goes to your account.
- [x] **T4.4** Home page: headline, four fields + "Show my board" (remembers the last choice), "Create a thread", "Your threads" (owned + editor-of, active + archived). Remove the demo link.
  Built: `app/page.tsx` (ready-made except for the signed-in parts), `components/FindBoard.tsx`, `components/YourThreads.tsx` (hidden when empty), `getThreadsOf` in `lib/threads.ts`, `lib/last-batch.ts` (remembers the choice on the device). Each board's footer links to the homepage. "N open" in the list counts deadlines still ahead. Archived threads link to `/archive/…`, which comes in T5.5.
  **Redesigned (2026-12-12):** the single form became cards: slogan, find your board, flip, tick, sign in, report (T6.1), create. Built: `components/HomeCards.tsx` (the cards and their text), `HomeCard.tsx` (one card), `FindCard.tsx` (the dark one; doesn't flip back by itself), `useFlip.ts` (shared with `TaskCard`), places per screen size in `globals.css` (`.home-grid`). Ticks on these cards aren't saved. Cards are back on their front after going to another page and back.
- [x] **T4.5** Tick sync: `ticks` collection; `toggleTick` action; on sign-in, merge local + server (union) and write both. When signed in, `useTicks` uses server state with optimistic local updates.
  **Decided (2026-12-12):** ticks made while signed out are merged once per sign-in; signing out removes the account's ticks from that browser; other devices catch up when the board is opened or returned to, not every 5 s.
  Built: `lib/tick-sync.ts` (when and what to send; tested with several pretend devices), `lib/ticks.ts` (each board's saved ticks now remember what the account last had; the difference is what still has to be sent), `lib/save-ticks.ts` (database), `POST /api/ticks/[threadKey]` instead of a `toggleTick` action (one request sends and fetches, and survives closing the page), `useTickSync` and `signOutWithTicks` in `components/useTicks.ts`. A failed save stays on the device and is tried again after 30 s, when the connection returns, or at the next visit. Only tasks that exist on the board can be saved. If a sign-in runs out by itself, the ticks stay visible and are sent at the next sign-in. Boards say "sign in to sync ticks"; the homepage keeps "sign in".
- 🛑 **Checkpoint 3** (held 2026-12-12): walk through edit mode together (popover, "+" card, settings panel).

  **Decided at checkpoint 3:**
  | Topic | Decision |
  |---|---|
  | Task form | One panel: slides up from the bottom on phones, centered on laptops, board dimmed behind it. Not a pop-up beside the card |
  | Time when adding | Starts empty, with one-tap shortcuts (10:00 AM, 11:59 PM) |
  | Deadline already passed | Warn ("This has already passed. Save anyway?"), then allow |
  | Tasks over for more than 24 h | Editors can list them in edit mode ("show N past tasks"), e.g. to give a postponed exam a new date |
  | Two editors, same task | Last save wins, no warning |
  | Deleting a task | Ask first, inside the form; then it's gone for good |
  | After adding a task | "Save" closes the form; "Save and add another" clears it but keeps the course |
  | Inviting an editor | By Google email; no email is sent. Settings says to ask them to sign in with that address |

### Phase 5: Edit mode + archive
- [x] **T5.1** `lib/permissions.ts`: `roleFor(thread, user)` → `admin | owner | editor | viewer`; `can(role, action)` matching the A1 table.
  *Done when:* tests cover every row of the table.
  Built: `lib/permissions.ts` with the table's own five columns as roles: `visitor | signed-in | editor | creator | admin`. `roleFor(null, user)` gives someone's role on the site as a whole (for `/new` and `/admin`). Editors and admins are matched by email only if Google has verified it (also in "Your threads"); the creator goes by account. With `ADMIN_EMAILS` missing or wrong, nobody is an admin and everything else keeps working.
- [x] **T5.2** Task actions: `addTask`, `updateTask`, `deleteTask`, `rerollLook`. Each one: session → role check → zod → write → `version++` → `revalidatePath`. Rate limit 60 edits/min per user.
  Built (server side only; the buttons come in T5.3): `app/[slug]/actions.ts` (`addTaskAction`, `changeTaskAction`, `shuffleLookAction`, `deleteTaskAction`), `lib/edit-tasks.ts` (role check + database), `lib/task-fields.ts` (form rules, shared with the browser), `lib/limits.ts` (counts in the database, because Vercel's servers don't share memory; reusable for T6.1). `refresh()` instead of `revalidatePath`, since nothing is cached on the server. Send only changed fields to `changeTaskAction`, so two editors overwrite each other only on the same field. At most 100 tasks per board; course codes up to 30 characters; a deadline more than a year away is refused as a mistyped year. Past deadlines are accepted: **the form has to ask first** (T5.3).
- [x] **T5.3** UI: `EditToggle` (editor+ only), `AddTaskCard` (dashed "+" card, first in the grid), `TaskEditor` panel (name, date, time, course with suggestions, type, description, re-roll span, delete with confirm). In edit mode, a tap opens the editor instead of flipping.
  Built: `components/EditMode.tsx` ("Edit board" / "editing · done", the add card, past tasks), `components/TaskForm.tsx` (the panel, a native `<dialog>`), `getPastTasks` in `lib/threads.ts` (also decides who sees "Edit board"; sent as a promise, so the board never waits for the sign-in check). Shuffling changes the card at once, without Save. While editing, ticks are hidden and cards don't flip. "settings" joins the bar in T5.4. Closing with the close link or Esc drops what was typed; a tap beside the panel closes it only if nothing was changed. `/cse-60-a-3.3` now belongs to the user's account, so `db:seed` no longer touches it.
- [x] **T5.4** `ThreadSettings` panel: rename, editor list (invite/remove by email; the creator can't be removed), Archive (creator), Delete (creator, typed confirmation). Deleting a thread also deletes everyone's `ticks` for it (same for T6.3).
  **Decided (2026-12-12):** at most 20 editors per board; editors see each other's addresses, visitors never do; deleting needs the board's address typed.
  Built: `components/ThreadSettings.tsx` (each part saves on its own), `lib/thread-settings.ts` (database), `lib/settings-fields.ts` (what's valid), actions in `app/[slug]/actions.ts`. The panel, "are you sure?" box and sending of edits are shared with the task form in `components/Sheet.tsx`. Editors' addresses are fetched when the panel opens, so they aren't part of any page; editors aren't told the creator's. Editors can remove themselves (asks first). Deleting the thread and its ticks is one transaction; afterwards the creator lands on the homepage. Changing editors raises the version, so a new editor's open board shows "Edit board" by itself. The Archive button comes with T5.5.
- [x] **T5.5** Archive: `archiveThread` copies the thread to `archives` as `<slug>-<year>` (+ collision suffix) and deletes it from `threads`, in a transaction. `/archive/[archiveSlug]` is a read-only board (no polling, no edit).
  **Decided (2026-12-12):** no undo, so it asks first (without typing the address); the old address is free for anyone; ticks are kept and still work on the archive.
  Built: `archiveThread` in `lib/thread-settings.ts`, "Archive this board" in the settings, `app/archive/[archiveSlug]/page.tsx`. The year is Bangladesh's. The thread is taken out and copied in one transaction, so a last-second edit isn't lost and archiving twice at once can't happen. An archive shows "Archived 12 December 2026" instead of "N left", and every task, so most cards are grey with "Time's up". The note at the old address also links to "Make a new board here". Edits that move someone off the board return `goTo`. Only an admin can delete an archive (T6.3); nobody can change one.

### Phase 6: Moderation
- [x] **T6.1** Footer "report" link → small dialog (reason ≤300) → `reportThread` action. Max 3 reports/hour per reporter, deduplicated per thread. Also add the homepage's "See something wrong?" card.
  **Decided (2026-12-12):** no sign-in needed; archives can be reported too; a signed-in person's report is saved with their account (the panel says that admins will see their name and email); a signed-out person is only counted, by a scrambled IP address that's deleted within about an hour and never saved with the report.
  Built: `components/BoardFooter.tsx` (shared by boards and archives), `components/ReportLink.tsx` (link and panel), `reportThreadAction` in `app/[slug]/actions.ts`, `lib/report-thread.ts` (limits and saving), `lib/report-fields.ts`, tests in `tests/report.test.ts`. "An hour" is a clock hour, like the edit limit. People on one network (e.g. the campus Wi-Fi) share the limit while signed out. Admins don't see the link. **For T6.3:** `path` is where the board was when reported; find it by `threadId`, which archiving keeps. `reporterId` is null for signed-out people.
- [ ] **T6.2** (after going live: checkpoint 4) `lib/email.ts`: email every `ADMIN_EMAILS` address via Resend with the thread link, reason and time. If email fails, the report is still saved.
- [x] **T6.3** `/admin` (admin only, else "Page not found"): open reports → Dismiss / Delete / Take over / open the board. Works on archives too, except taking over. Done before T6.2.
  **Decided (2026-12-12):** taking over removes the old creator and all editors, and keeps the tasks; an admin can open any board or archive by its address, reported or not; a report is deleted 90 days after it's dealt with.
  Built: `app/admin/` (page and actions), `components/AdminBoards.tsx`, `components/OpenBoardForm.tsx`, `components/DeleteForm.tsx` (typed confirmation, shared with the board settings), `lib/admin.ts`, `addressIn` in `lib/slug.ts`, tests in `tests/admin.test.ts`. Everything in `lib/admin.ts` takes an `Admin`, which only `getAdmin` hands out, and each action checks again. Reports are grouped by board, the newest 200 at most, with the sender's name and email if they were signed in. Dismissing closes only the reports the admin saw; deleting or taking over closes all open ones for that board. Reports on a board its creator deleted stay until dismissed. Nothing on the site links to `/admin`. The index on `reports.expiresAt` needs `npm run db:setup` on any new database.

### Phase 7: Polish
- [x] **T7.1** `opengraph-image.tsx` per thread, on cork, for group-chat previews.
  **Decided (2026-12-12):** the picture shows only the board's name, "See what's left" and the site's name. No task count or next deadline: chats keep the picture they fetched, so those would go out of date. Every other page, archives included, shares one "MU What's Left" picture.
  Built: `app/[slug]/opengraph-image.tsx`, `app/opengraph-image.tsx`, `lib/preview.ts` (wording and sizes), `lib/preview-image.tsx` (drawing), `assets/` (Courier Prime with its licence, the cork), tests in `tests/preview.test.ts`. An address with no board gets the shared picture. A title the font can't draw (Bangla, emoji) is replaced by the address, e.g. "CSE 60A · 3.3". Sent as a JPEG of about 100 KB, as the PNG was about 1.5 MB, too big for WhatsApp; that uses `sharp`, which Next.js already brought in. Browsers and Vercel keep a picture for 5 minutes. `metadataBase` in `app/layout.tsx` comes from `BETTER_AUTH_URL`. Still to check once live (T8): how it looks in Messenger and WhatsApp.
- [x] **T7.2** Empty board ("Nothing left. Go sleep."), `error.tsx`, `loading.tsx`, favicon. Clickable links in task descriptions (a tap on a link opens it and doesn't flip or tick the card).
  **Decided (2026-12-12):** "Nothing left. Go sleep." replaces "0 left" both when every task is over and when this visitor has ticked everything; a board without its first task still says "0 left" and "No tasks yet." The "Loading…" note stays as it is, so there's no `loading.tsx`. The icon is "MU" on a paper card. Links are shortened.
  Built: `leftNote` in `lib/board.ts`, `app/error.tsx` (paper note, "Try again"), `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`, `lib/links.ts` with `tests/links.test.ts`. Text starting with `https://`, `http://` or `www.` becomes a link and opens in a new tab. Its label always has the whole name of the site it really goes to, so a link can't pretend to lead elsewhere, and is cut after 28 characters.
  Also fixed: if the first connection to the database failed, every later request failed at once until the server restarted, so "Try again" couldn't help. `getMongoClient` in `lib/db.ts` now drops such a client and makes a new one, and `getAuth` follows. Tested on a production build by cutting off the database and bringing it back.
- [x] **T7.3** Accessibility: accessible name per card ("Final Exam, due 21 December 10:00 AM, 3 days left, not done"), focus rings, contrast ≥ 4.5:1 for every palette pair, reduced-motion pass.
  **Decided (2026-12-13):** a "Mark as done" button on each card, for screen readers and shown when reached with the keyboard, because a screen reader's double-tap is a press; a card turned by keyboard or screen reader stays open until it's turned back or left (taps keep the 8 s); ticked cards fade to 65% instead of 50%; the keyboard outline is a dark line with a light edge instead of blue.
  Built: `components/useTickableCard.ts` (taps, keys and screen readers, shared by `TaskCard` and `HomeCard`), `flipAndStay` and `focusProps` in `components/useFlip.ts`, `lib/task-label.ts` ("Final Exam, due 21 December, 10:00 AM, 3 days left, not done"), `timeLeft` in `lib/time.ts`. Each side of a card is now separate for a screen reader, as everything inside a button is only its name, so links there couldn't be reached. A ticked card's title and the outline are covered by `tests/contrast.test.ts`; a ticked card's small date stays below 4.5:1. The axe checker finds nothing on a board (both sides, edit mode, task form, report panel), the homepage or `/new`. Not tried yet with a real screen reader (TalkBack, VoiceOver).
- [x] **T7.4** Security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`). Review that no editor emails leak to non-editors in page props.
  **Decided (2026-12-13):** scripts may only come from our own site, but the small ones Next.js writes into each page are allowed (`'unsafe-inline'`), because the strictest rule would mean building every page from scratch for every visit. Only the homepage may appear in search engines; boards stay public to anyone with the address.
  Built: `lib/security-headers.ts`, used by `next.config.ts` for every address; also no "X-Powered-By", no framing by other sites, and other sites don't learn which board someone came from. `robots` is off in `app/layout.tsx` and on in `app/page.tsx`. Checked on a production build: scripts, requests and pictures from elsewhere are blocked, our pages break no rule, and Google sign-in still opens (dev server). With a throwaway board and archive opened signed out, as a stranger, an editor and the creator, no page held anyone's email, or anyone else's name or account ID; only editors got the past tasks.
- 🛑 **Checkpoint 4** (held 2026-12-13): full review before going live. Walked through a production build as a creator, an editor (at phone width) and an admin: creating a board, adding tasks, inviting an editor, live updates, ticking, reporting, archiving and `/admin` all worked. Nothing secret in the repository or its history, no known vulnerabilities in the packages.

  **Decided at checkpoint 4:**
  | Topic | Decision |
  |---|---|
  | Wording | "Board" everywhere people can see it; "thread" only in the code |
  | Privacy page | `/privacy`, linked from the homepage (Google requires it before everyone can sign in) and from every board. Contact: the user's own email |
  | Report emails (T6.2) | After going live. Until then, check `/admin` by hand |
  | Test database | Keep one database for both the live site and testing |
  | Sign-in limit | Left as it is: at most 3 sign-ins per 10 s from one network (Better Auth's default), so a class on the same Wi-Fi may see "Sign-in couldn't start" and has to try again |
  | Unused sign-in addresses | Left as they are: a signed-in person can change their own name, or save a picture link, with a hand-made request to `/api/auth/update-user` |

- [x] **T7.5** Checkpoint 4 changes: the wording, and `app/privacy/page.tsx`. It describes what's saved about people, so whatever changes that has to change the page and its date too.

### Phase 8: Deploy
- [x] **T8.1** Push to GitHub, import in Vercel, set env vars, `BETTER_AUTH_URL` = production URL. (`/cse-60-a-3.3` already has a real owner: T5.3.)
  **Decided (2026-12-13):** the free `….vercel.app` address first, to test on; the link is shared once `mu-whatsleft.com` is attached (T8.3), because ticks of people who aren't signed in stay behind when the address changes. Every push to `main` goes live by itself.
  `web/vercel.json` runs the site in Mumbai (`bom1`), where the database is. A clean clone builds without any settings except `BETTER_AUTH_URL`. In Vercel: Root Directory `web`; settings for Production only, as there's one database and previews would use it; a `BETTER_AUTH_SECRET` of its own.
  **Live since 2026-12-13** at https://mu-whatsleft.vercel.app (no `www.`: Vercel's free addresses don't have one, and browsers show a certificate error). Checked: every page, our board's 7 tasks, security headers, the preview picture's address, the version check (about 0.2 s), and that "sign in" reaches Google's sign-in page. A setting changed in Vercel only counts after a redeploy.
- [ ] **T8.2** Add the production redirect URI in Google (`https://mu-whatsleft.com/api/auth/callback/google`); check the App name under Google Auth Platform → Branding says MU What's Left (it said "pawsome" on 2026-12-12); add the homepage and `/privacy` links under Branding; publish the consent screen (until then only listed test users can sign in).
- [ ] **T8.3** (postponed) Attach `mu-whatsleft.com` (when bought); verify the Resend domain sender.
  **Decided (2026-12-13):** no domain for now; `mu-whatsleft.vercel.app` is the address to share. When switching later: attach the domain, with `www.` and the old address redirecting to it; change `BETTER_AUTH_URL` and redeploy; add the new redirect address in Google and change the links under Branding. Nothing in the code has the address in it. Everyone has to sign in again, and ticks of people who aren't signed in stay behind on the old address.

### After going live
- [x] **Double-tap didn't tick on a real phone** (2026-12-13). Two causes, both reproduced with real touch events: the 250 ms ran until the second tap *lifted*, which a finger often misses; and phones that report touches without a size were taken for a screen reader (from T7.3), so there no tap could tick. Now the second tap has 300 ms to start, and only Apple devices are believed about a touch without a size (VoiceOver).
- [x] **Viva** added as a task type (2026-12-13), lavender `#cfc6e6`. A new type needs only `lib/task.ts`, its color in `app/globals.css`, and its name in `tests/contrast.test.ts`.
- [x] **Who made it, and views** (2026-12-16), in the small print under a board or archive.
  **Decided:** first names only, shown to everyone (until now a board didn't say who made it); editors in a dropdown, without those who haven't signed in yet, as they have no name; every opening counts as a view; everyone sees the number, which starts at 0.
  Built: `lib/first-name.ts`, `lib/made-by.ts`, `lib/views.ts`, `app/api/views/[threadKey]`, `components/ViewCount.tsx`, `BoardFooter`. `/privacy` says both.
  On laptops (1024 px and up) the line sits at the top right of the page, and its list opens over the board; on phones and tablets it stays at the bottom. It's one element moved by CSS, so a view is counted once.
- [x] **`/developed-by`** (2026-12-16): the pictures, and the name and line under each, were chosen by the user. The cards flip like a board's (`PhotoCard.tsx`, using `useFlip`), with nothing to tick. Linked next to "privacy" on the homepage and every board.

---

## A6. Verification

**Vitest:** time, look, slug, permissions (every role × action), tap/double-tap timing, tick merge.

**Browser (built-in pane), at 375 px and desktop width:**
- Cards readable front and back at every span; grid keeps strict deadline order; countdowns tick; tap flips, flips back after 8 s; double-tap ticks without flipping.
- Ticks survive reload; incognito starts clean; sign in on a second browser and the ticks merge.
- Edit in browser A, and it appears in browser B within ~5 s.
- Roles: visitor (no Edit toggle), editor (no Archive/Delete), creator (all), stranger calling an action directly (rejected), admin (`/admin` works; others get 404).
- Archive: the old slug shows the notice, the archive URL is read-only, and the slug can be created again.
- Report: saved in the DB, email arrives, admin can dismiss/delete.
- A task due in 1 min becomes "Time's up", then disappears after 24 h (tested with a faked clock).

**After deploy:** Google sign-in works on production; a thread link pasted in Messenger/WhatsApp shows the preview card.
