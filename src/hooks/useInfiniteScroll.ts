import { useEffect, useRef } from 'react';

/**
 * Lightweight IntersectionObserver hook that fires `onLoadMore` when a
 * sentinel element scrolls into view. Used by RoundTable cards to grow
 * lists incrementally instead of slicing to a static 3/5/20.
 *
 * Attach the returned `sentinelRef` to a 1px-tall div placed at the end
 * of the scrollable list:
 *
 * ```tsx
 * const sentinelRef = useInfiniteScroll(hasMore, loadMore);
 * <div>
 *   {items.map(...)}
 *   <div ref={sentinelRef} />
 * </div>
 * ```
 *
 * Disables itself when `hasMore` is false; reconnects when it flips
 * back to true (e.g. after a refresh).
 */
export function useInfiniteScroll(
  hasMore: boolean,
  onLoadMore: () => void,
  options?: {
    /** CSS margin around the root used by IntersectionObserver. Default '100px' triggers slightly before reaching the very bottom. */
    rootMargin?: string;
    /** Scroll container; defaults to the viewport. Pass `.current` of a ref to the scroller element. */
    root?: Element | null;
  },
) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  // Hold the latest callback in a ref so the observer doesn't re-attach
  // on every render (which would lose the in-flight observe state).
  const onLoadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            onLoadMoreRef.current();
          }
        }
      },
      {
        root: options?.root ?? null,
        rootMargin: options?.rootMargin ?? '100px',
        threshold: 0,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, options?.root, options?.rootMargin]);

  return sentinelRef;
}
