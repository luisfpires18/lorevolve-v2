'use client';
import { useSyncExternalStore, useState } from 'react';
import { Button } from '../../../../ui/button';
import { Field } from '../../../../ui/field';
import { Notice } from '../../../../ui/notice';
import { SubmitButton } from '../../../../ui/submit-button.client';

type Connection = { id: string; name: string; createdAt: number };
type Props = {
  initial: Connection[];
  name: string;
  automatic: boolean;
  path: string;
  change: (
    action: 'grant' | 'revoke',
    value: string,
  ) => Promise<boolean | { token: string; connection: Connection }>;
};

function CopyField({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(label + ' copied.');
    } catch {
      setStatus('Select the text and copy it manually.');
    }
  }
  return (
    <div>
      <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Field
          label={label}
          name={label}
          value={value}
          readOnly
          onFocus={(event) => {
            event.target.select();
          }}
        />
        <Button
          variant="secondary"
          onClick={() => {
            void copy();
          }}
        >
          Copy {label}
        </Button>
      </div>
      <p role="status" className="text-sm text-muted">
        {status}
      </p>
    </div>
  );
}

export function Connections({ initial, name, automatic, path, change }: Props) {
  const [rows, setRows] = useState(initial);
  const [revoked, setRevoked] = useState('');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const url = useSyncExternalStore(
    () => () => undefined,
    () => new URL(path, window.location.origin).href,
    () => '',
  );
  async function act(action: 'grant' | 'revoke', value: string) {
    setRevoked('');
    setError('');
    const result = await change(action, value).catch(() => false);
    if (!result) {
      setError('Could not confirm the change. Refresh the list and check your access.');
      return;
    }
    if (typeof result === 'object') {
      setRows((list) => [...list, result.connection]);
      setSecret(result.token);
    } else {
      setRevoked(rows.find((row) => row.id === value)?.name ?? '');
      setRows((list) => list.filter((row) => row.id !== value));
      setSecret('');
    }
  }
  return (
    <div className="mt-6 grid min-w-0 items-start gap-8 wrap-anywhere xl:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)] xl:gap-10">
      <section className="grid min-w-0 gap-4">
        <h2 className="text-lg">Connect a client</h2>
        <p className="max-w-prose text-muted">
          Choose Streamable HTTP in your client and paste this server URL. Create a separate bearer
          token for each client.
        </p>
        {url && <CopyField label="URL" value={url} />}
        {secret ? (
          <div className="grid gap-3 rounded-control bg-surface p-4">
            <Notice>Save this token in your client now. You can only see it once.</Notice>
            <CopyField label="token" value={secret} />
            <div>
              <Button
                onClick={() => {
                  setSecret('');
                }}
              >
                Hide token
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="grid gap-4"
            action={(data) => {
              const value = data.get('name');
              return act('grant', typeof value === 'string' ? value.trim() : '');
            }}
          >
            <Field name="name" label="Client name" required maxLength={64} pattern=".*\S.*" />
            <div className="grid gap-2 rounded-control bg-surface p-4">
              <h3 className="font-serif font-semibold">Access to {name}</h3>
              <p>
                This client can read this universe, including Lore, Characters, Locations and
                Factions, propose edits and submit pictures. Access lasts until you revoke it.
              </p>
              <p className="text-sm text-muted">
                {automatic
                  ? 'Automatic approval is on. New records, edits and moves to Trash can take effect immediately.'
                  : 'You review proposed changes before they take effect.'}{' '}
                Restores and permanent deletions always require your approval.
              </p>
            </div>
            <div>
              <SubmitButton pending="Connecting…">Allow access and create token</SubmitButton>
            </div>
          </form>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </section>
      <section className="min-w-0 border-t border-border pt-6 xl:border-0 xl:pt-0">
        <h2 className="text-lg">Active connections</h2>
        {revoked && (
          <p role="status" className="mt-3 text-success">
            Access revoked for {revoked}.
          </p>
        )}
        {rows.length === 0 && <p className="mt-3 text-muted">No clients have access.</p>}
        <ul>
          {rows.map((row) => (
            <li
              key={row.id}
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface p-4"
            >
              <div>
                <strong>{row.name}</strong>
                <p className="text-sm text-muted">
                  Added {new Date(row.createdAt).toISOString().slice(0, 10)}
                </p>
              </div>
              <form aria-label={'Revoke ' + row.name} action={() => act('revoke', row.id)}>
                <SubmitButton variant="danger" pending="Revoking…">
                  Revoke access
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
