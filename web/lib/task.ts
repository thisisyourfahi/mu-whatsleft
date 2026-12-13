/** Shared task types, used by the board now and the database later. */

export const TASK_TYPES = ["assignment", "quiz", "ct", "project", "viva", "exam"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  assignment: "Assignment",
  quiz: "Quiz",
  ct: "CT",
  project: "Project",
  viva: "Viva",
  exam: "Exam",
};

/**
 * How a card sits in the grid. Picked at random when the task is created
 * (T2.5), then saved so it looks the same for everyone.
 */
export type CardLook = {
  colSpan: 1 | 2 | 3;
  rowSpan: 2 | 3 | 4 | 5; // a 1-column card is always ≥ 3 rows
  tilt: number; // degrees, ±1–2
};

export type Task = {
  id: string;
  title: string; // 1–80 chars
  dueAt: Date;
  course?: string;
  type?: TaskType; // also sets the card color; none → plain paper
  description?: string;
  look: CardLook;
};
