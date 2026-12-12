"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { fieldsFrom, readLastBatch, saveLastBatch } from "@/lib/last-batch";
import { checkNewThread, newThreadHref, type FieldErrors } from "@/lib/new-thread";
import type { SlugParts } from "@/lib/slug";
import { BatchFields, BUTTON } from "./BatchFields";
import { PaperLink } from "./PaperNote";

const noUpdates = () => () => {};

/**
 * The four fields on the back of the homepage's FindCard: "Show my board" opens it, and the choice is
 * remembered on this device for next time.
 */
export function FindBoard() {
  const router = useRouter();
  // "" on the server, which can't see this device's storage; the remembered
  // choice fills in right after the page loads.
  const saved = useSyncExternalStore(noUpdates, readLastBatch, () => "");
  const [edited, setEdited] = useState<SlugParts>();
  const [errors, setErrors] = useState<FieldErrors>();
  const [opening, startOpening] = useTransition();
  const fields = edited ?? fieldsFrom(saved);

  return (
    <form
      noValidate
      className="flex flex-col gap-4 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        const checked = checkNewThread({ ...fields, title: "" });
        setErrors(checked.ok ? undefined : checked.errors);
        if (!checked.ok) return;
        saveLastBatch(fields);
        startOpening(() => router.push(`/${checked.slug}`));
      }}
    >
      <BatchFields
        value={fields}
        errors={errors}
        onChange={(part, value) => {
          setEdited({ ...fields, [part]: value });
          setErrors(undefined);
        }}
      />
      <button type="submit" className={BUTTON} disabled={opening}>
        {opening ? "Opening…" : "Show my board"}
      </button>
      <p className="text-center text-sm">
        No board for your batch yet?{" "}
        <span className="whitespace-nowrap">
          <PaperLink href={newThreadHref(fields)}>Create one</PaperLink>
        </span>
      </p>
    </form>
  );
}
