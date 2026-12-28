'use client';

import { Button, Field, FieldHint, Input, Label, useToast } from '@prisme/ui';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveDates } from '@/lib/actions';
import { isUnanswered, settled } from '@/lib/settled';

/** The two dates on an initiative that prisme owns and a reader may change. */
export type EditableDate = 'deadline' | 'earliestStart';

/**
 * One prisme-owned date, editable where the initiative is.
 *
 * A deadline is a hard external constraint, and constraints move — something
 * slips, a supplier moves a date, a decision is taken. It is prisme's field
 * (docs/11-ownership.md), so it is changed here; the reconciler writes the new
 * value to the anchor on its next pass. There is deliberately no `due` control:
 * that belongs to the task tool and offering one would be prisme quietly taking
 * ownership (ADR-0003).
 *
 * The plan that follows a date change — planned dates, the critical path — is
 * computed by the API, never here (`apps/web/CLAUDE.md` non-negotiable 1). This
 * component collects a date and asks for the page again.
 */
export function DateFieldEditor({
  id,
  field,
  label,
  hint,
  value,
}: {
  id: string;
  field: EditableDate;
  label: string;
  hint: string;
  value: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [date, setDate] = useState(value ?? '');

  const current = value ?? '';
  // The server value this field last showed. A refresh with a new one replaces
  // what is shown, but never text the user has typed and not yet saved.
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    if (date === seen) setDate(current);
  }
  const dirty = date !== current;

  const write = (next: string | null): void => {
    startTransition(async () => {
      const result = await settled(saveDates)(
        field === 'deadline' ? { id, deadline: next } : { id, earliestStart: next },
      );

      if (result.ok) {
        setDate(next ?? '');
        toast({ title: 'Saved', description: result.message, tone: 'success' });
        router.refresh();
        return;
      }

      // Put the control back to what the API still holds, and say why. A date
      // that stays changed after a refused write reads as saved. The exception is
      // no answer at all: the typed date stays, because the message says the page
      // still holds what was typed, and it may or may not have been saved.
      if (!isUnanswered(result)) setDate(current);
      toast({ title: result.title, description: result.description, tone: 'error' });
    });
  };

  return (
    <Field>
      <Label htmlFor={`initiative-${field}`}>{label}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={`initiative-${field}`}
          type="date"
          className="w-44"
          value={date}
          disabled={pending}
          onChange={(event) => {
            setDate(event.target.value);
          }}
        />
        {dirty ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              write(date === '' ? null : date);
            }}
          >
            {pending ? 'Saving…' : 'Save'}
          </Button>
        ) : null}
        {date === '' ? null : (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              write(null);
            }}
          >
            Clear
          </Button>
        )}
      </div>
      <FieldHint>{hint}</FieldHint>
    </Field>
  );
}
