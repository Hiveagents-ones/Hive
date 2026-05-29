import { useMemo, useCallback } from 'react';

export function useDeferredVisibility<T extends string>(intentIds: T[]) {
  const intentSet = useMemo(() => new Set(intentIds), [intentIds]);

  // renderSet 与 intentSet 直接同步，不再保留 leaving 状态
  // 模块退出时立即从 DOM 移除，不播放 exit 动画
  const renderSet = intentSet;

  const isLeaving = useCallback((_id: T) => false, []);
  const markLeavingDone = useCallback((_id: T) => {}, []);

  return { renderSet, intentSet, isLeaving, markLeavingDone };
}
