'use client';
import { useState } from 'react';
import { z } from 'zod';
import { applyLocation, locationChangeSchema, type LocationChange } from '@/modules/location';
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
      change: locationChangeSchema,
      picture: z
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
    changes: LocationChange[],
  ) => Promise<{ errors: string[]; version: number }>;
};
function checkCreate(change: LocationChange, hasImage: boolean) {
  if ((change.op !== 'type' && change.op !== 'entry') || !change.create) throw Error();
  if (hasImage && change.op !== 'entry') throw Error();
}
function withoutParent(change: LocationChange, parents: LocationChange[]) {
  if (change.op !== 'entry' || !change.profile.parentId) return change;
  parents.push({ ...change, create: false });
  return { ...change, profile: { ...change.profile, parentId: null } };
}
async function preview(file: File, { state, id }: Props) {
  const offset = 65536;
  const manifest = await file.slice(0, offset).text();
  const data = z.strictObject({ destination: z.uuid(), rows: pack }).parse(JSON.parse(manifest));
  if (data.destination !== id) throw Error();
  const { rows } = data;
  const known = new Set([...state.entries, ...state.types].map((e) => e.id));
  const pending = [];
  const parents: LocationChange[] = [];
  let cursor = offset;
  for (const { change, picture } of rows) {
    checkCreate(change, !!picture);
    const end = cursor + (picture?.bytes ?? 0);
    const image = picture
      ? { file: new File([file.slice(cursor, end)], 'picture'), crop: picture.crop }
      : null;
    cursor = end;
    if (known.has(change.id)) continue;
    const first = withoutParent(change, parents);
    state = applyLocation(state, first, []);
    pending.push({ change: first, image });
  }
  if (cursor !== file.size) throw Error();
  for (const edit of parents) state = applyLocation(state, edit, []);
  return { pending, parents, skipped: rows.length - pending.length };
}
type Plan = Awaited<ReturnType<typeof preview>>;

async function run({ id, version, save }: Props, plan: Plan, report: (s: string) => void) {
  const created = plan.pending.filter((r) => r.change.op === 'entry').length;
  let images = 0;
  for (const batch of [plan.pending.map((r) => r.change), plan.parents]) {
    if (!batch.length) continue;
    const result = await save(version, batch);
    if (result.errors.length) throw Error();
    version = result.version;
  }
  for (const { change, image } of plan.pending) {
    if (image) {
      const url = '/api/lore/' + id + '/' + change.id + '?domain=location';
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
    report('Created ' + String(created) + ' locations and ' + String(images) + ' pictures.');
  }
  report(
    'Complete. Created ' +
      String(created) +
      ' locations and ' +
      String(images) +
      ' pictures. Skipped ' +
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
      setPlan(await preview(file, props));
    } catch {
      setError('Check the file and location definitions. Nothing was imported.');
    } finally {
      setBusy(false);
    }
  }
  async function start(plan: Plan) {
    setBusy(true);
    try {
      await run(props, plan, setMessage);
    } catch {
      setError(
        'Transfer stopped. Reload and review saved records, parents and pictures before retrying.',
      );
    }
  }
  return (
    <>
      <Field
        name="bundle"
        label="Choose location file"
        type="file"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void choose(file);
        }}
      />
      {plan && (
        <p>
          {plan.pending.filter((r) => r.change.op === 'entry').length} new locations ·{' '}
          {plan.pending.filter((r) => r.image).length} pictures · {plan.parents.length} parent links
          · {plan.skipped} existing records skipped. Existing records stay unchanged.
        </p>
      )}
      {plan && plan.pending.length > 0 && !busy && (
        <Button
          onClick={() => {
            void start(plan);
          }}
        >
          Import locations
        </Button>
      )}
      {message && <Notice>{message}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
