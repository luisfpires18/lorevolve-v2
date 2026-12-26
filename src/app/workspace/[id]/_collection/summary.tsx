import { isFaction } from '@/modules/faction';
import { isLocation } from '@/modules/location';
import { isCharacter } from '@/modules/character';
import type { Entry } from '../../../../modules/lore';
import { printSpan } from '../../../../ui/inline';
import { typePath, useCollection } from './context';
import { EntryImage } from './images.client';
import { TypeIcon } from './type-icon';

export function excerpt(description: Entry['description']) {
  const start: Entry['description'] = [];
  let budget = 180;
  for (const span of description) {
    if ('mention' in span) {
      start.push(span);
      budget -= 16;
    } else {
      const first = span.text.split('\n\n', 1)[0] ?? '';
      const text = first.slice(0, budget);
      start.push({ ...span, text });
      if (text.length < span.text.length) {
        if (first.length > text.length) start.push({ text: '…' });
        break;
      }
      budget -= text.length;
    }
    if (budget <= 0) break;
  }
  return start;
}

function thumb(list: boolean, art: string | null, landscape: boolean) {
  if (landscape && art)
    return list
      ? 'w-16 aspect-video shrink-0 overflow-hidden rounded-inner'
      : 'w-20 @min-[14rem]:w-24 aspect-video shrink-0 overflow-hidden rounded-control';
  if (list) return 'size-10 shrink-0 overflow-hidden rounded-inner';
  return art
    ? 'h-24 w-20 shrink-0 overflow-hidden rounded-control @min-[14rem]:h-30 @min-[14rem]:w-23'
    : 'size-14 shrink-0 overflow-hidden rounded-control [&_svg]:size-7';
}

function ResultType({ entry, path, name }: { entry: Entry; path: string; name: string }) {
  return (
    <span
      className="flex items-center gap-1 text-sm font-normal text-muted [&_svg]:size-4"
      title={path}
    >
      <TypeIcon name={name} />
      <span className="line-clamp-1">
        {(isLocation(entry) || isCharacter(entry) || isFaction(entry)) && (
          <>{entry.profile.status} · </>
        )}
        {name}
      </span>
      {name !== path && <span className="sr-only">{path}</span>}
    </span>
  );
}

export function Summary({ entry, list }: { entry: Entry; list: boolean }) {
  const { state, domain, universeId, targets, labels } = useCollection();
  const path = typePath(state.types, entry.typeId);
  const name = state.types.find((type) => type.id === entry.typeId)?.name ?? '';
  const text = excerpt(entry.description)
    .map((span) => printSpan(span, targets))
    .join('');
  return (
    <>
      <span className={thumb(list, entry.image, labels.landscape)}>
        <EntryImage domain={domain} entry={entry} universeId={universeId} type={name} />
      </span>
      <span
        className={
          list
            ? 'grid flex-1 min-w-0 items-center font-compact @md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] @md:gap-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2.4fr)]'
            : 'grid flex-1 min-w-0 gap-1'
        }
      >
        <span
          className={
            list
              ? 'line-clamp-1 @md:line-clamp-2 font-medium leading-snug'
              : 'line-clamp-3 font-serif tracking-tight leading-snug'
          }
        >
          {entry.name}
        </span>
        <ResultType entry={entry} path={path} name={name} />
        {text && (list || entry.name.length < 30) && (
          <span
            className={
              list
                ? 'hidden truncate font-sans font-normal text-muted @2xl:block'
                : 'line-clamp-1 @min-[14rem]:line-clamp-2 text-sm leading-snug font-normal text-muted'
            }
          >
            {text}
          </span>
        )}
      </span>
    </>
  );
}
