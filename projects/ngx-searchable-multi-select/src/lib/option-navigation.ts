export type NavigationKey = 'ArrowDown' | 'ArrowUp' | 'PageDown' | 'PageUp';

const PAGE_SIZE = 5;

const STEPS: Record<NavigationKey, number> = {
  ArrowDown: 1,
  ArrowUp: -1,
  PageDown: PAGE_SIZE,
  PageUp: -PAGE_SIZE,
};

export function isNavigationKey(key: string): key is NavigationKey {
  return Object.hasOwn(STEPS, key);
}

export function nextActiveIndex(
  current: number | null,
  key: NavigationKey,
  count: number,
  hasSelectAll: boolean,
): number | null {
  if (count === 0) return null;
  const first = hasSelectAll ? -1 : 0;
  const last = count - 1;
  if (current === null) return STEPS[key] > 0 ? first : last;
  return Math.min(last, Math.max(first, current + STEPS[key]));
}
