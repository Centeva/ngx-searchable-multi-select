import { describe, expect, it } from 'vitest';
import { isNavigationKey, nextActiveIndex } from './option-navigation';

describe('isNavigationKey', () => {
  it.each(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'])('accepts %s', key => {
    expect(isNavigationKey(key)).toBe(true);
  });

  it('rejects other keys and inherited property names', () => {
    expect(isNavigationKey('Enter')).toBe(false);
    expect(isNavigationKey('toString')).toBe(false);
  });
});

describe('nextActiveIndex', () => {
  it('returns null when there are no options', () => {
    expect(nextActiveIndex(null, 'ArrowDown', 0, true)).toBeNull();
    expect(nextActiveIndex(2, 'ArrowUp', 0, false)).toBeNull();
  });

  it('starts at the first row on ArrowDown and PageDown', () => {
    expect(nextActiveIndex(null, 'ArrowDown', 10, false)).toBe(0);
    expect(nextActiveIndex(null, 'PageDown', 10, false)).toBe(0);
  });

  it('starts at the select-all row when it is shown', () => {
    expect(nextActiveIndex(null, 'ArrowDown', 10, true)).toBe(-1);
  });

  it('starts at the last row on ArrowUp and PageUp', () => {
    expect(nextActiveIndex(null, 'ArrowUp', 10, false)).toBe(9);
    expect(nextActiveIndex(null, 'PageUp', 10, true)).toBe(9);
  });

  it('moves one row with the arrow keys', () => {
    expect(nextActiveIndex(3, 'ArrowDown', 10, false)).toBe(4);
    expect(nextActiveIndex(3, 'ArrowUp', 10, false)).toBe(2);
  });

  it('moves five rows with the page keys', () => {
    expect(nextActiveIndex(1, 'PageDown', 10, false)).toBe(6);
    expect(nextActiveIndex(7, 'PageUp', 10, false)).toBe(2);
  });

  it('clamps a highlight left over from a longer list', () => {
    expect(nextActiveIndex(8, 'ArrowUp', 5, false)).toBe(4);
    expect(nextActiveIndex(-1, 'ArrowDown', 5, false)).toBe(0);
  });

  it('stops at the last row', () => {
    expect(nextActiveIndex(9, 'ArrowDown', 10, false)).toBe(9);
    expect(nextActiveIndex(7, 'PageDown', 10, false)).toBe(9);
  });

  it('stops at the first option without select-all', () => {
    expect(nextActiveIndex(0, 'ArrowUp', 10, false)).toBe(0);
    expect(nextActiveIndex(3, 'PageUp', 10, false)).toBe(0);
  });

  it('stops at the select-all row when it is shown', () => {
    expect(nextActiveIndex(0, 'ArrowUp', 10, true)).toBe(-1);
    expect(nextActiveIndex(-1, 'ArrowUp', 10, true)).toBe(-1);
    expect(nextActiveIndex(3, 'PageUp', 10, true)).toBe(-1);
  });
});
