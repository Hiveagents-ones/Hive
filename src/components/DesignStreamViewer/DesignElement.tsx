/**
 * DesignElement - SVG element renderer for design preview
 *
 * Renders individual design elements with framer-motion animations.
 */

import { motion } from 'framer-motion';
import type { DesignElement } from '@/api/design';

export interface DesignElementRendererProps {
  element: DesignElement;
  index: number;
  isStreaming?: boolean;
  /** All elements map, needed for group children rendering */
  allElements?: Record<string, DesignElement>;
}

/**
 * Animation variants for elements - opacity only for better performance
 */
const elementVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

/** Max animation delay to prevent long waits on pages with many elements */
const MAX_ANIMATION_DELAY = 0.5;

/**
 * Render a single design element as SVG
 */
export function DesignElementRenderer({
  element,
  index,
  isStreaming = false,
  allElements,
}: DesignElementRendererProps) {
  const delay = isStreaming ? Math.min(index * 0.05, MAX_ANIMATION_DELAY) : 0;

  switch (element.type) {
    case 'rect':
      return (
        <motion.rect
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          x={element.x}
          y={element.y}
          width={element.w || 100}
          height={element.h || 50}
          fill={element.fill || '#FFFFFF'}
          stroke={element.stroke || 'transparent'}
          strokeWidth={element.strokeWidth || 0}
          rx={element.cornerRadius || 0}
          opacity={element.opacity ?? 1}
          className="design-element design-element--rect"
        />
      );

    case 'text':
      return (
        <motion.text
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          x={element.x}
          y={element.y}
          fill={element.fill || '#000000'}
          fontSize={element.fontSize || 14}
          fontFamily={element.fontFamily || 'sans-serif'}
          fontWeight={element.fontWeight || 'normal'}
          textAnchor={
            element.textAlign === 'center'
              ? 'middle'
              : element.textAlign === 'right'
              ? 'end'
              : 'start'
          }
          dominantBaseline="hanging"
          className="design-element design-element--text"
        >
          {element.text || ''}
        </motion.text>
      );

    case 'button':
      return (
        <motion.g
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          className="design-element design-element--button"
        >
          <rect
            x={element.x}
            y={element.y}
            width={element.w || 100}
            height={element.h || 36}
            fill={element.fill || '#007AFF'}
            rx={element.cornerRadius || 4}
          />
          <text
            x={(element.x || 0) + (element.w || 100) / 2}
            y={(element.y || 0) + (element.h || 36) / 2}
            fill={element.textColor || '#FFFFFF'}
            fontSize={element.fontSize || 14}
            fontFamily="sans-serif"
            textAnchor="middle"
            dominantBaseline="middle"
          >
            {element.text || 'Button'}
          </text>
        </motion.g>
      );

    case 'input':
      return (
        <motion.g
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          className="design-element design-element--input"
        >
          <rect
            x={element.x}
            y={element.y}
            width={element.w || 200}
            height={element.h || 40}
            fill="#FFFFFF"
            stroke={element.borderColor || '#CCCCCC'}
            strokeWidth={element.borderWidth || 1}
            rx={element.cornerRadius || 4}
          />
          <text
            x={(element.x || 0) + 12}
            y={(element.y || 0) + (element.h || 40) / 2}
            fill="#999999"
            fontSize={element.fontSize || 14}
            fontFamily="sans-serif"
            dominantBaseline="middle"
          >
            {element.placeholder || ''}
          </text>
        </motion.g>
      );

    case 'image':
      return (
        <motion.g
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          className="design-element design-element--image"
        >
          <rect
            x={element.x}
            y={element.y}
            width={element.w || 200}
            height={element.h || 150}
            fill="#F5F5F5"
            stroke={element.borderColor || '#E0E0E0'}
            strokeWidth={1}
          />
          {/* Image icon placeholder */}
          <svg
            x={(element.x || 0) + (element.w || 200) / 2 - 20}
            y={(element.y || 0) + (element.h || 150) / 2 - 20}
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="#CCCCCC"
          >
            <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
          </svg>
        </motion.g>
      );

    case 'circle':
      return (
        <motion.circle
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          cx={element.cx || element.x || 0}
          cy={element.cy || element.y || 0}
          r={element.r || 50}
          fill={element.fill || '#FFFFFF'}
          stroke={element.stroke || 'transparent'}
          strokeWidth={element.strokeWidth || 0}
          className="design-element design-element--circle"
        />
      );

    case 'line':
      return (
        <motion.line
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          x1={element.x1 || element.x || 0}
          y1={element.y1 || element.y || 0}
          x2={element.x2 || (element.x || 0) + 100}
          y2={element.y2 || element.y || 0}
          stroke={element.stroke || '#000000'}
          strokeWidth={element.strokeWidth || 1}
          className="design-element design-element--line"
        />
      );

    case 'icon':
      return (
        <motion.g
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          className="design-element design-element--icon"
        >
          <circle
            cx={(element.x || 0) + (element.size || 24) / 2}
            cy={(element.y || 0) + (element.size || 24) / 2}
            r={(element.size || 24) / 2}
            fill={element.fill || '#666666'}
          />
          <text
            x={(element.x || 0) + (element.size || 24) / 2}
            y={(element.y || 0) + (element.size || 24) / 2}
            fill="#FFFFFF"
            fontSize={(element.size || 24) * 0.5}
            textAnchor="middle"
            dominantBaseline="middle"
          >
            {(element.name || 'icon').charAt(0).toUpperCase()}
          </text>
        </motion.g>
      );

    case 'group':
      return (
        <motion.g
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.2, delay }}
          className="design-element design-element--group"
        >
          {/* Group background (optional, rendered if dimensions exist) */}
          {element.w && element.h && (
            <rect
              x={element.x}
              y={element.y}
              width={element.w}
              height={element.h}
              fill={element.fill || 'transparent'}
              stroke={element.stroke || 'transparent'}
              strokeWidth={element.strokeWidth || 0}
              rx={element.cornerRadius || 0}
              opacity={element.opacity ?? 1}
            />
          )}
          {/* Render children */}
          {allElements && element.children?.map((childId, childIndex) => {
            const child = allElements[childId];
            if (!child) return null;
            return (
              <DesignElementRenderer
                key={childId}
                element={child}
                index={index + childIndex}
                isStreaming={isStreaming}
                allElements={allElements}
              />
            );
          })}
        </motion.g>
      );

    default:
      // Unknown type - render as rect placeholder
      return (
        <motion.rect
          key={element.id}
          variants={elementVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, delay }}
          x={element.x}
          y={element.y}
          width={element.w || 100}
          height={element.h || 50}
          fill="#F0F0F0"
          stroke="#CCCCCC"
          strokeWidth={1}
          strokeDasharray="4 2"
          className="design-element design-element--unknown"
        />
      );
  }
}

export default DesignElementRenderer;
