import { motion } from 'framer-motion';
import { type CSSProperties, type Ref } from 'react';
import type { ModuleDescriptor } from './modules/types';
import { DragHandleIcon } from './DragHandle';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';

export type ChromeMode = 'full' | 'minimal';

interface ModuleCardProps {
  module: ModuleDescriptor;
  chromeMode?: ChromeMode;
  cardRef?: Ref<HTMLDivElement>;
  cardStyle?: CSSProperties;
  handleRef?: (node: HTMLElement | null) => void;
  handleProps?: Record<string, unknown>;
  dragOverlay?: boolean;
  isLeaving?: boolean;
  onLeavingDone?: () => void;
}

const TRANSITION = { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

export function ModuleCard({
  module, chromeMode = 'full', cardRef, cardStyle,
  handleRef, handleProps, dragOverlay = false,
  isLeaving = false, onLeavingDone,
}: ModuleCardProps) {
  const { Component, title } = module;

  return (
    <motion.div
      ref={cardRef}
      style={cardStyle}
      className={`module-card module-card--${chromeMode}${dragOverlay ? ' module-card--overlay' : ''}`}
      layout={!dragOverlay}
      layoutId={dragOverlay ? undefined : `module-${module.id}`}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={TRANSITION}
      onAnimationComplete={(def) => {
        if (isLeaving && def && typeof def === 'object' && 'opacity' in def && def.opacity === 0) {
          onLeavingDone?.();
        }
      }}>
      {chromeMode === 'full' && (
        <div className="module-card-header">
          <button
            ref={handleRef}
            className="module-drag-handle"
            aria-label={`拖动 ${title}`}
            type="button"
            {...handleProps}>
            <DragHandleIcon />
          </button>
          <h3 className="module-card-title">{title}</h3>
        </div>
      )}
      <div className="module-card-body">
        <ModuleErrorBoundary moduleTitle={title}>
          <Component />
        </ModuleErrorBoundary>
      </div>
    </motion.div>
  );
}
