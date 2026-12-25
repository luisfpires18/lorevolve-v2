import { placeIcon } from '../destinations';
import type { ReactNode, ReactElement } from 'react';
import { Icon } from '@/ui/icon';

const symbols = {
  geography: placeIcon,
  identity: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
  picture:
    'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3 17l6-6 4 4 3-3 5 5M16 7h.01',
  age: 'M5 3h14M5 21h14M7 3v4c0 3 10 7 10 10v4M17 3v4c0 3-10 7-10 10v4M8 7h8',
  date: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
  status: 'M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8 11l3 3 5-5',
  choice: 'M3 5h3v3H3zM10 6.5h11M3 16h3v3H3zM10 17.5h11',
  boolean: 'M4 4h16v16H4zM8 12l3 3 5-6',
  number: 'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
  text: 'M4 8V5h16v3M12 5v14m-4 0h8',
  multiline: 'M4 5h16M4 10h16M4 15h16M4 20h10',
  type: 'M3 4h8l10 10-7 7L3 10zM7 8h.1',
  custom: 'M4 6h5m5 0h6M4 18h10m5 0h1M9 3v6h5V3zM14 15v6h5v-6z',
  writing: 'M4 19l1-5L16 3l5 5-11 11-6 1zM13 6l5 5M14 20h7',
};

type SymbolName = keyof typeof symbols;

export function DetailSection({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon: SymbolName;
  action?: ReactNode;
  children: ReactNode;
}) {
  const heading = (
    <h2 className="flex items-center gap-2 text-lg">
      <span className="text-primary">
        <Icon path={symbols[icon]} />
      </span>
      {title}
    </h2>
  );
  return (
    <section className="detail-section grid min-w-0 content-start gap-4">
      {action ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {heading}
          {action}
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}

export interface Fact {
  id: string;
  name: string;
  icon: SymbolName | ReactElement;
  value: string | number;
  source?: string;
}

export function FactList({ rows }: { rows: Fact[] }) {
  if (!rows.length) return null;
  return (
    <dl className="fact-list">
      {rows.map(({ id, name, source, value, icon }) => (
        <div
          key={id}
          className={String(value).length > 32 || icon === 'multiline' ? 'fact fact-wide' : 'fact'}
        >
          <dt>
            <span className="fact-symbol" aria-hidden="true">
              {typeof icon === 'string' ? <Icon path={symbols[icon]} /> : icon}
            </span>
            <span className="uppercase tracking-wide">{name}</span>
            {source && <span className="block">From {source}</span>}
          </dt>
          <dd className="whitespace-pre-wrap">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
