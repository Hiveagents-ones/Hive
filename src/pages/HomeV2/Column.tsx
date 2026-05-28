import { Fragment, useMemo } from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { useLayoutStore } from './store/layoutStore';
import { SortableModuleCard } from './SortableModuleCard';
import type { ModuleDescriptor } from './modules/types';

interface ColumnProps {
  id: 'left' | 'right';
  modules: ModuleDescriptor[];
  isLeavingMap?: Record<string, boolean>;
  onLeavingDone?: (id: string) => void;
}

export function Column({ id, modules, isLeavingMap = {}, onLeavingDone }: ColumnProps) {
  const heights = useLayoutStore(s => s.heights);
  const setHeight = useLayoutStore(s => s.setHeight);
  const moduleIds = useMemo(() => modules.map(m => m.id), [modules]);

  if (modules.length === 0) return null;

  if (modules.length === 1) {
    const m = modules[0];
    return (
      <SortableContext items={moduleIds} strategy={verticalListSortingStrategy}>
        <SortableModuleCard
          module={m}
          isLeaving={isLeavingMap[m.id]}
          onLeavingDone={() => onLeavingDone?.(m.id)}
        />
      </SortableContext>
    );
  }

  return (
    <SortableContext items={moduleIds} strategy={verticalListSortingStrategy}>
      <PanelGroup
        direction="vertical"
        autoSaveId={`homev2-col-${id}`}
        onLayout={(sizes) => {
          sizes.forEach((size, i) => setHeight(modules[i].id, size));
        }}>
        {modules.map((m, i) => (
          <Fragment key={m.id}>
            {i > 0 && <PanelResizeHandle className="row-resize-handle" />}
            <Panel
              defaultSize={heights[m.id] ?? m.defaultHeightWeight}
              minSize={10}
              className="flex flex-col">
              <SortableModuleCard
                module={m}
                isLeaving={isLeavingMap[m.id]}
                onLeavingDone={() => onLeavingDone?.(m.id)}
              />
            </Panel>
          </Fragment>
        ))}
      </PanelGroup>
    </SortableContext>
  );
}
