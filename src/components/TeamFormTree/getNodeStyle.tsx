import "reactflow/dist/style.css";
// 自定义节点样式：根据层级返回颜色
const getNodeStyle = (level: number) => {
  switch (level) {
    case 1:
      return {
        padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var(--color-bg-flow)", 
        color: "#fff",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    case 2:
      return {
       padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var(--color-bg-flow-second)",
        color: "#fff",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    case 3:
      return {
       padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var( --color-bg-flow-three)",
        color: "#fff",
        // width:"120px",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    case 4:
      return {
        padding: "10px",
        borderRadius: "8px",
         backgroundColor: "var( --color-bg-flow-three)",
        color: "#fff",
        // width:"120px",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    case 4.1:
      return {
        padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var(--color-bg-flow-three-card)",
        color: "#fff",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    case 5:
      return {
        padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var( --color-bg-flow-three)",
        color: "#fff",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    case 5.1:
      return {
        padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var(--color-bg-flow-three-card)",
        color: "#fff",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    case 6:
      return {
        padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var( --color-bg-flow-three)",
        color: "#fff",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
    default:
      return {
       padding: "10px",
        borderRadius: "8px",
        backgroundColor: "var( --color-bg-flow-three)",
        color: "#fff",
        cursor: "grab",
        boxShadow:
          "0 4px 6px -1px rgba(0, 0, 0, 0.3),0 2px 4px -1px rgba(0, 0, 0, 0.06)",
      };
  }
};
export default getNodeStyle;
