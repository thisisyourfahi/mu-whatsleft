import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  addEditorAction,
  archiveThreadAction,
  deleteThreadAction,
  loadSettingsAction,
  removeEditorAction,
  renameThreadAction,
  type EditResult,
} from "@/app/[slug]/actions";
import { checkEmail, checkTitle, isAddressOf, MAX_EMAIL_LENGTH, MAX_TITLE_LENGTH } from "@/lib/settings-fields";
import { threadTitle } from "@/lib/slug";
import type { Settings } from "@/lib/thread-settings";
import { BUTTON, Field, FIELD } from "./BatchFields";
import { LINK, NoteLine, Question, SECOND_BUTTON, Sheet, useEdit, type Note } from "./Sheet";

const SECTION = "flex flex-col gap-3 border-t-2 border-ink/15 pt-4";
const SMALL_BUTTON =
  "cursor-pointer rounded-note bg-ink px-4 font-bold text-paper disabled:cursor-default disabled:opacity-60";

/**
 * A board's settings: its title, who can edit it, and (for its creator)
 * archiving or deleting it. Each part saves on its own; there's no "Save" for everything.
 */
export function ThreadSettings({ threadKey, onClose }: { threadKey: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** Typed in a field and not saved yet, by part. */
  const [unsaved, setUnsaved] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let current = true;
    loadSettingsAction(threadKey).then(
      (result) => {
        if (!current) return;
        if (result.ok) setSettings(result.settings);
        else setProblem(result.message);
      },
      () => {
        if (current) setProblem("The settings couldn't be loaded. Check your connection, then open them again.");
      },
    );
    return () => {
      current = false;
    };
  }, [threadKey]);

  const part = (name: string) => ({
    threadKey,
    onUnsaved: (is: boolean) => setUnsaved((u) => (Boolean(u[name]) === is ? u : { ...u, [name]: is })),
  });

  return (
    <Sheet
      dialogRef={dialogRef}
      title="Board settings"
      canTapAway={!Object.values(unsaved).includes(true)}
      onClose={onClose}
    >
      {settings ? (
        <>
          <Title {...part("title")} settings={settings} onSaved={(title) => setSettings({ ...settings, title })} />
          <Editors
            {...part("editors")}
            settings={settings}
            onSaved={(editors) => setSettings({ ...settings, editors })}
            onLeft={() => dialogRef.current?.close()}
          />
          {(settings.canArchive || settings.canDelete) && <EndOfBoard {...part("end")} settings={settings} />}
        </>
      ) : (
        <p role="status" className={problem ? "font-bold text-danger" : ""}>
          {problem ?? "Loading…"}
        </p>
      )}
    </Sheet>
  );
}

type PartProps = { threadKey: string; settings: Settings; onUnsaved: (is: boolean) => void };

function Title({ threadKey, settings, onUnsaved, onSaved }: PartProps & { onSaved: (title: string) => void }) {
  const [title, setTitle] = useState(settings.title);
  const [error, setError] = useState<string>();
  const { busy, note, setNote, run } = useEdit();

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        const checked = checkTitle(title);
        if (!checked.ok) return setError(checked.error);
        run(
          () => renameThreadAction(threadKey, checked.value),
          () => {
            setTitle(checked.value);
            onSaved(checked.value);
            onUnsaved(false);
            setNote({ text: "Title saved.", bad: false });
          },
        );
      }}
    >
      <Field
        label="Title"
        hint={`Leave it empty to show "${threadTitle({ slug: settings.slug })}".`}
        error={error}
      >
        {(aria) => (
          <div className="flex gap-2">
            <input
              {...aria}
              name="title"
              className={`${FIELD} min-h-11 min-w-0`}
              value={title}
              maxLength={MAX_TITLE_LENGTH}
              autoComplete="off"
              onChange={(e) => {
                setTitle(e.target.value);
                onUnsaved(e.target.value !== settings.title);
                setError(undefined);
                setNote(null);
              }}
            />
            <button type="submit" className={SMALL_BUTTON} disabled={busy || title === settings.title}>
              Save
            </button>
          </div>
        )}
      </Field>
      <NoteLine note={note} />
    </form>
  );
}

function Editors({
  threadKey,
  settings: { editors, yourEmail },
  onUnsaved,
  onSaved,
  onLeft,
}: PartProps & { onSaved: (editors: string[]) => void; onLeft: () => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const { busy, note, setNote, run } = useEdit();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const say = (text: string): Note => ({ text, bad: false });

  const remove = (editor: string) =>
    run(
      () => removeEditorAction(threadKey, editor),
      () => {
        if (editor === yourEmail) return onLeft();
        onSaved(editors.filter((e) => e !== editor));
        setNote(say(`Removed ${editor}.`));
        headingRef.current?.focus(); // the button that had it is gone
      },
    );

  return (
    <section className={SECTION}>
      <div>
        <h3 ref={headingRef} tabIndex={-1} className="sheet-heading font-bold">
          Editors
        </h3>
        <p className="text-sm">
          Besides the board&rsquo;s creator, these people can change tasks and settings, and add or remove editors.
          Visitors never see this list.
        </p>
      </div>

      {editors.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {editors.map((editor) => (
            <li key={editor} className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 wrap-anywhere">
                {editor}
                {editor === yourEmail && " (you)"}
              </span>
              <button
                type="button"
                className={`${LINK} py-1 text-sm`}
                aria-label={`Remove ${editor}`}
                disabled={busy}
                onClick={() => (editor === yourEmail ? setLeaving(true) : remove(editor))}
              >
                remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nobody else yet.</p>
      )}

      {leaving && yourEmail && (
        <Question
          text="Remove yourself? You won't be able to edit this board any more."
          no="Stay"
          yes="Remove me"
          onNo={() => setLeaving(false)}
          onYes={() => {
            setLeaving(false);
            remove(yourEmail);
          }}
        />
      )}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          const checked = checkEmail(email);
          if (!checked.ok) return setError(checked.error);
          if (editors.includes(checked.value)) return setError("They can already edit this board.");
          run(
            () => addEditorAction(threadKey, checked.value),
            () => {
              onSaved([...editors, checked.value]);
              setEmail("");
              onUnsaved(false);
              setNote(say(`Added ${checked.value}. Ask them to sign in with that Google account: we don't send an email.`));
            },
          );
        }}
      >
        <Field label="Add an editor by their Google email" error={error}>
          {(aria) => (
            <div className="flex gap-2">
              <input
                {...aria}
                name="email"
                type="email"
                className={`${FIELD} min-h-11 min-w-0`}
                value={email}
                maxLength={MAX_EMAIL_LENGTH}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => {
                  setEmail(e.target.value);
                  onUnsaved(e.target.value.trim() !== "");
                  setError(undefined);
                  setNote(null);
                }}
              />
              <button type="submit" className={SMALL_BUTTON} disabled={busy}>
                Add
              </button>
            </div>
          )}
        </Field>
      </form>
      <NoteLine note={note} />
    </section>
  );
}

/** Archiving and deleting: either way the board leaves its address. */
function EndOfBoard({ threadKey, settings: { slug, tasks, canArchive, canDelete }, onUnsaved }: PartProps) {
  const router = useRouter();
  const [asking, setAsking] = useState<"archive" | "delete" | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  const { busy, note, run } = useEdit();

  const send = (action: () => Promise<EditResult>) =>
    run(action, ({ goTo }) => {
      // Not push: "back" would only lead to the address it has left.
      if (goTo) router.replace(goTo);
    });

  if (asking === null) {
    return (
      <section className={SECTION}>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
          {canArchive && (
            <button type="button" className={`${LINK} py-1`} disabled={busy} onClick={() => setAsking("archive")}>
              {busy ? "Archiving…" : "Archive this board"}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className={`${LINK} py-1 text-danger`}
              disabled={busy}
              onClick={() => setAsking("delete")}
            >
              Delete this board
            </button>
          )}
        </div>
        <NoteLine note={note} />
      </section>
    );
  }

  if (asking === "archive") {
    return (
      <section className={SECTION}>
        <Question
          text="Archive this board? It moves to a page of its own, where everyone can still see it but nobody can change it. This can't be undone."
          no="Not yet"
          yes="Archive"
          onNo={() => setAsking(null)}
          onYes={() => {
            setAsking(null);
            send(() => archiveThreadAction(threadKey));
          }}
        />
      </section>
    );
  }

  return (
    <section className={SECTION}>
      <form
        noValidate
        className="flex flex-col gap-3 rounded-note border-2 border-danger p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          if (!isAddressOf(slug, typed)) return setError(`Type ${slug} to delete the board.`);
          send(() => deleteThreadAction(threadKey, typed));
        }}
      >
        <p className="wrap-anywhere">
          <strong>Delete this board for good?</strong> Its{" "}
          {tasks > 0 && `${tasks} ${tasks === 1 ? "task" : "tasks"} and `}everyone&rsquo;s ticks go with it, and it
          can&rsquo;t be undone.
        </p>
        <Field label={`Type the board's address to confirm: ${slug}`} error={error}>
          {(aria) => (
            <input
              {...aria}
              name="confirm"
              autoFocus
              className={`${FIELD} min-h-11`}
              value={typed}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => {
                setTyped(e.target.value);
                onUnsaved(e.target.value !== "");
                setError(undefined);
              }}
            />
          )}
        </Field>
        <NoteLine note={note} />
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            className={SECOND_BUTTON}
            disabled={busy}
            onClick={() => {
              setAsking(null);
              setTyped("");
              setError(undefined);
              onUnsaved(false);
            }}
          >
            Keep it
          </button>
          <button type="submit" className={BUTTON} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </button>
        </div>
      </form>
    </section>
  );
}
