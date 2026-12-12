"use client";

// The /demo board: fake tasks for trying the board before real threads exist,
// and for checkpoint 1. Deadlines are set relative to when the page opens.
// Looks come from pickLook (T2.5) with a fixed seed, so the layout is the
// same on every reload and for everyone looking at it.

import { useState } from "react";
import { pickLook, type Span } from "@/lib/look";
import { seededRandom } from "@/lib/random";
import type { CardLook, Task } from "@/lib/task";
import { Board } from "./Board";
import { useNow } from "./useNow";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

type DemoTask = Omit<Task, "dueAt" | "look"> & { inMs: number };

// In "creation order" (the order an editor might have added them), which is
// what pickLook's no-repeat rule follows. The board sorts by deadline.
const DEMO_TASKS: DemoTask[] = [
  { id: "d01", title: "Final Exam", type: "exam", course: "CSE 331", description: "Full syllabus. Room 402, Building B. Arrive 15 minutes early with your ID card.", inMs: 3 * DAY + 4 * HOUR },
  { id: "d02", title: "Quiz 3", type: "quiz", course: "CSE 331", description: "10 MCQs on sorting.", inMs: 2 * MIN },
  { id: "d03", title: "CT 1", type: "ct", course: "CSE 333", description: "Already happened: shows Time's up for 24 h.", inMs: -1 * HOUR },
  { id: "d04", title: "Old quiz (should be hidden)", type: "quiz", course: "CSE 331", inMs: -30 * HOUR },
  { id: "d05", title: "CT 2", type: "ct", course: "CSE 333", description: "Chapters 4–6. Bring a calculator.", inMs: 3 * HOUR },
  {
    id: "d06",
    title: "Lab Report 3: implement and benchmark AVL vs red-black trees on 1M random keys!!",
    type: "assignment",
    course: "CSE 332",
    description:
      "Implement both trees from scratch (no library maps). Insert 1,000,000 random integer keys, then run 1,000,000 lookups and 500,000 deletes.\n" +
      "Report: time per operation, tree height after inserts, and rotations per insert, as a table and one chart.\n" +
      "Submit the code as a single zip plus a 2-page PDF on the course portal. Late submissions lose 10% per day. Pairs allowed; write both IDs on the first page.",
    inMs: 20 * HOUR,
  },
  { id: "d07", title: "Project Demo", type: "project", course: "CSE 334", description: "10-minute demo + 5 minutes of questions. Whole team must attend.", inMs: 5 * DAY },
  { id: "d08", title: "Viva", inMs: 6 * DAY },
  { id: "d09", title: "Assignment 4: Graphs", type: "assignment", course: "CSE 332", description: "BFS, DFS and Dijkstra on the given datasets. Revise here: https://en.wikipedia.org/wiki/Breadth-first_search#Pseudocode", inMs: 8 * DAY },
  { id: "d10", title: "CT 3", type: "ct", course: "CSE 333", inMs: 10 * DAY },
  { id: "d11", title: "Presentation slides", type: "project", course: "CSE 334", inMs: 12 * DAY },
  { id: "d12", title: "Quiz 4", type: "quiz", course: "CSE 331", description: "Online, 20 minutes, open book.", inMs: 14 * DAY },
  { id: "d13", title: "Lab Final", type: "exam", course: "CSE 332", inMs: 20 * DAY },
];

/** Looks picked once, in creation order, from a fixed seed. */
const DEMO_LOOKS: CardLook[] = (() => {
  const random = seededRandom(2026);
  const recent: Span[] = [];
  return DEMO_TASKS.map(() => {
    const look = pickLook(recent, random);
    recent.push(look);
    return look;
  });
})();

export function DemoBoard() {
  const now = useNow();
  // Fix the deadlines at the moment the page first has a clock (in the browser).
  const [base, setBase] = useState<number | null>(null);
  if (now !== null && base === null) setBase(now.getTime());
  if (base === null) return null;

  const tasks: Task[] = DEMO_TASKS.map(({ inMs, ...t }, i) => ({
    ...t,
    dueAt: new Date(base + inMs),
    look: DEMO_LOOKS[i],
  }));

  return <Board threadKey="demo" title="Demo board" tasks={tasks} />;
}
