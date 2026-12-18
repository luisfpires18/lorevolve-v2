import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/ui/button';
import { Select } from '@/ui/select';
import { usePreference } from '@/ui/use-preference';

const choices = ['auto', '24', '48', '96'];

function capacity(grid: HTMLElement, pager: HTMLElement) {
  const page = grid.parentElement;
  const first = grid.firstElementChild;
  if (!page || !first) return 24;
  const style = getComputedStyle(grid);
  const columns = Math.min(100, style.gridTemplateColumns.split(' ').length);
  const gap = parseFloat(style.rowGap) || 0;
  const bottom = parseFloat(
    getComputedStyle(grid.closest('#universe-content') ?? page).paddingBottom,
  );
  const top = grid.getBoundingClientRect().top + window.scrollY;
  const space =
    window.innerHeight -
    top -
    pager.offsetHeight -
    parseFloat(getComputedStyle(page).rowGap) -
    bottom;
  const rows = Math.floor((space + gap) / (first.getBoundingClientRect().height + gap));
  // Keep short screens browsable by scrolling, and never split the last row at the query cap.
  const minimum = grid.clientWidth < 640 ? Math.ceil(6 / columns) : 1;
  return columns * Math.min(Math.floor(100 / columns), Math.max(minimum, rows));
}

export function usePagination(domain: string) {
  const [stored, store] = usePreference(domain + ':page-size');
  const mode = choices.includes(stored) ? stored : 'auto';
  const [auto, setAuto] = useState(24);
  const results = useRef<HTMLUListElement>(null);
  const controls = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const grid = results.current;
    const pager = controls.current;
    if (mode !== 'auto' || !grid || !pager) return;
    function measure() {
      if (grid && pager) setAuto(capacity(grid, pager));
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const child of grid.parentElement?.children ?? []) observer.observe(child);
    if (grid.firstElementChild) observer.observe(grid.firstElementChild);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  });
  const choice = (
    <Select
      label="Items per page"
      value={mode}
      onChange={(event) => {
        store(event.target.value);
      }}
    >
      {choices.map((size) => (
        <option key={size} value={size}>
          {size === 'auto' ? 'Auto (' + String(auto) + ')' : size + ' per page'}
        </option>
      ))}
    </Select>
  );
  return { results, controls, choice, size: mode === 'auto' ? auto : Number(mode) };
}

export function Pagination({
  controls,
  size,
  offset,
  total,
  move,
}: Pick<ReturnType<typeof usePagination>, 'controls' | 'size'> & {
  offset: number;
  total: number;
  move: (index: number) => void;
}) {
  return (
    <nav
      ref={controls}
      aria-label="Results pages"
      className={
        total > size
          ? 'flex flex-wrap items-center justify-center gap-2 sm:gap-4'
          : 'invisible absolute flex pointer-events-none'
      }
    >
      <Button
        variant="secondary"
        disabled={!offset}
        onClick={() => {
          move(offset - size);
        }}
      >
        Previous
      </Button>
      <span role="status" className="text-sm tabular-nums sm:text-base">
        Page {offset / size + 1} of {Math.ceil(total / size)}
      </span>
      <Button
        variant="secondary"
        disabled={offset + size >= total}
        onClick={() => {
          move(offset + size);
        }}
      >
        Next
      </Button>
    </nav>
  );
}
