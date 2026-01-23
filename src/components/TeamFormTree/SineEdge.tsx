// 自定义连接线
import { useEffect, useRef } from "react";
import { getSmoothStepPath, useReactFlow, type EdgeProps } from "@xyflow/react";
import "./TeamFormTree.css";

const SineEdge = ({
  id,
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  style = {},
  markerEnd,
}: EdgeProps) => {
  // v12+ 正确获取 SVG 元素方法
  const { getNode } = useReactFlow();
console.log("id",id);

  const markerId = `arrow-marker-${id}`; // 修复：反引号包裹模板字符串
  const markerRef = useRef<SVGMarkerElement>(null);

  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 25,
  });

console.log("edgePath:", edgePath );
console.log("edgePath:", edgePath.includes('C') );
useEffect(() => {
    // 直接调用方法获取 SVG 元素，无 .current
    const svgElement = getNode("");
    if (!svgElement || markerRef.current) return;

    const marker = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "marker",
    );
    marker.id = markerId;
    marker.setAttribute("viewBox", "0 0 10 10");
    marker.setAttribute("refX", "9");
    marker.setAttribute("refY", "5");
    marker.setAttribute("markerWidth", "6");
    marker.setAttribute("markerHeight", "6");
    marker.setAttribute("orient", "auto");

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M 0 0 L 10 5 L 0 10 z");
    path.setAttribute("fill", "#4dd0e1");
    marker.appendChild(path);
    // svgElement.appendChild(marker);
    markerRef.current = marker;

    return () => {
      // if (markerRef.current) svgElement.removeChild(markerRef.current);
    };
  }, [id, getNode]);


  return (
    <path
      // id={id}
      d={edgePath}
      fill="none"
      stroke="var(--color-bg-flow-conn)"
      strokeWidth={2}
      markerEnd={markerEnd}
      // markerEnd={`url(#${markerId})`}
      style={{ ...style, strokeLinejoin: "round", strokeLinecap: "round" }}
      className="path-edges"
    />
  );
};

export default SineEdge;
