import { LinkList } from './links';
import { sourceName } from '@/modules/universe';
import { collectionPaths } from '../destinations';
import { children as childEntries } from '@/modules/lore';
import { ParentPath } from './branches';
import { DetailSection, FactList } from './details';
import { profileFacts, Identity } from './identity';
import { useId, useRef, useState } from 'react';
import { backlinks, effectiveFields, type Entry } from '../../../../modules/lore';
import { Button, buttonClasses } from '../../../../ui/button';
import { RichText } from '../../../../ui/rich-text.client';
import { Icon } from '../../../../ui/icon';
import { typePath, useCollection } from './context';
import { Facts, fieldSources, populated } from './fields';
import { Artwork, EntryImage, EntryThumbnail } from './images.client';
import { Removal } from './removal';
import { excerpt } from './summary';
import { TypeIcon } from './type-icon';

const link = (id: string) => '#entry/' + id;

function RelatedEntries({ entry, compact }: { entry: Entry; compact: boolean }) {
  const { state, domain, labels, incoming: mentions, universeId } = useCollection();
  if (domain === 'character') return null;
  const incoming = domain !== 'lore' ? childEntries(state, entry.id) : backlinks(state, entry.id);
  const external = mentions.filter((row) => row.target === entry.id && !row.trashed);
  if (!incoming.length && !external.length) return null;
  const Title = compact ? 'h3' : 'h2';
  return (
    <section>
      <Title className="mb-1 font-serif text-lg font-semibold">
        {domain === 'lore' ? 'Mentioned in' : 'Child ' + labels.plural}
      </Title>
      <ul className="divide-y divide-border">
        {incoming.map((item) => {
          const type = state.types.find((t) => t.id === item.typeId)?.name;
          return (
            <li key={item.id}>
              <a
                href={link(item.id)}
                className="flex items-center gap-3 py-3 text-foreground no-underline hover:text-primary"
              >
                <EntryThumbnail entry={item} size="row" type={type} />
                <span className="grid min-w-0 flex-1 gap-1">
                  <span className="font-serif font-medium leading-snug">{item.name}</span>
                  <span className="text-sm text-muted">{type}</span>
                </span>
                <Icon path="m9 6 6 6-6 6" />
              </a>
            </li>
          );
        })}
        {external.map((row) => (
          <li key={row.domain + row.id}>
            <a
              className="flex items-center justify-between gap-3 py-3 text-foreground no-underline hover:text-primary"
              href={'/workspace/' + universeId + collectionPaths[row.domain] + link(row.id)}
            >
              <span className="min-w-0 wrap-anywhere">{sourceName(row)}</span>
              <Icon path="m9 6 6 6-6 6" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EntryFacts({ entry }: { entry: Entry }) {
  const { state, labels } = useCollection();
  const inherited = populated(entry, effectiveFields(state, entry.typeId));
  const individual = populated(entry, entry.fields);
  const type = state.types.find((item) => item.id === entry.typeId);
  return (
    <>
      {inherited.length > 0 && (
        <DetailSection icon="type" title="Type fields">
          <Facts
            fields={inherited}
            values={entry.values}
            sources={type?.parentId ? fieldSources(state.types) : undefined}
          />
        </DetailSection>
      )}
      {individual.length > 0 && (
        <DetailSection icon="custom" title={labels.label + '-only fields'}>
          <Facts fields={individual} values={entry.values} />
        </DetailSection>
      )}
      <LinkList entry={entry} />
      <RelatedEntries entry={entry} compact={false} />
    </>
  );
}

function EntryHeader({ entry }: { entry: Entry }) {
  const { labels } = useCollection();
  const [expanded, setExpanded] = useState(false);
  const panel = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <header
      className="grid min-w-0 gap-4"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && expanded) {
          setExpanded(false);
          trigger.current?.focus();
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 flex-auto text-2xl tracking-tight sm:text-3xl">{entry.name}</h1>
        <div className="ml-auto flex items-center gap-2">
          <a href={'#edit/' + entry.id} className={buttonClasses('primary') + ' no-underline'}>
            <Icon path="M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4" />
            <span>
              Edit<span className="max-sm:sr-only"> {labels.single}</span>
            </span>
          </a>
          <Button
            ref={trigger}
            variant="swatch"
            aria-label={labels.label + ' actions'}
            title={labels.label + ' actions'}
            aria-expanded={expanded}
            aria-controls={panel}
            onClick={() => {
              setExpanded(!expanded);
            }}
          >
            <Icon path="M4 12h1M11.5 12h1M19 12h1" />
          </Button>
        </div>
      </div>
      <div id={panel} hidden={!expanded}>
        {expanded && <Removal items={[entry]} destination="catalogue" />}
      </div>
      <Identity entry={entry} />
      <Classification entry={entry} />
    </header>
  );
}

function EntryText({ entry, compact }: { entry: Entry; compact: boolean }) {
  const { targets, domain, universeId } = useCollection();
  return (
    <RichText
      value={compact ? excerpt(entry.description) : entry.description}
      targets={targets}
      link={domain !== 'lore' ? (id) => '/workspace/' + universeId + '/lore' + link(id) : link}
    />
  );
}

function Classification({ entry }: { entry: Entry }) {
  const { state } = useCollection();
  const type = state.types.find((t) => t.id === entry.typeId);
  return (
    <div className="entry-identity grid gap-2">
      <ParentPath entry={entry} />
      <FactList
        rows={[
          {
            id: 'type',
            name: 'Type',
            icon: <TypeIcon name={type?.name ?? ''} />,
            value: typePath(state.types, entry.typeId),
          },
          ...profileFacts(entry),
        ]}
      />
    </div>
  );
}

function QuickDetails({ entry }: { entry: Entry }) {
  const { state, universeId, domain, labels } = useCollection();
  const fields = populated(entry, [...effectiveFields(state, entry.typeId), ...entry.fields]);
  return (
    <article
      data-landscape={labels.landscape}
      className="quick-details grid min-w-0 items-start gap-5 sm:gap-7"
    >
      {entry.image && (
        <div className="quick-art flex justify-center overflow-hidden rounded-control">
          <EntryImage domain={domain} entry={entry} universeId={universeId} original />
        </div>
      )}
      <div className="grid min-w-0 gap-4">
        <header className="grid min-w-0 gap-2">
          <h2 className="text-2xl tracking-tight sm:text-3xl" aria-live="polite">
            {entry.name}
          </h2>
          <Identity entry={entry} />
        </header>
        <Classification entry={entry} />
        {entry.description.length > 0 && <EntryText entry={entry} compact />}
        <div className="grid min-w-0 gap-2 empty:hidden">
          {fields.length > 0 && <Facts fields={fields.slice(0, 5)} values={entry.values} />}
        </div>
        <div className="sticky -bottom-4 -mb-4 flex flex-wrap items-center gap-2 bg-surface pt-2 pb-4 sm:-bottom-6 sm:-mb-6 sm:pb-6">
          <a href={link(entry.id)} className={buttonClasses('primary') + ' no-underline'}>
            Open {labels.single}
          </a>
          <a href={'#edit/' + entry.id} className={buttonClasses('secondary') + ' no-underline'}>
            <span>
              Edit<span className="max-sm:sr-only"> {labels.single}</span>
            </span>
          </a>
        </div>
        <LinkList entry={entry} />
        <RelatedEntries entry={entry} compact />
      </div>
    </article>
  );
}

export function EntryDetails({ entry, compact = false }: { entry: Entry; compact?: boolean }) {
  const { universeId, labels } = useCollection();
  if (compact) return <QuickDetails entry={entry} />;
  const substantial =
    entry.description.reduce(
      (length, span) => length + ('text' in span ? span.text.length : 16),
      0,
    ) > 450;
  const facts = (
    <div className="entry-facts grid min-w-0 gap-6 empty:hidden">
      <EntryFacts entry={entry} />
    </div>
  );
  const beside = substantial || (!entry.image && entry.description.length > 0);
  return (
    <article className="entry-layout" data-landscape={labels.landscape}>
      <div className="entry-copy">
        <EntryHeader entry={entry} />
        {entry.description.length > 0 && (
          <div className="order-2 min-w-0 sm:text-lg sm:[&_p]:leading-8">
            <EntryText entry={entry} compact={false} />
          </div>
        )}
        {!beside && facts}
      </div>
      <div className="entry-support">
        {entry.image && (
          <div className="entry-art order-1 grid min-w-0">
            <Artwork entry={entry} universeId={universeId} />
          </div>
        )}
        {beside && facts}
      </div>
    </article>
  );
}
