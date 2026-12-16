# MU What's Left: progress

As of 16 Dec 2026: the site is live at https://mu-whatsleft.vercel.app and every planned task is built, except report emails (T6.2) and the domain (T8.3), both postponed. Full task list and decision tables: [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).

One public board per batch and semester (`/cse-60-a-3.3`) showing every pending task as a card on a cork board, in deadline order, with live countdowns. Not a to-do app.

## How we work

1. Lay out one task and its open choices, then **wait for a yes** before writing code.
2. Build and test it. **Don't commit.** Report the changed files; the user reviews in VS Code.
3. Commit only when asked, then lay out the next task. Stop at each 🛑 checkpoint.

## Done

- **Phase 1:** Next.js app in `web/`, Vitest, lazy env checks, cork layout, Courier Prime.
- **Phase 2:** card grid, flip, countdown, tap/double-tap, ticks in the browser, `/demo`. Checkpoint 1.
- **Phase 3:** MongoDB Atlas, thread page with real data, live updates, backups. Checkpoint 2 (addresses, homepage text).
- **Phase 4:**
  - T4.1 Google sign-in, confirmed with a real account
  - T4.2 address rules (done in T3.6)
  - T4.3 `/new`, creating threads
  - T4.4 homepage: find your board (four fields, remembered on the device), "Create a thread", "Your threads"
  - T4.5 tick sync: when signed in, ticks are saved to the account
  - Checkpoint 3 (edit mode; decisions below)
- **Phase 5:**
  - T5.1 permissions: `roleFor` and `can`
  - T5.2 adding, changing, shuffling and deleting tasks (server side)
  - T5.3 edit mode on the board: add, change, shuffle, delete, past tasks
  - T5.4 board settings: title, editors, deleting the board
  - T5.5 archiving: `/archive/cse-60-a-3.3-2026`, read-only
- **Homepage redesign** (between phases): cards that explain the site, with the form on the back of a dark one
- **Phase 6:**
  - T6.1 reporting a board: "report" in the footer, saved in `reports`
  - T6.3 `/admin`: open reports, and dismiss, delete or take over any board
- **Phase 7:**
  - T7.1 link previews: a board's name on cork, one shared picture for every other page
  - T7.2 "Nothing left. Go sleep.", error page, "MU" icon, clickable links in descriptions
  - T7.3 accessibility: spoken card labels, "Mark as done" button, cards stay open for keyboards, clearer outline
  - T7.4 security headers, only the homepage in search engines, checked that no private data reaches pages
  - Checkpoint 4 (full review), T7.5: "board" instead of "thread" in all visible text, `/privacy`
- **Phase 8:**
  - T8.1 live on Vercel, in Mumbai
  - T8.2 signing in works on the live site, confirmed by the user (publishing the Google app is still to do)
- **After going live:**
  - Double-tap fixed on phones (`1909341`), checked on the live site with simulated touches
  - "Viva" added as a task type, with a lavender card (`6f58139`)
  - On each board and archive: who made it, with a list of its editors, and how often it was opened (`f9cbaae`). At the top right on laptops (1024 px and up), at the bottom below that
  - `/developed-by`, linked next to "privacy": Fahiyan's and Claude's cards

610 tests, typecheck, lint and build pass.

## Pick up here

Nothing is being built right now. Everything up to `dba6571` is pushed and live.

**To do before the link spreads (the user):**
1. Fix the task times on `/cse-60-a-3.3`. They're guesses.
2. Google Cloud → Google Auth Platform: under Branding, the app name "MU What's Left" (it showed "pawsome") and the homepage and `/privacy` links; then Audience → Publish app. Until then only test users can sign in.
3. Try double-tap on the phone where it failed, after reloading the board. If it still fails, ask which phone and browser (or Messenger/WhatsApp), and what the card does.
4. Send the link in Messenger and WhatsApp to check the preview.

**Not confirmed yet:** that `/admin` opens with the user's own account (it needs their Google email in `ADMIN_EMAILS`, in Vercel and in `web/.env.local`); how the report panel looks to someone signed in with a real account; saving a Viva task on a real board.

**Can be built next, when the user wants it:** T6.2, report emails. It needs a Resend key. Suggested, not decided: leave the reporter's name out of the email, and send one email per report. Until then, look at `/admin` by hand.

## Key decisions

| Topic | Decision |
|---|---|
| Address | Always `department-batch-section-semester`, fixed once created, first come first served. Only capitals are corrected |
| Departments | cse swe eee ds bba law eng eco; semesters 1.1 to 4.3 |
| Cards | Rectangles only, 1–3 columns × 2–5 rows, saved per task; narrow ones likelier (45/35/20%). Strict deadline order, gaps allowed. Grid 3/5/8 columns |
| Colors | By task type (Assignment, Quiz, CT, Project, Viva, Exam), earthy palette; no type is plain paper; countdown red `#a3161f` under 24 h. Text contrast ≥ 4.5:1 |
| Gestures | Tap flips (back after 8 s), double-tap ticks. The second tap has 300 ms to *start* (as on Android), not to finish. Enter / Space on a keyboard. No hint |
| Accessibility | Screen readers hear a card in one sentence and get a "Mark as done" button, which others only see when they reach it with the keyboard. A card turned that way stays open until they leave it. Ticked cards fade to 65% |
| Past deadline | Grey card + "TIME'S UP" stamp for 24 h, then hidden. Archives keep every task |
| Times | Bangladesh time, stored in UTC; a time is always required |
| Viewing | Always public, no account. A sign-in problem must never block a board |
| Homepage | A small board: cards flip and tick like real ones (ticks not saved). The dark card holds the form, or opens the remembered batch's board. "Your threads" on top when signed in |
| Edit mode | One panel for the task form (bottom on phones, centered on laptops). Time starts empty with shortcuts. Past deadlines: warn, then allow. Past tasks listed for editors only. Last save wins. Deleting asks first. "Save and add another". Editors are invited by Google email, no email sent |
| Tick sync | Ticks made signed out merge once, at sign-in. Signing out clears the account's ticks from that browser. Other devices catch up on open or return. Nobody else can see someone's ticks |
| Privacy | Keep name, email, Google ID only. No picture, tokens, IP or browser (except the scrambled IP under Reports). Nobody is shown the creator's email. Editors' emails are shown only to people who can edit that board, and only in its settings |
| Made by | The first name of the creator and of each editor who has signed in, for everyone, at the top right on laptops and at the bottom on phones and tablets. "Md.", initials and the like are skipped. Never an email or full name |
| Views | Every opening counts, also a refresh or coming back; live updates and link previews don't. Only a number is saved. Everyone sees it. Counted from 0 since 2026-12-16; an archive keeps counting |
| Rights | Editors do everything except archive and delete. Editors can remove themselves and each other. Deleting a board needs its address typed. Max 10 threads per person, 100 tasks and 20 editors per thread, 60 edits a minute. Editors and admins count only with an email Google has verified |
| Archiving | Creator only, asks first, no undo. Address plus year ("-2" if taken). Every task stays, ticks still work, the old address is free for anyone |
| Reports | Anyone, signed in or not, also on archives. A signed-in person's account goes with the report, and the panel says so. 3 an hour per person, the same board once. Signed-out people are counted by a scrambled IP, deleted within about an hour, never saved with the report |
| Admin page | Only for `ADMIN_EMAILS`; everyone else sees "Page not found". Any board or archive can be opened by address. Taking over removes the old creator and all editors, keeps the tasks. Reports are deleted 90 days after they're dealt with |
| Link previews | The board's name, "See what's left" and the site's name. Nothing that changes, since chats keep old pictures. Archives and all other pages share one picture |
| Nothing left | "Nothing left. Go sleep." replaces "0 left" when every task is over, or this visitor has ticked everything |
| Links in descriptions | Open in a new tab, shortened, always with the whole name of the site they go to |
| Privacy page | `/privacy`. It must stay true: change it, and its date, with whatever is saved about people |
| Developed by | Two instant photos that flip to a description: the user's own picture, and Claude Code's mascot (the user's choice; it's Anthropic's). They stay on their back until turned again. The user's picture is cropped to 560 px, without hidden photo data |
| Wording | "Board" in everything people see; "thread" is only used in the code |
| Left as is | Sign-in: 3 per 10 s from one network. Better Auth's unused addresses stay on. One database for live and testing (checkpoint 4) |
| Search engines | Only the homepage. Boards and archives ask to be left out, but stay public |
| Scripts | Only from our own site: `lib/security-headers.ts`. Using anything from another site (a font, a picture, analytics) means allowing it there first |
| Hosting | Vercel, in Mumbai next to the database. Every push to `main` goes live. On the free address, `mu-whatsleft.vercel.app`; buying `mu-whatsleft.com` is postponed (T8.3) |
| Live updates | Check a version number every 5 s; once a minute when idle; paused when hidden |

## File structure

```
docs/            BUILD_PLAN.md (tasks, decisions), OVERVIEW.md (short, for the user)
backups/         gitignored
web/
  app/           page (home), new/ (page + actions), [slug]/ (page + actions), demo/, privacy/, developed-by/, admin/ (page + actions), not-found, error
                 archive/[archiveSlug] (read-only board)
                 opengraph-image (preview picture; [slug]/ has its own)
                 api/auth/[...all], api/threads/[slug]/version, api/ticks/[threadKey], api/views/[threadKey]
  assets/        font and cork for the preview pictures
  components/    Board, TaskCard, Countdown, LiveUpdates, AccountLink, BatchFields,
                 CreateThreadForm, YourThreads, PaperNote,
                 BoardFooter, ViewCount, ReportLink,
                 HomeCards (homepage), HomeCard, FindCard, FindBoard (its form),
                 EditMode, TaskForm, ThreadSettings, DeleteForm, Sheet (shared panel),
                 AdminBoards, OpenBoardForm (admin page), use*.ts hooks
  lib/           pure rules:  slug, new-thread, board, look, time, task, task-label, first-name, task-fields, settings-fields, report-fields, ticks, tick-sync, poller, preview, links, backup
                 server only: db, env, auth, threads (loading), made-by, views, create-thread, save-ticks, permissions,
                              edit-tasks, thread-settings, report-thread, admin, limits, preview-image
                 config:      security-headers (for next.config.ts)
                 sign-in:     auth-options (rules), auth-client (browser requests)
  scripts/       db-setup, db-seed, db-backup, db-restore (share with-db)
  tests/         Vitest, one file per area
```

Commands, run in `web/`: `npm run dev | test | lint | build`, `db:setup` (after changing indexes), `db:seed`, `db:backup`, `db:restore [apply]`.

## Gotchas

**Next.js 16**
- It differs from older versions: read `web/node_modules/next/dist/docs/` before using an API.
- Call `await io()` before any database query or clock read; put request-time parts in `<Suspense>`.
- Dev and build use `--webpack`; Turbopack didn't reload Tailwind changes.
- Streamed pages redirect and show "not found" with status 200. That's expected.
- Constants from a `"use client"` file (e.g. `FIELD`) can't be used in a server component: types and lint don't catch it, the styling just disappears.
- The build doesn't notice files read with `readFile`, so Vercel would leave them out. List them under `outputFileTracingIncludes` in `next.config.ts`.

**Data**
- Every write to a thread must `$inc: { version: 1 }`, or open boards won't notice. Only counting a view (`lib/views.ts`) must not, or every visit would reload them all.
- Opening any board counts a view in the live database, also from `localhost`.
- Files used by `scripts/` can't import `server-only` code, except as types.
- Ticks are keyed by the thread's `_id`, so moving or archiving must keep it. Deleting a thread must delete its `ticks`.
- Call `getMongoClient()` / `getDb()` each time, never keep the result: a client whose first connection failed is replaced.
- There's one database, used for real data. Tests on it must clean up after themselves.
- `.env.local` is secret: check its format without printing values. Next.js and Node parse it differently.

**Live site**
- Every push to `main` goes live in about a minute; a failed build leaves the old version up. A tab that's already open runs the old version until it's reloaded.
- A setting changed in Vercel only counts after a redeploy. `BETTER_AUTH_URL` must be the full address (`https://…`), or the build fails.
- The address has no `www.`: with it, browsers show a certificate error.
- Account deletion requests (promised on `/privacy`) are done by hand in Atlas.

**Testing**
- Mouse clicks don't show touch problems. Some phones report a touch without a size (so that alone doesn't mean a screen reader), and fingers are slower than a mouse. Send real touches: Chrome with `--remote-debugging-port`, `Input.dispatchTouchEvent`.
- A hidden browser pane doesn't paint, so streamed content looks missing: take a screenshot first.
- For signed-in checks: add throwaway users, sessions and a board (e.g. `eco-999-z-4.3`) straight to the database with a temporary script, sign the session cookie with `BETTER_AUTH_SECRET`, and remove it all afterwards. Compare collection counts before and after, and match only your own test addresses: real people use this database.
- For a test person, use `http://selftest.localhost:3005` with a production build; cookies on `localhost` are shared across ports with the user's own sign-in. Use a new name for each person (`karim.localhost:3005`): a renewed sign-in cookie can't be replaced from the page.
- Windows PowerShell 5.1: commit with `git commit -F <file>`; `Invoke-WebRequest` drops Cookie headers.

**Our board**
- `/cse-60-a-3.3` holds the batch's real tasks and belongs to the user's account, so edit it on the site; `db:seed` refuses to touch it. **Times are guesses** (CTs 10:00 AM, rest 11:59 PM; web project's date too), so it's not ready to share.

## Still open

**Waiting on the user,** besides the list under "Pick up here": CT syllabus, codes for AI Lab and Web; trying swiping a card's back, and the task form with the keyboard open on a real phone; trying a board with a screen reader (TalkBack on Android: Settings → Accessibility).
