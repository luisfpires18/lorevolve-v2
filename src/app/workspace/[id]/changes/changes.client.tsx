'use client';

import { useState, useTransition } from 'react';
import { Button, ButtonLink } from '@/ui/button';
import { Checkbox, SelectRow } from '@/ui/checkbox';
import { useHydrated } from '@/ui/use-hydrated';
import { Notice } from '@/ui/notice';
import { changeTitle, Difference, type Proposal } from './difference';

type Decision = 'approve' | 'reject';
interface Props {
  universe: string;
  changes: {
    pending: Proposal[];
    history: Proposal[];
    newer?: string;
    older?: string;
  };
  automatic: boolean;
  decide: (ids: string[], decision: Decision) => Promise<{ id: string; status: string }[]>;
  save: (enabled: boolean) => Promise<void>;
}

function permanentDeletion(change: Proposal) {
  return change.kind.endsWith('.erase');
}

function Actions({
  items,
  submit,
}: {
  items: Proposal[];
  submit: (ids: string[], decision: Decision) => void;
}) {
  const ids = items.map((item) => item.id);
  const deleting = items.some(
    (item) =>
      permanentDeletion(item) || (item.kind.endsWith('.image') && item.after.image === null),
  );
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant={deleting ? 'delete' : 'primary'}
        onClick={() => {
          submit(ids, 'approve');
        }}
      >
        Approve
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          submit(ids, 'reject');
        }}
      >
        Reject
      </Button>
    </div>
  );
}

function History({ universe, changes }: Pick<Props, 'universe' | 'changes'>) {
  const { history, newer, older } = changes;
  if (!history.length) return null;
  const page = (cursor: string) =>
    '/workspace/' + universe + '/changes?history=' + cursor + '#history';
  return (
    <section aria-labelledby="history">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <h2 id="history">History</h2>
        {(newer || older) && (
          <nav aria-label="History pages" className="flex flex-wrap gap-2">
            {newer && (
              <ButtonLink href={page(newer)} variant="secondary" prefetch={false}>
                Newer changes
              </ButtonLink>
            )}
            {older && (
              <ButtonLink href={page(older)} variant="secondary" prefetch={false}>
                Older changes
              </ButtonLink>
            )}
          </nav>
        )}
      </div>
      {history.map((item) => (
        <article key={item.id} className="border-b border-border">
          <Difference item={item} universe={universe} />
        </article>
      ))}
    </section>
  );
}

export function Changes({ universe, changes, automatic, decide, save }: Props) {
  const [selected, select] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const hydrated = useHydrated();
  const [busy, start] = useTransition();
  const { pending } = changes;
  const ids = pending.map((c) => c.id);
  const chosen = pending.filter((item) => selected.includes(item.id));
  const chosenIds = chosen.map((item) => item.id);

  function run(task: () => Promise<void>) {
    setError('');
    setMessage('');
    start(async () => {
      try {
        await task();
      } catch {
        setError(
          'Could not confirm the save. Refresh to check the latest changes before trying again.',
        );
      }
    });
  }
  function policy(enabled: boolean) {
    run(async () => {
      await save(enabled);
      setMessage(enabled ? 'Automatic approval enabled.' : 'Automatic approval disabled.');
    });
  }
  function submit(items: string[], decision: Decision) {
    const erased = pending.filter((c) => items.includes(c.id) && permanentDeletion(c));
    if (
      decision === 'approve' &&
      erased.length &&
      !window.confirm(
        'Permanently delete ' +
          erased.map((c) => String(c.before.name)).join(', ') +
          '? You cannot undo this.',
      )
    )
      return;
    run(async () => {
      const results = await decide(items, decision);
      const retry = results.filter((item) => item.status === 'failed').map((item) => item.id);
      setFailed((previous) => previous.filter((id) => !items.includes(id)).concat(retry));
      select((previous) => previous.filter((id) => !items.includes(id) || retry.includes(id)));
      setMessage(
        results
          .map((result) => {
            const item = pending.find((candidate) => candidate.id === result.id);
            return (
              (item ? changeTitle(item) : 'Request') +
              ' · ' +
              result.status +
              ' (' +
              result.id.slice(0, 8) +
              ')'
            );
          })
          .join(', '),
      );
    });
  }
  return (
    <div className="mt-6 grid min-w-0 items-start gap-8 wrap-anywhere xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-10">
      <fieldset
        disabled={!hydrated || busy}
        className="min-w-0 rounded-control bg-surface p-4 xl:col-start-2 xl:row-start-1"
      >
        <legend className="sr-only">Approval settings</legend>
        <p className="font-serif text-lg font-semibold">Approval policy</p>
        <Checkbox checked={automatic} onChange={policy}>
          Automatically approve new changes in this universe
        </Checkbox>
        <p className="mt-2 text-sm text-muted">
          New records, edits and moves to Trash can take effect immediately. You still decide
          pending requests, restores and permanent deletions.
        </p>
      </fieldset>
      <div className="min-w-0 space-y-4 xl:col-start-1 xl:row-start-1">
        {busy && <Notice>Saving…</Notice>}
        {message && <Notice>{message}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <fieldset disabled={!hydrated || busy} className="min-w-0">
          <legend className="sr-only">Pending decisions</legend>
          <h2>Pending ({pending.length})</h2>
          {!pending.length && <p className="mt-2 text-muted">No changes waiting for review.</p>}
          {pending.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <Checkbox
                checked={chosen.length === pending.length}
                onChange={(value) => {
                  select(value ? ids : []);
                }}
              >
                Select all ({chosen.length} selected)
              </Checkbox>
              {chosen.length > 0 && (
                <div role="group" aria-label="Selected changes">
                  <Actions items={chosen} submit={submit} />
                </div>
              )}
            </div>
          )}
          {pending.map((item) => (
            <article
              key={item.id}
              aria-label={item.id.slice(0, 8)}
              className="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)] items-start border-b border-border py-5"
            >
              <SelectRow id={item.id} selected={chosenIds} update={select}>
                {changeTitle(item)} · {item.id.slice(0, 8)}
              </SelectRow>
              <div className="min-w-0 space-y-3">
                <Difference item={item} universe={universe} />
                {failed.includes(item.id) && (
                  <Notice tone="error">
                    This change failed. Try approving or rejecting it again.
                  </Notice>
                )}
                <Actions items={[item]} submit={submit} />
              </div>
            </article>
          ))}
        </fieldset>
        <History universe={universe} changes={changes} />
      </div>
    </div>
  );
}
