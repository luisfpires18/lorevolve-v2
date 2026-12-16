import { CharacterFacts, Identity } from './character';
import { useId, useRef, useState } from 'react';
import { backlinks, effectiveFields, type Entry } from '../../../../modules/lore';
import { Button, buttonClasses } from '../../../../ui/button';
import { RichText } from '../../../../ui/rich-text.client';
import { Icon } from '../../../../ui/icon';
import { typePath, useCollection } from './context';
import { Facts, fieldSources } from './fields';
import { EntryImage } from './images.client';
import { Removal } from './removal';
import { excerpt } from './summary';
import { TypeIcon } from './type-icon';

const link = (id: string) => '#entry/' + id;

function MentionedIn({ entry, compact }: { entry: Entry; compact: boolean }) {
  const { state, universeId, domain } = useCollection();
  if (domain === 'character') return null;
  const incoming = backlinks(state, entry.id);
  if (!incoming.length) return null;
  const Title = compact ? 'h3' : 'h2';
  return (
    <section>
      <Title className="mb-1 font-serif text-lg font-semibold">Mentioned in</Title>
      <ul className="divide-y divide-border">
        {incoming.map((item) => {
          const type = state.types.find((t) => t.id === item.typeId)?.name;
          return (
            <li key={item.id}>
              <a
                href={link(item.id)}
                className="flex items-center gap-3 py-3 text-foreground no-underline hover:text-primary"
              >
                <span className="size-11 shrink-0 overflow-hidden rounded-control">
                  <EntryImage entry={item} universeId={universeId} type={type} />
                </span>
                <span className="grid min-w-0 flex-1 gap-1">
                  <span className="font-serif font-medium leading-snug">{item.name}</span>
                  <span className="text-sm text-muted">{type}</span>
                </span>
                <Icon path="m9 6 6 6-6 6" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EntryFacts({ entry }: { entry: Entry }) {
  const { state, labels } = useCollection();
  const inherited = effectiveFields(state, entry.typeId);
  const type = state.types.find((item) => item.id === entry.typeId);
  return (
    <>
      <CharacterFacts entry={entry} />
      {inherited.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg">Type fields</h2>
          <Facts
            fields={inherited}
            values={entry.values}
            sources={type?.parentId ? fieldSources(state.types) : undefined}
          />
        </section>
      )}
      {entry.fields.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg">{labels.label}-only fields</h2>
          <Facts fields={entry.fields} values={entry.values} />
        </section>
      )}
      <MentionedIn entry={entry} compact={false} />
    </>
  );
}

function EntryHeader({ entry }: { entry: Entry }) {
  const { state, labels } = useCollection();
  const [expanded, setExpanded] = useState(false);
  const panel = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const type = state.types.find((t) => t.id === entry.typeId);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 font-semibold text-primary">
          {type && <TypeIcon name={type.name} />}
          {typePath(state.types, entry.typeId)}
        </p>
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
      <h1 className="text-2xl tracking-tight sm:text-3xl">{entry.name}</h1>
      <Identity entry={entry} />
    </header>
  );
}

function EntryText({ entry, compact }: { entry: Entry; compact: boolean }) {
  const { targets, domain, universeId } = useCollection();
  if (!entry.description.length) return <p className="text-muted">No description yet.</p>;
  return (
    <RichText
      value={compact ? excerpt(entry.description) : entry.description}
      targets={targets}
      link={domain === 'character' ? (id) => '/workspace/' + universeId + '/lore' + link(id) : link}
    />
  );
}

function QuickDetails({ entry }: { entry: Entry }) {
  const { state, universeId, labels } = useCollection();
  const fields = [...effectiveFields(state, entry.typeId), ...entry.fields];
  return (
    <article className="grid min-w-0 gap-3">
      {entry.image && (
        <div className="overflow-hidden rounded-control [&_img]:max-h-60">
          <EntryImage entry={entry} universeId={universeId} original />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-primary">{typePath(state.types, entry.typeId)}</p>
        <div className="flex flex-wrap items-center gap-3">
          <a href={link(entry.id)} className={buttonClasses('primary') + ' no-underline'}>
            Open {labels.single}
          </a>
          <a href={'#edit/' + entry.id} className={buttonClasses('secondary') + ' no-underline'}>
            Edit {labels.single}
          </a>
        </div>
      </div>
      <h2 className="text-2xl" aria-live="polite">
        {entry.name}
      </h2>
      <Identity entry={entry} />
      <EntryText entry={entry} compact />
      <CharacterFacts entry={entry} />
      {fields.length > 0 && <Facts fields={fields} values={entry.values} />}
      <MentionedIn entry={entry} compact />
    </article>
  );
}

export function EntryDetails({ entry, compact = false }: { entry: Entry; compact?: boolean }) {
  const { universeId } = useCollection();
  if (compact) return <QuickDetails entry={entry} />;
  return (
    <article className="grid max-w-6xl items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)] lg:gap-8 xl:gap-12">
      <div className="contents lg:grid lg:gap-7">
        <EntryHeader entry={entry} />
        <div className="order-2 min-w-0 sm:text-lg sm:[&_p]:leading-8">
          <EntryText entry={entry} compact={false} />
        </div>
      </div>
      <div className="contents lg:grid lg:gap-6">
        {entry.image && (
          <div className="order-1 min-w-0 overflow-hidden rounded-control">
            <EntryImage entry={entry} universeId={universeId} original />
          </div>
        )}
        <div className="order-3 grid min-w-0 gap-6 [&_dd]:text-base [&_dd]:font-semibold [&_dt]:text-base [&_dl>div]:py-3 [&_dl>div]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <EntryFacts entry={entry} />
        </div>
      </div>
    </article>
  );
}
