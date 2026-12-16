export type Span = { text: string; bold?: boolean; italic?: boolean } | { mention: string };
export type Target = { id: string; name: string };

export function printSpan(span: Span, targets: Target[]) {
  return 'text' in span
    ? span.text
    : '@' + (targets.find((item) => item.id === span.mention)?.name ?? 'Unavailable');
}

// A partial edit of a mention converts the remaining characters to plain text.
function slice(doc: Span[], targets: Target[], from: number, to = Infinity) {
  let offset = 0;
  const result: Span[] = [];
  for (const span of doc) {
    const text = printSpan(span, targets);
    const left = Math.max(from - offset, 0);
    const right = Math.min(to - offset, text.length);
    if (right > left) {
      const part = text.slice(left, right);
      if (part === text) result.push(span);
      else if ('text' in span) result.push({ ...span, text: part });
      else result.push({ text: part });
    }
    offset += text.length;
  }
  return result;
}

function join(doc: Span[]) {
  const parts: Span[] = [];
  for (const span of doc) {
    const last = parts.at(-1);
    if (
      last &&
      'text' in span &&
      'text' in last &&
      !!last.bold === !!span.bold &&
      !!last.italic === !!span.italic
    )
      parts[parts.length - 1] = { ...last, text: last.text + span.text };
    else parts.push(span);
  }
  return parts;
}

export function replaceRange(
  doc: Span[],
  targets: Target[],
  from: number,
  to: number,
  insert: Span[],
) {
  return join([...slice(doc, targets, 0, from), ...insert, ...slice(doc, targets, to)]);
}

export function formatRange(
  doc: Span[],
  targets: Target[],
  from: number,
  to: number,
  mark: 'bold' | 'italic',
) {
  const selected = slice(doc, targets, from, to);
  const enable = selected.some((part) => 'text' in part && !part[mark]);
  return replaceRange(
    doc,
    targets,
    from,
    to,
    selected.map((part) => ('text' in part ? { ...part, [mark]: enable } : part)),
  );
}

export function editText(
  doc: Span[],
  targets: Target[],
  current: string,
  next: string,
  end: number,
) {
  // Anchor the shared suffix at the new caret, including repeated identical mentions.
  let right = current.length;
  let tail = next.length;
  while (right > 0 && tail > end && current[right - 1] === next[tail - 1]) {
    right--;
    tail--;
  }
  let start = 0;
  while (start < Math.min(right, tail) && current[start] === next[start]) start++;
  const text = next.slice(start, tail);
  return replaceRange(doc, targets, start, right, text ? [{ text }] : []);
}
