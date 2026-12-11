import type { Metadata } from "next";
import { DemoBoard } from "@/components/DemoBoard";

export const metadata: Metadata = {
  title: "Demo board · MU What's Left",
  description: "A sample board with fake tasks, to try MU What's Left.",
};

export default function DemoPage() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <DemoBoard />
    </main>
  );
}
