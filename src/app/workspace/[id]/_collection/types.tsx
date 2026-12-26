import { useState } from 'react';
import { descendants, type LoreType, type Change } from '../../../../modules/lore';
import { Field } from '../../../../ui/field';
import {
  CollectionTools,
  NewLink,
  SearchField,
  NameOrder,
  ViewSwitch,
} from '../../../../ui/collection';
import { usePreference } from '../../../../ui/use-preference';
import { TypeBranch, typeTree } from './type-tree';
import { CatalogueTitle, EditActions } from './tabs';
import { useCollection, previewError } from './context';
import { Definitions } from './definitions';
import { DetailSection } from './details';
import { inheritedFields, fieldSources, Facts, TypePicker } from './fields';

import { Removal } from './removal';

export function Types() {
  const { state, universeId, domain, labels } = useCollection();
  const [value, setValue] = usePreference(domain + ':collapsed:' + universeId);
  const [view, setView] = usePreference(
    domain === 'lore' ? 'types:layout' : domain + ':types:layout',
  );
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const [hidden, setHidden] = useState<string[]>([]);
  const collapsed = search.trim() ? hidden : value.split(',').filter(Boolean);
  function toggle(id: string) {
    const next = collapsed.includes(id) ? collapsed.filter((v) => v !== id) : [...collapsed, id];
    if (search.trim()) setHidden(next);
    else setValue(next.join(','));
  }
  const active = state.types.filter((t) => !t.trashed);
  const branches = typeTree(active, search, order);
  return (
    <>
      <CatalogueTitle route="types">
        <NewLink href="#new-type">New type</NewLink>
      </CatalogueTitle>
      <h2 data-view-title>{labels.types}</h2>
      {active.length > 0 && (
        <CollectionTools>
          <SearchField
            label="Search types"
            value={search}
            update={(v) => {
              setSearch(v);
              setHidden([]);
            }}
          />
          <NameOrder value={order} update={setOrder} />
          <ViewSwitch
            list={view !== 'cards'}
            change={(list) => {
              setView(list ? 'list' : 'cards');
            }}
          />
        </CollectionTools>
      )}
      {!active.length ? (
        <p className="text-muted">
          Create a type such as {labels.examples} to define the fields your {labels.plural} share.
        </p>
      ) : !branches.size ? (
        <p role="status" className="text-muted">
          No matching types. Try another name.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">
            Select a type to edit its name, parent or fields. Subtypes inherit all parent fields.
          </p>
          <TypeBranch
            parent={null}
            level={0}
            grid={view === 'cards'}
            inherited={0}
            childrenByParent={branches}
            toggle={toggle}
            collapsed={collapsed}
          />
        </>
      )}
    </>
  );
}

function TypeImpact({ type }: { type?: LoreType }) {
  const { state, labels } = useCollection();
  if (!type) return null;
  const affected = descendants(state, type.id);
  const children = affected.size - 1;
  const count = state.entries.filter(
    (entry) => !entry.trashed && affected.has(entry.typeId),
  ).length;
  return (
    <p className="text-sm text-muted">
      Changes apply to{' '}
      {children > 0 && (
        <>
          {children} {children === 1 ? 'subtype' : 'subtypes'} and{' '}
        </>
      )}
      {count} active {count === 1 ? labels.single : labels.plural}.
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
  const collection = useCollection();
  const { state, save, busy } = collection;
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
  const inherited = inheritedFields(state, parentId);
  const warning =
    name.trim() && fields.every((f) => f.name.trim()) ? previewError(collection, [change]) : '';
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save([change], 'types');
        }}
        className="entry-editor grid min-w-0 gap-5"
      >
        <EditActions
          subject="type"
          cancel="#types"
          creating={!type}
          dirty={name !== initial.name || parentId !== initial.parent || fields !== initial.fields}
          disabled={busy}
          warning={warning}
        />
        <div className="type-layout">
          <div className="entry-writing grid min-w-0 gap-5">
            <DetailSection icon="type" title="Type details">
              <div className="grid min-w-0 gap-4 @lg:grid-cols-2 @min-[60rem]:grid-cols-1">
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
              <TypeImpact type={type} />
            </DetailSection>
            {inherited.length > 0 && (
              <DetailSection icon="choice" title="Inherited fields">
                <Facts fields={inherited} sources={fieldSources(state.types)} />
              </DetailSection>
            )}
          </div>
          <Definitions fields={fields} onChange={setFields} />
        </div>
      </form>
      {type && (
        <div className="border-t border-border pt-4">
          <Removal items={[type]} destination="types" />
        </div>
      )}
    </>
  );
}
