import type { ReactNode } from 'react';
import { CollectionHeader } from '../../../../ui/collection';
import { Icon } from '../../../../ui/icon';
import { Button, buttonClasses } from '../../../../ui/button';

export function Tabs({ route }: { route: string }) {
  const current = route.split('/')[0];
  return (
    <nav className="flex flex-wrap items-center text-sm font-medium sm:gap-1" aria-label="Lore">
      {['catalogue', 'types', 'trash'].map((view) => (
        <a
          key={view}
          data-view={view}
          className="link-row min-w-11 justify-center rounded-control border-0 px-1 text-muted no-underline hover:bg-surface aria-[current=page]:font-semibold aria-[current=page]:text-primary sm:px-3"
          href={'#' + view}
          aria-current={view === current ? 'page' : undefined}
        >
          {view === 'catalogue' && route !== 'catalogue'
            ? 'Back to lore'
            : view.charAt(0).toUpperCase() + view.slice(1)}
        </a>
      ))}
    </nav>
  );
}

const titles = { catalogue: 'Lore', types: 'Lore types', trash: 'Trash' };
export function LoreHeader({
  route,
  total,
  children,
}: {
  route: keyof typeof titles;
  total: number;
  children?: ReactNode;
}) {
  const count =
    route === 'catalogue' ? (
      <>
        {total} <span className="max-sm:sr-only">{total === 1 ? 'entry' : 'entries'}</span>
      </>
    ) : (
      total
    );
  return (
    <CollectionHeader
      title={titles[route]}
      count={count}
      tools={
        <>
          <div className="collapsed-routes hidden [&_a[aria-current=page]]:hidden [&_a[data-view=catalogue]]:hidden">
            <Tabs route={route} />
          </div>
          <Button
            variant="swatch"
            aria-label="Refresh lore"
            title="Refresh lore"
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
        <a
          className={buttonClasses('quiet') + ' no-underline'}
          href="#catalogue"
          title="Back to lore"
        >
          <Icon path="M19 12H5m7-7-7 7 7 7" />
          <span className="max-lg:sr-only lg:ml-2">Back to lore</span>
        </a>
      )}
      {children}
    </CollectionHeader>
  );
}
