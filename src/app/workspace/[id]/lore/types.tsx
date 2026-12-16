import { useState } from 'react';
import { descendants, effectiveFields, type LoreType, type Change } from '../../../../modules/lore';
import { Field } from '../../../../ui/field';
import { Button, buttonClasses } from '../../../../ui/button';
import { Notice } from '../../../../ui/notice';
import { useLore, usePreference, preview } from './context';
import { Definitions } from './definitions';
import { fieldSources, Facts, TypePicker } from './fields';
import { TypeIcon } from './type-icon';
import { Icon } from '../icon';
import { Removal } from './removal';

interface Branch {
  parent: string | null;
  childrenByParent: Map<string | null, LoreType[]>;
  collapsed: string[];
  toggle: (id: string) => void;
  level: number;
  inherited: number;
}

function FieldCount({ type, inherited }: { type: LoreType; inherited: number }) {
  return (
    <span className="text-sm font-normal text-muted">
      {type.fields.length} {type.fields.length === 1 ? 'field' : 'fields'} here
      {inherited > 0 && <> · {inherited} inherited</>}
    </span>
  );
}
function TypeBranch(props: Branch) {
  const { parent, childrenByParent, collapsed, toggle, level } = props;
  return (
    <ul
      className={level > 0 && level < 5 ? 'ml-1 border-l border-border pl-1 sm:ml-5 sm:pl-3' : ''}
    >
      {childrenByParent.get(parent)?.map((type) => {
        const children = childrenByParent.get(type.id);
        const expanded = !collapsed.includes(type.id);
        return (
          <li key={type.id}>
            <div className="flex items-center gap-1 rounded-control py-1 hover:bg-surface sm:gap-2">
              {children ? (
                <Button
                  variant="swatch"
                  aria-label={(expanded ? 'Collapse ' : 'Expand ') + type.name}
                  aria-expanded={expanded}
                  onClick={() => {
                    toggle(type.id);
                  }}
                >
                  <Icon path={expanded ? 'm6 9 6 6 6-6' : 'm9 6 6 6-6 6'} />
                </Button>
              ) : (
                <span className="grid w-11 shrink-0 place-items-center text-muted">
                  <TypeIcon name={type.name} />
                </span>
              )}
              <a
                className="link-row min-w-0 flex-1 flex-wrap gap-x-4 font-semibold text-foreground no-underline hover:underline"
                href={'#type/' + type.id}
              >
                {type.name}
                <FieldCount type={type} inherited={props.inherited} />
              </a>
              <a
                href={'#new-type/' + type.id}
                className="link-row min-w-11 justify-center gap-1 px-2 text-sm no-underline hover:underline"
                aria-label={'Add subtype to ' + type.name}
              >
                <Icon path="M12 5v14M5 12h14" />
                <span className="hidden sm:inline">Add subtype</span>
              </a>
            </div>
            {children && expanded && (
              <TypeBranch
                {...props}
                parent={type.id}
                level={level + 1}
                inherited={props.inherited + type.fields.length}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Types() {
  const { state, universeId } = useLore();
  const [value, setValue] = usePreference('lore:collapsed:' + universeId);
  const collapsed = value.split(',').filter(Boolean);
  function toggle(id: string) {
    setValue(
      (collapsed.includes(id) ? collapsed.filter((v) => v !== id) : [...collapsed, id]).join(','),
    );
  }
  const branches = new Map<string | null, LoreType[]>();
  const active = state.types.filter((t) => !t.trashed).sort((a, b) => a.name.localeCompare(b.name));
  for (const type of active) {
    const branch = branches.get(type.parentId) ?? [];
    branch.push(type);
    branches.set(type.parentId, branch);
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>Lore types</h1>
        <a href="#new-type" className={buttonClasses('primary') + ' no-underline'}>
          New type
        </a>
      </div>
      <p className="text-muted">
        {active.length
          ? 'Select a type to edit its name, parent or fields. Subtypes inherit all parent fields.'
          : 'Create your first type, such as Rune or Profession, before adding entries.'}
      </p>
      <TypeBranch
        parent={null}
        level={0}
        inherited={0}
        childrenByParent={branches}
        toggle={toggle}
        collapsed={collapsed}
      />
    </>
  );
}

function TypeImpact({ type }: { type?: LoreType }) {
  const { state } = useLore();
  if (!type) return null;
  const affected = descendants(state, type.id);
  const children = affected.size - 1;
  const count = state.entries.filter(
    (entry) => !entry.trashed && affected.has(entry.typeId),
  ).length;
  return (
    <p className="text-sm text-muted">
      Changes apply to {children} {children === 1 ? 'subtype' : 'subtypes'} and {count} active{' '}
      {count === 1 ? 'entry' : 'entries'}.
    </p>
  );
}

function initialType(type?: LoreType, parent?: string) {
  return {
    name: type?.name ?? '',
    id: type?.id ?? crypto.randomUUID(),
    fields: type?.fields ?? [],
    parent: type?.parentId ?? parent ?? '',
  };
}
export function EditType({ type, parent }: { type?: LoreType; parent?: string }) {
  const { state, save, busy } = useLore();
  const [initial] = useState(() => initialType(type, parent));
  const { id } = initial;
  const [name, setName] = useState(initial.name);
  const [parentId, setParent] = useState(initial.parent);
  const [fields, setFields] = useState(initial.fields);
  const change: Change = {
    op: 'type',
    create: !type,
    id,
    name,
    parentId: parentId || null,
    fields,
  };
  const inherited = state.types.some((t) => t.id === parentId && !t.trashed)
    ? effectiveFields(state, parentId)
    : [];
  const warning =
    name.trim() && fields.every((f) => f.name.trim()) ? preview(state, [change]).error : '';
  return (
    <>
      <h1>{type ? 'Edit type' : 'New type'}</h1>
      <TypeImpact type={type} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save([change], 'types');
        }}
        className="grid min-w-0 max-w-3xl gap-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Type name"
            name="name"
            required
            maxLength={160}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <TypePicker
            label="Parent type"
            empty="No parent"
            exclude={id}
            value={parentId}
            onChange={setParent}
          />
        </div>
        {inherited.length > 0 && (
          <div className="grid min-w-0 gap-3">
            <h2>Inherited fields</h2>
            <Facts fields={inherited} sources={fieldSources(state.types)} />
          </div>
        )}
        <div className="grid gap-3">
          <h2>Fields on this type</h2>
          <Definitions fields={fields} onChange={setFields} />
        </div>
        {warning && <Notice tone="error">{warning}</Notice>}
        <div className="flex flex-wrap gap-4 border-t border-border pt-4">
          <Button type="submit" disabled={busy || !!warning}>
            Save type
          </Button>
          <a href="#types" className="link-row">
            Cancel
          </a>
        </div>
      </form>
      {type && <Removal items={[type]} destination="types" />}
    </>
  );
}
