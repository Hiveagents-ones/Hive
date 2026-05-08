import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDeferredVisibility } from './useDeferredVisibility';

describe('useDeferredVisibility', () => {
  it('renderSet contains all intent ids initially', () => {
    const { result } = renderHook(() => useDeferredVisibility(['a', 'b']));
    expect(Array.from(result.current.renderSet)).toEqual(['a', 'b']);
    expect(result.current.isLeaving('a')).toBe(false);
  });

  it('marks id as leaving when removed from intent', () => {
    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    expect(result.current.renderSet.has('b')).toBe(true);
    expect(result.current.isLeaving('b')).toBe(true);
    expect(result.current.isLeaving('a')).toBe(false);
  });

  it('markLeavingDone removes id from renderSet', () => {
    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    act(() => result.current.markLeavingDone('b'));
    expect(result.current.renderSet.has('b')).toBe(false);
  });

  it('markLeavingDone is no-op if intent regained', () => {
    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    rerender({ ids: ['a', 'b'] });    // intent 又回来了
    act(() => result.current.markLeavingDone('b'));
    expect(result.current.renderSet.has('b')).toBe(true);
  });
});
