import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ModuleDescriptor } from './modules/types';
import { ModuleCard } from './ModuleCard';

interface Props {
  module: ModuleDescriptor;
  isLeaving?: boolean;
  onLeavingDone?: () => void;
}

export function SortableModuleCard({ module, isLeaving, onLeavingDone }: Props) {
  const {
    attributes, listeners,
    setNodeRef, setActivatorNodeRef,
    transform, transition, isDragging,
  } = useSortable({ id: module.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <ModuleCard
      module={module}
      chromeMode="full"
      cardRef={setNodeRef}
      cardStyle={style}
      handleRef={setActivatorNodeRef}
      handleProps={{ ...attributes, ...listeners }}
      isLeaving={isLeaving}
      onLeavingDone={onLeavingDone}
    />
  );
}
