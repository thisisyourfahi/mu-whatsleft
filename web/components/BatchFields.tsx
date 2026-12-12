"use client";

import { useId, type ReactNode } from "react";
import type { FieldErrors } from "@/lib/new-thread";
import { DEPARTMENTS, SEMESTERS, type SlugParts } from "@/lib/slug";

type Props = {
  value: SlugParts;
  onChange: (part: keyof SlugParts, value: string) => void;
  errors?: FieldErrors;
};

export const FIELD =
  "w-full rounded-note border-2 border-ink/40 bg-white px-3 py-2 text-base aria-invalid:border-danger";

export const BUTTON =
  "w-full cursor-pointer rounded-note bg-ink px-4 py-3 font-bold text-paper disabled:cursor-default disabled:opacity-60";

/**
 * The four parts of a thread's address: department, batch, section, semester.
 * Shared by the create page and the homepage.
 */
export function BatchFields({ value, onChange, errors = {} }: Props) {
  const props = (part: keyof SlugParts) => ({
    name: part,
    value: value[part],
    onChange: (e: { target: { value: string } }) => onChange(part, e.target.value),
    className: FIELD,
  });

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
      <Field label="Department" error={errors.department} wide>
        {(aria) => (
          <select {...props("department")} {...aria}>
            <option value="">Choose…</option>
            {DEPARTMENTS.map(({ code, name }) => (
              <option key={code} value={code}>
                {code.toUpperCase()} · {name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Batch" error={errors.batch}>
        {(aria) => (
          <input {...props("batch")} {...aria} inputMode="numeric" maxLength={3} placeholder="60" autoComplete="off" />
        )}
      </Field>
      <Field label="Section" error={errors.section}>
        {(aria) => (
          <input {...props("section")} {...aria} maxLength={1} placeholder="A" autoComplete="off" autoCapitalize="characters" />
        )}
      </Field>
      <Field label="Semester" error={errors.semester} wide>
        {(aria) => (
          <select {...props("semester")} {...aria}>
            <option value="">Choose…</option>
            {SEMESTERS.map((semester) => (
              <option key={semester} value={semester}>
                {semester}
              </option>
            ))}
          </select>
        )}
      </Field>
    </div>
  );
}

type Aria = { id: string; "aria-invalid": boolean; "aria-describedby"?: string };

/** A label, its control, and the error under it, tied together for screen readers. */
export function Field({
  label,
  hint,
  error,
  wide = false,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  wide?: boolean;
  children: (aria: Aria) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={wide ? "col-span-2" : ""}>
      <label htmlFor={id} className="mb-1 block text-sm font-bold">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${error ? "font-bold text-danger" : "opacity-80"}`}>
          {note}
        </p>
      )}
    </div>
  );
}
