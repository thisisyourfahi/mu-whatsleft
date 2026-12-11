"use client";

// TEMPORARY (T2.4, extended in T2.6): a sample board to check the card grid,
// spans, type colors, text fitting and the flip/back on the home page.
// Removed in T2.9, when /demo has the real board. Looks are hand-picked here
// so the board shows a fixed spread of sizes; real tasks use pickLook (T2.5).

import { useState } from "react";
import type { Task } from "@/lib/task";
import { TaskCard } from "./TaskCard";
import { useNow } from "./useNow";
import { useTicks } from "./useTicks";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// The longest allowed title (80 characters), on the smallest card (1 × 3).
const LONGEST_TITLE =
  "Lab Report 3: implement and benchmark AVL vs red-black trees on 1M random keys!!";

// A near-maximum description (~480 characters), also on the smallest card,
// to check that the back scrolls.
const LONG_DESCRIPTION =
  "Implement both trees from scratch (no library maps). Insert 1,000,000 random integer keys, then run 1,000,000 lookups and 500,000 deletes.\n" +
  "Report: time per operation, tree height after inserts, and rotations per insert, as a table and one chart.\n" +
  "Submit the code as a single zip plus a 2-page PDF on the course portal. Late submissions lose 10% per day. Pairs allowed; write both IDs on the first page.";

type Sample = Omit<Task, "dueAt"> & { inMs: number };

// Short IDs like real tasks will have (real ones are 21-character nanoids).
// Titles must not be used as IDs: the longest is 80 characters, over the
// tick ID limit, which is what broke Lab Report 3's tick in T2.8.
const SAMPLES: Sample[] = [
  { id: "s1", title: "Quiz 3", type: "quiz", course: "CSE 331", inMs: MIN + 5000, look: { colSpan: 1, rowSpan: 3, tilt: 1.2 } },
  { id: "s2", title: "CT 2", type: "ct", course: "CSE 333", description: "Chapters 4–6. Bring a calculator.", inMs: 2 * HOUR, look: { colSpan: 2, rowSpan: 3, tilt: -1.5 } },
  { id: "s3", title: LONGEST_TITLE, type: "assignment", course: "CSE 332", description: LONG_DESCRIPTION, inMs: 20 * HOUR, look: { colSpan: 1, rowSpan: 3, tilt: 1.8 } },
  { id: "s4", title: "Final Exam", type: "exam", course: "CSE 331", description: "Full syllabus. Room 402, Building B. Arrive 15 minutes early with your ID card.", inMs: 3 * DAY + 4 * HOUR, look: { colSpan: 3, rowSpan: 5, tilt: -1 } },
  { id: "s5", title: "Project Demo", type: "project", course: "CSE 334", description: "10-minute demo + 5 minutes of questions. Whole team must attend.", inMs: 5 * DAY, look: { colSpan: 2, rowSpan: 4, tilt: 1.4 } },
  { id: "s6", title: "Viva", inMs: 6 * DAY, look: { colSpan: 1, rowSpan: 3, tilt: -1.7 } },
  { id: "s7", title: "Assignment 4: Graphs", type: "assignment", course: "CSE 332", description: "BFS, DFS and Dijkstra on the given datasets.", inMs: 8 * DAY, look: { colSpan: 3, rowSpan: 2, tilt: 1.1 } },
  { id: "s8", title: "CT 3", type: "ct", course: "CSE 333", inMs: 10 * DAY, look: { colSpan: 1, rowSpan: 5, tilt: -1.3 } },
  { id: "s9", title: "Presentation slides", type: "project", course: "CSE 334", inMs: 12 * DAY, look: { colSpan: 2, rowSpan: 2, tilt: 1.9 } },
  { id: "s10", title: "Quiz 4", type: "quiz", course: "CSE 331", description: "Online, 20 minutes, open book.", inMs: 14 * DAY, look: { colSpan: 2, rowSpan: 3, tilt: -1.1 } },
  { id: "s11", title: "Lab Final", type: "exam", course: "CSE 332", inMs: 20 * DAY, look: { colSpan: 1, rowSpan: 4, tilt: 1.6 } },
];

// The sample board is its own "thread".
const SAMPLE_THREAD = "temp-sample-board";
const SAMPLE_IDS = SAMPLES.map((s) => s.id);

export function TempCardGrid() {
  const now = useNow();
  // Fix the deadlines at the moment the page first has a clock (in the browser).
  const [base, setBase] = useState<number | null>(null);
  // Saved in this browser (T2.8): survive reloads, synced across tabs.
  const { ticked, toggle } = useTicks(SAMPLE_THREAD, SAMPLE_IDS);
  if (now !== null && base === null) setBase(now.getTime());
  if (base === null) return null;

  return (
    <ol className="card-grid mt-10 w-full max-w-[1400px]">
      {SAMPLES.map(({ inMs, ...task }) => (
        <TaskCard
          key={task.id}
          task={{ ...task, dueAt: new Date(base + inMs) }}
          ticked={ticked.has(task.id)}
          onToggleTick={() => toggle(task.id)}
        />
      ))}
    </ol>
  );
}
