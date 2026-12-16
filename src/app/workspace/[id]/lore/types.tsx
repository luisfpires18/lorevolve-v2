import { useState } from 'react';
import { effectiveFields, type LoreType, type Change } from '../../../../modules/lore';
import { Field } from '../../../../ui/field';
import { Button, buttonClasses } from '../../../../ui/button';
import { Notice } from '../../../../ui/notice';
import { useLore, usePreference, preview } from './context';
import { Definitions, Facts, TypePicker } from './fields';
import { Removal } from './removal';

interface Branch {
  parent: string | null;
  childrenByParent: Map<string | null, LoreType[]>;
  collapsed: string[];
  toggle: (id: string) => void;
  level: number;
}

function fieldCount(type: LoreType) {
  return String(type.fields.length) + (type.fields.length === 1 ? ' field' : ' fields');
}
function TypeBranch(props: Branch) {
  const { parent, childrenByParent, collapsed, toggle, level } = props;
  return (
    <ul className={level > 0 && level < 5 ? 'pl-4 sm:pl-8' : ''}>
      {childrenByParent.get(parent)?.map((type) => {
        const children = childrenByParent.get(type.id);
        const expanded = !collapsed.includes(type.id);
        return (
          <li key={type.id}>
            <div className="flex items-center gap-2 border-b border-border py-1">
              {children ? (
                <Button
                  variant="swatch"
                  aria-label={(expanded ? 'Collapse ' : 'Expand ') + type.name}
                  aria-expanded={expanded}
                  onClick={() => {
                    toggle(type.id);
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d={expanded ? 'M4 7l6 6 6-6' : 'M7 4l6 6-6 6'} />
                  </svg>
                </Button>
              ) : (
                <span className="w-11 shrink-0" />
              )}
              <a
                className="link-row min-w-0 flex-1 flex-wrap gap-x-3 font-semibold"
                href={'#type/' + type.id}
              >
                {type.name}
                <span className="text-sm font-normal text-muted">{fieldCount(type)}</span>
              </a>
              <a
                href={'#new-type/' + type.id}
                className="link-row text-sm"
                aria-label={'Add subtype to ' + type.name}
              >
                Add subtype
              </a>
            </div>
            {children && expanded && <TypeBranch {...props} parent={type.id} level={level + 1} />}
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
        childrenByParent={branches}
        toggle={toggle}
        collapsed={collapsed}
      />
    </>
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
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save([change], 'types');
        }}
        className="grid gap-6"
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
          <div className="grid gap-3">
            <h2>Inherited fields</h2>
            <Facts fields={inherited} />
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
