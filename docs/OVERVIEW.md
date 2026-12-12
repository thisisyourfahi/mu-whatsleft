# MU What's Left: how it's built and why

One public page per batch (`mu-whatsleft.com/cse-60-a-3.3`) showing everything still due, as a cork pinboard: a grid of task cards in deadline order, each spanning a different random number of columns and rows, colored by task type, with live countdowns.

| Property | What | Why | How |
|---|---|---|---|
| **Speed** | Boards load in about a second on a phone | Students open the link from a group chat on mobile data | Server-rendered page, one database read per board, countdowns run in the browser |
| **Freshness** | Edits show up for viewers within ~5 s | Nobody should act on an outdated deadline | The board checks a tiny "version" number every 5 s and reloads only if it changed; this pauses when the tab is hidden |
| **Security** | Only the creator/editors can change a thread | Stops people messing with deadlines | Google sign-in; every change re-checks your role on the server; input limits and rate limits |
| **Privacy** | Viewing and ticking need no account; no trackers | Students shouldn't have to hand over data just to see deadlines | Ticks are saved in your browser, and in your account only if you sign in; editor emails are never shown publicly |
| **Moderation** | Fake or offensive threads can be removed fast | Anyone can create a thread | Report button → email to you + /admin page where you can delete or take over |
| **Accessibility** | Works with keyboard, screen readers and reduced motion | Playful shouldn't mean unusable | Each card is a real button with a spoken label; good color contrast; animations off when the device asks |
| **Mobile-first** | Designed for phones first | That's where students will open it | 3-column grid on phones (8 on laptops), text that scales to each card, touch gestures, no double-tap zoom on cards |
| **Reliability** | Correct countdowns for everyone | Wrong times = missed exams | All times stored in UTC, entered and shown in Bangladesh time; deadline time is required |
| **Cost** | Free to run | Student project | Free tiers: Vercel (hosting), MongoDB Atlas (database), Resend (emails); only the domain costs money |
| **Longevity** | Old semesters don't clog URLs | A finished semester shouldn't stay in the way | Archive moves a thread to /archive/… and frees its URL |
| **Maintainability** | Easy to change later | You'll keep improving it | Small set of tools, typed code, tests for the tricky logic, manual backup script |

**Stack:** Next.js · MongoDB Atlas · Better Auth (Google) · Tailwind · Resend · Vercel

**How we work:** the build pauses at 4 checkpoints (look & feel → URLs & homepage → edit mode → final review) so you decide each piece before it's built. The full task list is in [BUILD_PLAN.md](BUILD_PLAN.md).
