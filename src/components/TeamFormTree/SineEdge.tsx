// 自定义连接线
import { getBezierPath, type EdgeProps } from "@xyflow/react";
import "./TeamFormTree.css";

const SineEdge = ({
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  style = {},
  markerEnd,
}: EdgeProps) => {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return (
    <path
      d={edgePath}
      fill="none"
      stroke="var(--color-bg-flow-conn)"
      strokeWidth={2}
      markerEnd={markerEnd}
      style={{ ...style, strokeLinejoin: "round", strokeLinecap: "round" }}
      className="path-edges"
    />
  );
};

export default SineEdge;
