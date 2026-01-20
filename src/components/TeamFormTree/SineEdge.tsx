// 自定义连接线
import  { useEffect, useRef } from 'react';
import { getSmoothStepPath, useReactFlow, type EdgeProps } from '@xyflow/react';

const SineEdge = ({
  id,
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  style = {},
}: EdgeProps) => {
  // v12+ 正确获取 SVG 元素方法
  const { getNode } = useReactFlow();
  const markerId = `arrow-marker-${id}`; // 修复：反引号包裹模板字符串
  const markerRef = useRef<SVGMarkerElement>(null);

  const [path] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 8,
  });

  useEffect(() => {
    // 直接调用方法获取 SVG 元素，无 .current
    const svgElement = getNode('');
    if (!svgElement || markerRef.current) return;

    const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    marker.id = markerId;
    marker.setAttribute('viewBox', '0 0 10 10');
    marker.setAttribute('refX', '9');
    marker.setAttribute('refY', '5');
    marker.setAttribute('markerWidth', '6');
    marker.setAttribute('markerHeight', '6');
    marker.setAttribute('orient', 'auto');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
    path.setAttribute('fill', '#4dd0e1');
    marker.appendChild(path);
    // svgElement.appendChild(marker);

    markerRef.current = marker;

    return () => {
      // if (markerRef.current) svgElement.removeChild(markerRef.current);
    };
  }, [id, getNode]);

  return (
    <path
      id={id}
      d={path}
      fill="none"
      stroke="#27BDAE"
      strokeWidth={2}
      strokeLinejoin="round"
      markerEnd={`url(#${markerId})`}
      style={style}
      className='path-edges'
    />
  );
};

export default SineEdge;
