"use client";

// TEMPORARY (T2.4): a sample board to check the card grid, spans, type colors
// and text fitting on the home page. Removed in T2.9, when /demo has the real
// board. Looks are hand-picked here; T2.5 will pick them at random.

import { useState } from "react";
import type { Task } from "@/lib/task";
import { Card } from "./Card";
import { useNow } from "./useNow";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// The longest allowed title (80 characters), on the smallest card (1 × 3).
const LONGEST_TITLE =
  "Lab Report 3: implement and benchmark AVL vs red-black trees on 1M random keys!!";

type Sample = Omit<Task, "id" | "dueAt"> & { inMs: number };

const SAMPLES: Sample[] = [
  { title: "Quiz 3", type: "quiz", inMs: MIN + 5000, look: { colSpan: 1, rowSpan: 3, tilt: 1.2 } },
  { title: "CT 2", type: "ct", inMs: 2 * HOUR, look: { colSpan: 2, rowSpan: 3, tilt: -1.5 } },
  { title: LONGEST_TITLE, type: "assignment", inMs: 20 * HOUR, look: { colSpan: 1, rowSpan: 3, tilt: 1.8 } },
  { title: "Final Exam", type: "exam", inMs: 3 * DAY + 4 * HOUR, look: { colSpan: 3, rowSpan: 5, tilt: -1 } },
  { title: "Project Demo", type: "project", inMs: 5 * DAY, look: { colSpan: 2, rowSpan: 4, tilt: 1.4 } },
  { title: "Viva", inMs: 6 * DAY, look: { colSpan: 1, rowSpan: 3, tilt: -1.7 } },
  { title: "Assignment 4: Graphs", type: "assignment", inMs: 8 * DAY, look: { colSpan: 3, rowSpan: 2, tilt: 1.1 } },
  { title: "CT 3", type: "ct", inMs: 10 * DAY, look: { colSpan: 1, rowSpan: 5, tilt: -1.3 } },
  { title: "Presentation slides", type: "project", inMs: 12 * DAY, look: { colSpan: 2, rowSpan: 2, tilt: 1.9 } },
  { title: "Quiz 4", type: "quiz", inMs: 14 * DAY, look: { colSpan: 2, rowSpan: 3, tilt: -1.1 } },
  { title: "Lab Final", type: "exam", inMs: 20 * DAY, look: { colSpan: 1, rowSpan: 4, tilt: 1.6 } },
];

export function TempCardGrid() {
  const now = useNow();
  // Fix the deadlines at the moment the page first has a clock (in the browser).
  const [base, setBase] = useState<number | null>(null);
  if (now !== null && base === null) setBase(now.getTime());
  if (base === null) return null;

  return (
    <ol className="card-grid mt-10 w-full max-w-[1400px]">
      {SAMPLES.map(({ inMs, ...task }) => (
        <Card key={task.title} task={{ ...task, dueAt: new Date(base + inMs) }} />
      ))}
    </ol>
  );
}
