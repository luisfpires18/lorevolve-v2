'use client';

import { useRef, useState } from 'react';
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

export function RichTextEditor({
  value,
  targets,
  onChange,
}: DocumentProps & { onChange: (doc: Span[]) => void }) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState({ start: 0, end: 0 });
  const text = value.map((span) => printSpan(span, targets)).join('');
  const { start, end } = cursor;
  const plain = value
    .map((span) => ('text' in span ? span.text : '\n'.repeat(printSpan(span, targets).length)))
    .join('');
  const match = /(?<!\S)@([^@\n]*)$/.exec(plain.slice(0, start));
  const search = match?.[1]?.toLowerCase();
  const suggestions =
    search === undefined
      ? []
      : targets.filter((item) => item.name.toLowerCase().includes(search)).slice(0, 8);

  function select(from: number, to: number) {
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(from, to);
      setCursor({ start: from, end: to });
    });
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
    <div className="grid gap-2">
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
      {match && start === end ? (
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
      <div className="flex flex-wrap items-center gap-2">
        {(['bold', 'italic'] as const).map((mark) => (
          <Button
            variant="secondary"
            key={mark}
            disabled={start === end}
            onClick={() => {
              onChange(formatRange(value, targets, start, end, mark));
              select(start, end);
            }}
          >
            {mark === 'bold' ? <strong>Bold</strong> : <em>Italic</em>}
          </Button>
        ))}
        <p className="text-sm text-muted" id="format-help">
          Select text to format it. Type @ to link an entry.
        </p>
      </div>
      {value.length > 0 && (
        <div className="grid gap-2 rounded-control bg-surface p-4">
          <div className="text-sm font-medium text-muted">Preview</div>
          <RichText value={value} targets={targets} />
        </div>
      )}
    </div>
  );
}
