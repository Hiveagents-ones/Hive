import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDeferredVisibility } from './useDeferredVisibility';

// The hook was simplified in #313 (需求页卡片拖动混乱优化): renderSet now
// mirrors intentSet directly with no deferred "leaving" state and no exit
// animation. ``isLeaving``/``markLeavingDone`` are retained as inert no-ops
// so existing consumers (DashboardGrid) keep compiling. These tests assert
// that current behaviour, not the old deferred-exit contract.
describe('useDeferredVisibility', () => {
  it('renderSet mirrors the intent ids', () => {
    const { result } = renderHook(() => useDeferredVisibility(['a', 'b']));
    expect(Array.from(result.current.renderSet)).toEqual(['a', 'b']);
    expect(result.current.isLeaving('a')).toBe(false);
  });

  it('drops an id from renderSet immediately when it leaves intent', () => {
    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    // No deferred exit: the id is removed from renderSet right away.
    expect(result.current.renderSet.has('b')).toBe(false);
    expect(result.current.isLeaving('b')).toBe(false);
    expect(result.current.isLeaving('a')).toBe(false);
  });

  it('exposes isLeaving and markLeavingDone as inert no-ops', () => {
    const { result } = renderHook(() => useDeferredVisibility(['a']));
    expect(result.current.isLeaving('a')).toBe(false);
    // markLeavingDone must not throw and must not mutate renderSet.
    expect(() => result.current.markLeavingDone('a')).not.toThrow();
    expect(result.current.renderSet.has('a')).toBe(true);
  });

  it('reflects intent regained on rerender', () => {
    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] }) => useDeferredVisibility(ids),
      { initialProps: { ids: ['a', 'b'] } },
    );
    rerender({ ids: ['a'] });
    rerender({ ids: ['a', 'b'] });
    expect(result.current.renderSet.has('b')).toBe(true);
  });
});
