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
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const url = useSyncExternalStore(
    () => () => undefined,
    () => new URL(path, window.location.origin).href,
    () => '',
  );
  async function act(action: 'grant' | 'revoke', value: string) {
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
      setRows((list) => list.filter((row) => row.id !== value));
      setSecret('');
    }
  }
  return (
    <div className="mt-6 grid max-w-2xl gap-8 wrap-anywhere">
      <section className="grid gap-3">
        <h2>Connect an MCP client</h2>
        <p>Use this server URL with Streamable HTTP. Each client needs its own bearer token.</p>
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
            <p>
              Allow this client to read <strong>{name}</strong> and propose edits and images.{' '}
              {automatic
                ? 'Automatic approval is on. Edits can take effect immediately.'
                : 'You review changes before they take effect unless you enable automatic approval.'}{' '}
              Access lasts until you revoke it.
            </p>
            <div>
              <SubmitButton pending="Connecting…">Allow access and create token</SubmitButton>
            </div>
          </form>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </section>
      <section>
        <h2>Active connections</h2>
        {rows.length === 0 && <p className="mt-3 text-muted">No clients have access.</p>}
        <ul>
          {rows.map((row) => (
            <li
              key={row.id}
              className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"
            >
              <div>
                <strong>{row.name}</strong>
                <p className="text-sm text-muted">
                  Added {new Date(row.createdAt).toISOString().slice(0, 10)}
                </p>
              </div>
              <form aria-label={'Revoke ' + row.name} action={() => act('revoke', row.id)}>
                <SubmitButton variant="secondary" pending="Revoking…">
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
