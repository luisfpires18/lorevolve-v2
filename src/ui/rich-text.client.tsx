'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from './button';
import { TextArea } from './field';
import { editText, formatRange, printSpan, replaceRange, type Span, type Target } from './inline';

interface DocumentProps {
  value: Span[];
  targets: Target[];
}
export function RichText({
  value,
  targets,
  link,
}: DocumentProps & { link?: (id: string) => string }) {
  return (
    <p className="max-w-prose font-serif leading-relaxed whitespace-pre-wrap wrap-anywhere">
      {value.map((span, i) => {
        if ('mention' in span) {
          const title = targets.find((item) => item.id === span.mention)?.name;
          if (!title)
            return (
              <span key={i} className="text-muted">
                [Unavailable entry]
              </span>
            );
          return link ? (
            <a key={i} href={link(span.mention)}>
              {title}
            </a>
          ) : (
            <span key={i} className="text-primary underline">
              {title}
            </span>
          );
        }
        const part = span.italic ? <em>{span.text}</em> : span.text;
        return span.bold ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>;
      })}
    </p>
  );
}

function mentionPrefix(text: string, start: number) {
  return start && !/\s/.test(text.charAt(start - 1)) ? ' @' : '@';
}

function mentionMatches({ value, targets }: DocumentProps, start: number) {
  const plain = value
    .map((span) => ('text' in span ? span.text : '\n'.repeat(printSpan(span, targets).length)))
    .join('');
  const match = /(?<!\S)@([^@\n]*)$/.exec(plain.slice(0, start));
  const search = match?.[1]?.toLowerCase();
  const suggestions =
    search === undefined
      ? []
      : targets.filter((item) => item.name.toLowerCase().includes(search)).slice(0, 8);

  return { match, suggestions };
}

export function RichTextEditor({
  value,
  targets,
  onChange,
}: DocumentProps & { onChange: (doc: Span[]) => void }) {
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState({ start: 0, end: 0 });
  const text = value.map((span) => printSpan(span, targets)).join('');
  const { start, end } = cursor;
  const { match, suggestions } = mentionMatches({ value, targets }, start);

  // Restore selection after React writes the new value, before another control can receive input.
  const pending = useRef(false);
  useLayoutEffect(() => {
    if (!pending.current) return;
    pending.current = false;
    input.current?.focus();
    input.current?.setSelectionRange(start, end);
  });
  function select(from: number, to: number) {
    pending.current = true;
    setCursor({ start: from, end: to });
  }
  function mention(target: Target) {
    if (!match) return;
    onChange(
      replaceRange(value, targets, match.index, end, [{ mention: target.id }, { text: ' ' }]),
    );
    const after = match.index + target.name.length + 2;
    select(after, after);
  }
  function update(node: HTMLTextAreaElement) {
    setCursor({ start: node.selectionStart, end: node.selectionEnd });
  }
  return (
    <div className="grid min-w-0 gap-2">
      <div className="writing-surface grid min-w-0 rounded-control border border-control-border bg-surface">
        <div
          className="flex flex-wrap items-center gap-1 border-b border-border px-1"
          role="group"
          aria-label="Formatting"
        >
          {(['bold', 'italic'] as const).map((mark) => (
            <Button
              variant="swatch"
              key={mark}
              aria-label={mark === 'bold' ? 'Bold' : 'Italic'}
              title={mark === 'bold' ? 'Bold' : 'Italic'}
              disabled={reading || start === end}
              onClick={() => {
                onChange(formatRange(value, targets, start, end, mark));
                select(start, end);
              }}
            >
              {mark === 'bold' ? <strong>B</strong> : <em>I</em>}
            </Button>
          ))}

          <Button
            variant="swatch"
            aria-label="Mention an entry"
            title="Mention an entry"
            disabled={reading}
            onClick={() => {
              const prefix = mentionPrefix(text, start);
              onChange(replaceRange(value, targets, start, end, [{ text: prefix }]));
              select(start + prefix.length, start + prefix.length);
            }}
          >
            @
          </Button>
          <div className="ml-auto">
            <Button
              variant="quiet"

              onClick={() => {
                setReading(!reading);
                if (reading) select(start, end);
              }}
            >
              {reading ? 'Write' : 'Preview'}
            </Button>
          </div>
        </div>
        {reading ? (
          <div className="min-h-44 p-4">
            {text ? (
              <RichText value={value} targets={targets} />
            ) : (
              <p className="text-muted">No description yet.</p>
            )}
          </div>
        ) : (
          <TextArea
            ref={input}
            label="Description"
            rows={6}
            value={text}
            aria-describedby="format-help"
            onSelect={(event) => {
              update(event.currentTarget);
            }}
            onChange={(event) => {
              const node = event.currentTarget;
              update(node);
              onChange(editText(value, targets, text, node.value, node.selectionEnd));
            }}
          />
        )}
      </div>
      {!reading && match && start === end ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Mention suggestions">
          {suggestions.map((target) => (
            <Button
              variant="secondary"
              key={target.id}
              onClick={() => {
                mention(target);
              }}
            >
              {target.name}
            </Button>
          ))}
          {!suggestions.length && (
            <span role="status" className="text-sm text-muted">
              No matching entries
            </span>
          )}
        </div>
      ) : null}
      <p className="text-sm text-muted" id="format-help">
        Select text to format or type @ to link an entry.
      </p>
    </div>
  );
}
