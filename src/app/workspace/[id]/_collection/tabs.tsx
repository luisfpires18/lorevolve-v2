import { useCollection } from './context';
import { useDraftWarning } from './draft';
import { useRef, type ReactNode } from 'react';
import { CollectionHeader } from '../../../../ui/collection';
import { Notice } from '../../../../ui/notice';
import { Icon, trashPath } from '../../../../ui/icon';
import { Button, buttonClasses } from '../../../../ui/button';

function currentView(route: string) {
  const page = route.split('/')[0] ?? 'catalogue';
  if (['type', 'types', 'new-type'].includes(page)) return 'types';
  if (['trash', 'restore'].includes(page)) return 'trash';
  return 'catalogue';
}

export function Tabs({ route, total }: { route: string; total?: number }) {
  const { labels, state } = useCollection();
  const current = currentView(route);
  const entries = state.entries.filter((item) => !item.trashed).length;
  const types = state.types.filter((item) => !item.trashed).length;
  const trash = state.entries.length + state.types.length - entries - types;
  const views = [
    [
      'catalogue',
      'All ' + labels.plural,
      entries,
      'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    ],
    ['types', 'Types', types, 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4'],
    ['trash', 'Trash', trash, trashPath],
  ] as const;
  return (
    <>
      <nav
        className="flex flex-wrap justify-between border-b border-border font-semibold sm:justify-start sm:gap-6"
        aria-label={labels.catalogue + ' views'}
      >
        {views.map(([view, label, count, icon]) => (
          <a
            key={view}
            data-view={view}
            className="group link-row -mb-px min-h-12 gap-1 rounded-t-control border-b-2 border-transparent px-1 text-muted no-underline hover:bg-highlight hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:bg-highlight aria-[current=page]:text-primary sm:gap-2 sm:px-2 max-[375px]:text-sm max-[375px]:[&_svg]:hidden"
            href={'#' + view}
            aria-describedby={'count-' + view}
            aria-current={view === current ? 'page' : undefined}
          >
            <Icon path={icon} />
            {label}
            <span
              id={'count-' + view}
              aria-hidden="true"
              className="min-w-5 rounded-control bg-foreground/5 px-1 text-center text-sm font-medium tabular-nums group-aria-[current=page]:bg-primary/15 max-sm:hidden"
            >
              {count}
            </span>
          </a>
        ))}
      </nav>
      {total !== undefined && total < entries && (
        <p role="status" className="text-sm text-muted">
          {total} of {entries} {labels.plural}
        </p>
      )}
    </>
  );
}

function ValidationLink() {
  return (
    <Button
      variant="quiet"
      onClick={(event) => {
        const form = event.currentTarget.form;
        form?.querySelector<HTMLElement>('[aria-invalid=true], [role=alert][tabindex]')?.focus();
      }}
    >
      Review errors
    </Button>
  );
}

export function EditActions({
  subject,
  warning,
  invalidFields = false,
  cancel,
  creating,
  dirty,
  disabled,
}: {
  subject: string;
  warning: string;
  invalidFields?: boolean;
  cancel: string;
  creating: boolean;
  dirty: boolean;
  disabled: boolean;
}) {
  const notice = useRef<HTMLParagraphElement>(null);
  useDraftWarning(dirty, subject);
  const invalid = invalidFields || !!warning;
  return (
    <>
      <div className="entry-actions flex flex-wrap items-center justify-between gap-2">
        <h1>
          {creating ? 'New' : 'Edit'} {subject}
        </h1>
        {invalid && <ValidationLink />}
        {dirty && <span className="text-sm text-muted">Unsaved changes</span>}
        <div className="ml-auto flex items-center gap-4">
          <a href={cancel} className={buttonClasses('quiet') + ' no-underline'}>
            Cancel
          </a>
          <Button type="submit" disabled={disabled || invalid}>
            Save {subject}
          </Button>
        </div>
      </div>
      {warning && (
        <Notice ref={notice} tone="error">
          {warning}
        </Notice>
      )}
    </>
  );
}

export function CatalogueTitle({
  route,
  total,
  children,
}: {
  route: 'catalogue' | 'types' | 'trash';
  total?: number;
  children?: ReactNode;
}) {
  const { labels } = useCollection();
  const refresh = 'Refresh ' + labels.catalogue.toLowerCase();
  return (
    <div className="grid gap-3">
      <CollectionHeader
        title={labels.catalogue}
        tools={
          <Button
            variant="swatch"
            aria-label={refresh}
            title={refresh}
            onClick={() => {
              location.reload();
            }}
          >
            <Icon path="M20 5v5h-5M4 19v-5h5M4 10a8 8 0 0 1 15-2l1 2M20 14a8 8 0 0 1-15 2l-1-2" />
          </Button>
        }
      >
        {children}
      </CollectionHeader>
      <Tabs route={route} total={total} />
    </div>
  );
}
