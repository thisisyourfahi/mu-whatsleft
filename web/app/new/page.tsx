import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateThreadForm } from "@/components/CreateThreadForm";
import { PaperNote } from "@/components/PaperNote";
import { getCurrentUser } from "@/lib/auth";
import { FAILED_PARAM } from "@/lib/auth-client";
import { readFields } from "@/lib/new-thread";

export const metadata: Metadata = { title: "Create a thread · MU What's Left" };

export default function NewThreadPage({ searchParams }: PageProps<"/new">) {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <PaperNote title="Create a thread">
        <p>One board per batch and semester.</p>
        <div className="w-full">
          <Suspense fallback={<p className="text-center">Loading…</p>}>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
      </PaperNote>
    </main>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/new">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  return (
    <CreateThreadForm
      initial={readFields((name) => params[name])}
      signedIn={user !== null}
      signInFailed={FAILED_PARAM in params}
    />
  );
}
