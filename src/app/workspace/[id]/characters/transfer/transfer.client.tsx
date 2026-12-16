'use client';
import { useState } from 'react';
import { z } from 'zod';
import { applyCharacter, characterChangeSchema, type CharacterChange } from '@/modules/character';
import type { Lore } from '@/modules/lore';
import { ENTRY_MAX_BYTES } from '@/media/limits';
import { Field } from '@/ui/field';
import { Button } from '@/ui/button';
import { Notice } from '@/ui/notice';
import { publish } from '@/ui/picture-editor.client';

const fraction = z.number().min(0).max(1);
const pack = z
  .array(
    z.strictObject({
      change: characterChangeSchema,
      portrait: z
        .strictObject({
          bytes: z.int().positive().max(ENTRY_MAX_BYTES),
          crop: z.strictObject({ x: fraction, y: fraction, width: fraction, height: fraction }),
        })
        .optional(),
    }),
  )
  .min(1)
  .max(100);
type Props = {
  state: Lore;
  id: string;
  version: number;
  save: (
    version: number,
    changes: CharacterChange[],
  ) => Promise<{ errors: string[]; version: number }>;
};
function checkCreate(change: CharacterChange, hasImage: boolean) {
  if ((change.op !== 'type' && change.op !== 'entry') || !change.create) throw Error();
  if (hasImage && change.op !== 'entry') throw Error();
}
async function preview(file: File, state: Lore) {
  const offset = 65536;
  const manifest = await file.slice(0, offset).text();
  const rows = pack.parse(JSON.parse(manifest));
  const known = new Set([...state.entries, ...state.types].map((e) => e.id));
  const pending = [];
  let cursor = offset;
  for (const { change, portrait } of rows) {
    checkCreate(change, !!portrait);
    const end = cursor + (portrait?.bytes ?? 0);
    const image = portrait
      ? { file: new File([file.slice(cursor, end)], 'portrait'), crop: portrait.crop }
      : null;
    cursor = end;
    if (known.has(change.id)) continue;
    state = applyCharacter(state, change, []);
    pending.push({ change, image });
  }
  if (cursor !== file.size) throw Error();
  return { pending, skipped: rows.length - pending.length };
}
type Plan = Awaited<ReturnType<typeof preview>>;

async function run({ id, version, save }: Props, plan: Plan, report: (s: string) => void) {
  let created = 0,
    images = 0;
  for (const { change, image } of plan.pending) {
    const result = await save(version, [change]);
    if (result.errors.length) throw Error(result.errors.join(' '));
    version = result.version;
    if (change.op === 'entry') created++;
    if (image) {
      const url = '/api/lore/' + id + '/' + change.id + '?domain=character';
      const issue = await publish(
        url,
        version,
        () => {
          version++;
        },
        image.file,
        image.crop,
      );
      if (issue) throw Error(issue);
      images++;
    }
    report('Created ' + String(created) + ' characters and ' + String(images) + ' portraits.');
  }
  report(
    'Complete. Created ' +
      String(created) +
      ' characters and ' +
      String(images) +
      ' portraits. Skipped ' +
      String(plan.skipped) +
      ' existing records.',
  );
}

export function Transfer(props: Props) {
  const [plan, setPlan] = useState<Plan>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function choose(file: File) {
    setBusy(true);
    setError('');
    setPlan(undefined);
    try {
      setPlan(await preview(file, props.state));
    } catch {
      setError('Check the file and character definitions. Nothing was imported.');
    } finally {
      setBusy(false);
    }
  }
  async function start(plan: Plan) {
    setBusy(true);
    try {
      await run(props, plan, setMessage);
    } catch {
      setError('Transfer stopped. Review saved records and portraits before retrying.');
    }
  }
  return (
    <>
      <Field
        name="bundle"
        label="Choose character file"
        type="file"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void choose(file);
        }}
      />
      {plan && (
        <p>
          {plan.pending.filter((r) => r.change.op === 'entry').length} new characters ·{' '}
          {plan.pending.filter((r) => r.image).length} portraits · {plan.skipped} existing records
          skipped. Existing records stay unchanged.
        </p>
      )}
      {plan && plan.pending.length > 0 && !busy && (
        <Button
          onClick={() => {
            void start(plan);
          }}
        >
          Import characters
        </Button>
      )}
      {message && <Notice>{message}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
