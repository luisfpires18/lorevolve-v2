import { placeIcon } from '../destinations';
import { Icon } from '../../../../ui/icon';

const paths = new Map([
  ['profession', 'M5 19v-7l9-9a5 5 0 0 1 7 7l-9 9H5Zm-3 3L16 8m-8 9h6'],
  ['rune', 'M12 2 21 12 12 22 3 12Z M12 7v10'],
  ['landmark', placeIcon],
  ['location', placeIcon],
  ['relic', 'M3 9 7 4h10l4 5-9 12L3 9h18M10 4 8 9l4 12 4-12-2-5'],
  ['creature', 'M4 18h8a8 8 0 0 0 8-8V7a4 4 0 0 0-7-2L2 20M20 7l2 1-2 1M9 18v3m5-3v3M17 7h.1'],
  ['voyage', 'M3 13l9-4 9 4-3 6M6 19l-3-6m3-1V5h12v7M12 2v3M2 21q2-2 5 0t5 0 5 0 5 0'],
]);

export function TypeIcon({ name }: { name: string }) {
  const key = name.trim().toLowerCase();
  if (['weapon', 'sword', 'greatsword'].includes(key))
    return <Icon path="M11 19 5 13m0 8-2-2m1 1 4-4m-1-2L18 3h3v3L10 17" />;
  return <Icon path={paths.get(key) ?? 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1ZM12 6v14'} />;
}
