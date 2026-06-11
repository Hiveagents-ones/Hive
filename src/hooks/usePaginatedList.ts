import { useCallback, useEffect, useRef, useState } from 'react';
import apiClient from '@/api/client';
import { keysToCamelCase } from '@/api/utils';

/**
 * DRF page-style paginated list with append-on-loadMore semantics.
 *
 * Backend uses ``rest_framework.pagination.PageNumberPagination`` with
 * ``PAGE_SIZE=20`` by default, so the response shape is
 * ``{count, next, previous, results}``. This hook walks ``?page=1, 2, …``
 * and accumulates ``results``, exposing ``loadMore()`` for the
 * IntersectionObserver in ``useInfiniteScroll`` to call.
 *
 * The ``params`` object is stringified into the cache key, so different
 * filters (e.g. ``{project, agent}``) get independent state. Changing
 * the key resets the list and re-fetches page 1.
 *
 * Pass ``enabled=false`` while project / round are still loading to
 * suppress the initial fetch.
 */
export interface UsePaginatedListOptions {
  endpoint: string;
  params?: Record<string, string | number | boolean | undefined>;
  pageSize?: number;
  enabled?: boolean;
}

export interface UsePaginatedListResult<T> {
  items: T[];
  hasMore: boolean;
  loading: boolean;
  error: string | null;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Insert a new item at the head — used to surface SSE-pushed entries on top of the paginated history without re-fetching. */
  prepend: (item: T) => void;
}

interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results?: T[];
}

function buildQuery(
  params: Record<string, string | number | boolean | undefined> | undefined,
  pageSize: number,
): string {
  const out = new URLSearchParams();
  out.set('page_size', String(pageSize));
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === '') continue;
      out.set(k, String(v));
    }
  }
  return out.toString();
}

export function usePaginatedList<T extends { id: number | string }>(
  options: UsePaginatedListOptions,
): UsePaginatedListResult<T> {
  const {
    endpoint,
    params,
    pageSize = 20,
    enabled = true,
  } = options;

  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Track the current "cache key" — when endpoint or params change, we
  // reset the accumulated items. JSON.stringify keeps the comparison
  // shallow but stable.
  const cacheKey = `${endpoint}|${JSON.stringify(params ?? {})}|${pageSize}`;
  const cacheKeyRef = useRef<string>(cacheKey);
  // Flag to ignore stale responses if the cache key flips mid-request.
  const fetchTokenRef = useRef<number>(0);

  const fetchPage = useCallback(
    async (pageNum: number, replace: boolean) => {
      if (!enabled) return;
      setLoading(true);
      setError(null);
      const myToken = ++fetchTokenRef.current;
      try {
        const query = buildQuery({ ...params, page: pageNum }, pageSize);
        const resp = await apiClient.get(`${endpoint}?${query}`);
        if (myToken !== fetchTokenRef.current) return; // stale

        const data = resp.data as PaginatedResponse<unknown> | unknown[];
        const rawResults: unknown[] = Array.isArray(data)
          ? data
          : (data?.results ?? []);
        const nextPage: string | null | undefined = Array.isArray(data)
          ? null
          : data?.next;

        const parsed = keysToCamelCase<T[]>(rawResults);

        setItems((prev) => (replace ? parsed : [...prev, ...parsed]));
        setHasMore(Boolean(nextPage));
        setPage(pageNum);
      } catch (e) {
        if (myToken !== fetchTokenRef.current) return;
        setError((e as Error).message);
        setHasMore(false);
      } finally {
        if (myToken === fetchTokenRef.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [endpoint, JSON.stringify(params), pageSize, enabled],
  );

  // Reset + fetch page 1 on cache-key change.
  useEffect(() => {
    if (cacheKeyRef.current !== cacheKey) {
      cacheKeyRef.current = cacheKey;
      setItems([]);
      setPage(1);
      setHasMore(false);
    }
    if (enabled) {
      void fetchPage(1, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, enabled]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    await fetchPage(page + 1, false);
  }, [loading, hasMore, page, fetchPage]);

  const refresh = useCallback(async () => {
    await fetchPage(1, true);
  }, [fetchPage]);

  const prepend = useCallback((item: T) => {
    setItems((prev) => {
      if (prev.some((it) => it.id === item.id)) return prev;
      return [item, ...prev];
    });
  }, []);

  return { items, hasMore, loading, error, loadMore, refresh, prepend };
}
