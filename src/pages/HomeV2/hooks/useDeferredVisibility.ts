import { useState, useEffect, useCallback, useMemo, useRef } from 'react';

export function useDeferredVisibility<T extends string>(intentIds: T[]) {
  const intentSet = useMemo(() => new Set(intentIds), [intentIds]);
  const intentSetRef = useRef(intentSet);
  // eslint-disable-next-line react-hooks/refs
  intentSetRef.current = intentSet;

  const [renderSet, setRenderSet] = useState<Set<T>>(() => new Set(intentIds));

  // intent 增加 → 立即并入 renderSet
  useEffect(() => {
    setRenderSet(prev => {
      let changed = false;
      const next = new Set(prev);
      intentSet.forEach(id => {
        if (!next.has(id)) { next.add(id); changed = true; }
      });
      return changed ? next : prev;
    });
  }, [intentSet]);

  const markLeavingDone = useCallback((id: T) => {
    if (intentSetRef.current.has(id)) return;
    setRenderSet(prev => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const isLeaving = useCallback(
    (id: T) => renderSet.has(id) && !intentSet.has(id),
    [renderSet, intentSet],
  );

  return { renderSet, intentSet, isLeaving, markLeavingDone };
}
