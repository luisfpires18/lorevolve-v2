import type { LoreType } from '../../../../modules/lore';
import { Button, buttonClasses } from '../../../../ui/button';
import { Icon } from '../../../../ui/icon';
import { Results } from '../../../../ui/results';
import { TypeIcon } from './type-icon';
interface Branch {
  parent: string | null;
  childrenByParent: Map<string | null, LoreType[]>;
  collapsed: string[];
  toggle: (id: string) => void;
  level: number;
  inherited: number;
  grid: boolean;
}

function FieldCount({ type, inherited }: { type: LoreType; inherited: number }) {
  return (
    <span className="ml-auto flex flex-col items-end gap-x-4 text-sm text-muted tabular-nums @sm:flex-row-reverse">
      <span>
        {type.fields.length} {type.fields.length === 1 ? 'field' : 'fields'}
      </span>
      {inherited > 0 && <span>{inherited} inherited</span>}
    </span>
  );
}
function BranchIcon({
  type,
  childrenVisible: expanded,
  expandable,
  toggle,
}: {
  type: LoreType;
  childrenVisible: boolean;
  expandable: boolean;
  toggle: Branch['toggle'];
}) {
  return expandable ? (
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
  );
}
export function TypeBranch(props: Branch) {
  const { parent, childrenByParent, collapsed, toggle, level } = props;
  const items = childrenByParent.get(parent)?.map((type) => {
    const children = childrenByParent.get(type.id);
    const expanded = !collapsed.includes(type.id);
    return (
      <li
        key={type.id}
        className={props.grid && !level ? 'min-w-0 rounded-control bg-surface p-2' : 'min-w-0'}
      >
        <div className="flex items-center gap-1 rounded-control py-1 hover:bg-highlight sm:gap-2">
          <BranchIcon
            type={type}
            childrenVisible={expanded}
            expandable={!!children}
            toggle={toggle}
          />
          <a
            className="link-row group @container min-w-0 flex-1 wrap-anywhere text-foreground no-underline"
            href={'#type/' + type.id}
          >
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 @sm:items-baseline">
              <span className="font-serif font-semibold group-hover:underline">{type.name}</span>
              <FieldCount type={type} inherited={props.inherited} />
            </span>
          </a>
          <a
            href={'#new-type/' + type.id}
            className={buttonClasses('quiet') + ' min-w-11 gap-1 no-underline'}
            aria-label={'Add subtype to ' + type.name}
          >
            <Icon path="M12 5v14M5 12h14" />
            {!props.grid && <span className="hidden sm:inline">Add subtype</span>}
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
  });
  if (!level)
    return (
      <Results list={!props.grid} wide>
        {items}
      </Results>
    );
  return (
    <ul className={level < 5 ? 'ml-1 border-l border-border pl-1 sm:ml-3 sm:pl-2' : ''}>{items}</ul>
  );
}

export function typeTree(types: LoreType[], search: string, order: 'asc' | 'desc') {
  const all = new Map(types.map((t) => [t.id, t]));
  const branches = new Map<string | null, LoreType[]>();
  const visible = new Set<string>();
  const q = search.trim().toLowerCase();
  for (const type of types) {
    if (!type.name.toLowerCase().includes(q)) continue;
    let node: LoreType | undefined = type;
    while (node && !visible.has(node.id)) {
      visible.add(node.id);
      node = node.parentId ? all.get(node.parentId) : undefined;
    }
  }
  for (const type of types
    .filter((t) => visible.has(t.id))
    .sort((a, b) => (order === 'asc' ? 1 : -1) * a.name.localeCompare(b.name))) {
    const branch = branches.get(type.parentId) ?? [];
    branch.push(type);
    branches.set(type.parentId, branch);
  }
  return branches;
}
