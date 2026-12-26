import { useCollection } from './context';
import { useDraftWarning } from './draft';
import { useRef, type ReactNode } from 'react';
import { CollectionHeader } from '../../../../ui/collection';
import { Notice } from '../../../../ui/notice';
import { Icon } from '../../../../ui/icon';
import { Button, buttonClasses } from '../../../../ui/button';

export function Tabs({ route }: { route: string }) {
  const { labels } = useCollection();
  const current = route.split('/')[0];
  return (
    <nav
      className="flex flex-wrap items-center text-sm font-medium sm:gap-1"
      aria-label={labels.catalogue}
    >
      {['catalogue', 'types', 'trash'].map((view) => (
        <a
          key={view}
          data-view={view}
          className="link-row min-w-11 justify-center rounded-control border-0 px-1 text-muted no-underline hover:bg-surface aria-[current=page]:font-semibold aria-[current=page]:text-primary sm:px-3"
          href={'#' + view}
          aria-current={view === current ? 'page' : undefined}
        >
          {view === 'catalogue' && route !== 'catalogue'
            ? 'Back to ' + labels.catalogue.toLowerCase()
            : view.charAt(0).toUpperCase() + view.slice(1)}
        </a>
      ))}
    </nav>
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
  total: number;
  children?: ReactNode;
}) {
  const { labels } = useCollection();
  const back = 'Back to ' + labels.catalogue.toLowerCase();
  const refresh = 'Refresh ' + labels.catalogue.toLowerCase();
  const count =
    route === 'catalogue' ? (
      <>
        {total}{' '}
        <span className="max-sm:sr-only">{total === 1 ? labels.single : labels.plural}</span>
      </>
    ) : (
      total
    );
  return (
    <CollectionHeader
      title={labels[route]}
      count={count}
      tools={
        <>
          <div className="collapsed-routes hidden [&_a[aria-current=page]]:hidden [&_a[data-view=catalogue]]:hidden">
            <Tabs route={route} />
          </div>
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
        </>
      }
    >
      {route !== 'catalogue' && (
        <a className={buttonClasses('quiet') + ' no-underline'} href="#catalogue" title={back}>
          <Icon path="M19 12H5m7-7-7 7 7 7" />
          <span className="max-lg:sr-only lg:ml-2">{back}</span>
        </a>
      )}
      {children}
    </CollectionHeader>
  );
}
