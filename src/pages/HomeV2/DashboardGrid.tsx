import { useCallback, useMemo, useState } from 'react';
import {
  DndContext, DragOverlay, closestCenter,
  type DragEndEvent, type DragStartEvent,
  PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { AnimatePresence } from 'framer-motion';
import { useChatStreamStore } from './store/chatStreamStore';
import { useLayoutStore } from './store/layoutStore';
import { MODULES } from './modules/manifest';
import { Column } from './Column';
import { ModuleCard } from './ModuleCard';
import { useDeferredVisibility } from './hooks/useDeferredVisibility';
import type { ModuleDescriptor, ModuleId } from './modules/types';

function findModule(id: string): ModuleDescriptor | undefined {
  return MODULES.find(m => m.id === id);
}

export function DashboardGrid() {
  const state = useChatStreamStore();
  const layout = useLayoutStore();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const [activeId, setActiveId] = useState<string | null>(null);

  // 1. intent set: 当前 visibleWhen 通过的模块 id
  const intentIds = useMemo(
    () => MODULES.filter(m => m.visibleWhen(state)).map(m => m.id),
    [state],
  );

  // 2. renderSet: 含 leaving 中的模块（用于退出动画）
  const { renderSet, isLeaving, markLeavingDone } = useDeferredVisibility(intentIds);

  // 3. 派生 left / right 可见模块（按 layout.columns 顺序）
  const leftRender = useMemo(
    () => layout.columns.left
      .filter(id => renderSet.has(id as ModuleId))
      .map(findModule)
      .filter((m): m is ModuleDescriptor => !!m),
    [layout.columns.left, renderSet],
  );
  const rightRender = useMemo(
    () => layout.columns.right
      .filter(id => renderSet.has(id as ModuleId))
      .map(findModule)
      .filter((m): m is ModuleDescriptor => !!m),
    [layout.columns.right, renderSet],
  );

  const isLeavingMap = useMemo<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    [...leftRender, ...rightRender].forEach(m => {
      map[m.id] = isLeaving(m.id);
    });
    return map;
  }, [leftRender, rightRender, isLeaving]);

  const handleDragStart = useCallback((e: DragStartEvent) => {
    setActiveId(String(e.active.id));
  }, []);

  const handleDragEnd = useCallback((e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const a = String(active.id);
    const o = String(over.id);
    const fromCol: 'left' | 'right' = layout.columns.left.includes(a) ? 'left' : 'right';
    const toCol: 'left' | 'right'   = layout.columns.left.includes(o) ? 'left' : 'right';
    if (fromCol === toCol) {
      const arr = layout.columns[fromCol];
      layout.setColumnOrder(fromCol, arrayMove(arr, arr.indexOf(a), arr.indexOf(o)));
    } else {
      const toIdx = layout.columns[toCol].indexOf(o);
      layout.moveBetweenColumns(a, toCol, toIdx);
    }
  }, [layout]);

  const totalRender = leftRender.length + rightRender.length;
  const activeModule = activeId ? findModule(activeId) : null;

  // 拓扑 A: total === 1 → 无装饰，模块自己渲染（dialog 空状态主页）
  if (totalRender === 1) {
    const only = leftRender[0] ?? rightRender[0];
    return (
      <AnimatePresence mode="popLayout">
        <ModuleCard
          key={only.id}
          module={only}
          chromeMode="minimal"
          isLeaving={isLeavingMap[only.id]}
          onLeavingDone={() => markLeavingDone(only.id as ModuleId)}
        />
      </AnimatePresence>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}>
      <AnimatePresence mode="popLayout">
        {/* 拓扑 B: 仅左列 */}
        {rightRender.length === 0 && leftRender.length > 0 && (
          <Column
            id="left"
            modules={leftRender}
            isLeavingMap={isLeavingMap}
            onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
          />
        )}
        {/* 拓扑 B: 仅右列 */}
        {leftRender.length === 0 && rightRender.length > 0 && (
          <Column
            id="right"
            modules={rightRender}
            isLeavingMap={isLeavingMap}
            onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
          />
        )}
        {/* 拓扑 C: 两列都有 */}
        {leftRender.length > 0 && rightRender.length > 0 && (
          <PanelGroup
            direction="horizontal"
            autoSaveId="homev2-cols"
            onLayout={([l, r]) => layout.setColumnSizes(l, r)}>
            <Panel defaultSize={layout.columnSizes.left} minSize={25}>
              <Column
                id="left"
                modules={leftRender}
                isLeavingMap={isLeavingMap}
                onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
              />
            </Panel>
            <PanelResizeHandle className="column-resize-handle" />
            <Panel defaultSize={layout.columnSizes.right} minSize={25}>
              <Column
                id="right"
                modules={rightRender}
                isLeavingMap={isLeavingMap}
                onLeavingDone={(id) => markLeavingDone(id as ModuleId)}
              />
            </Panel>
          </PanelGroup>
        )}
      </AnimatePresence>

      <DragOverlay>
        {activeModule ? <ModuleCard module={activeModule} dragOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
