import React from 'react';
import styled, { keyframes } from 'styled-components';

const pulse = keyframes`
  0% {
    opacity: 1;
  }
  50% {
    opacity: 0.2;
  }
  100% {
    opacity: 1;
  }
`;

// 关键修改：容器不再接收宽高，而是完全由父元素决定
const LoaderContainer = styled.div`
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
`;

// 线条尺寸基于容器宽高动态计算
const LoaderLine = styled.div<{ index: number; size: number }>`
  position: absolute;
  // width: ${props => props.size * 0.15}px;
  // height: ${props => props.size * 0.03}px;
    width: 10px;
  height: 2px;
  background: #fff;
  border-radius: 2px;
  opacity: 0.2;
  transform-origin: right center;
  transform: rotate(${props => props.index * 30}deg) translateX(-${props => props.size * 0.34}px);
  animation: ${pulse} 1.2s ease-in-out infinite;
  animation-delay: ${props => props.index * 0.1}s;

  &:nth-child(1), &:nth-child(2), &:nth-child(3) {
    background: #504e4e;
  }
  &:nth-child(4), &:nth-child(5), &:nth-child(6) {
    background: #A3EFEE;
  }
  &:nth-child(7), &:nth-child(8), &:nth-child(9) {
    background: #0e7063;
  }
  &:nth-child(10), &:nth-child(11), &:nth-child(12) {
    background: #004849;
  }
`;

// 组件不再需要传入宽高，完全自适应父容器
type SunLoadingProps = Record<string, never>;

export const SunLoading: React.FC<SunLoadingProps> = () => {
  // 使用 useRef 获取容器尺寸
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState(0);

  React.useEffect(() => {
    if (containerRef.current) {
      const { width, height } = containerRef.current.getBoundingClientRect();
      // 取宽高中较小值作为基准尺寸
      setSize(Math.min(width, height) * 0.8);
    }
  }, []);

  const lines = Array.from({ length: 12 }, (_, i) => (
    <LoaderLine key={i} index={i} size={size} />
  ));

  return <LoaderContainer ref={containerRef}>{lines}</LoaderContainer>;
};

export default SunLoading;