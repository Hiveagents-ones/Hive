import { useState } from "react";
import { FileText, ChevronRight, ChevronDown } from "lucide-react";
import { useChatStreamStore } from "../../../store/chatStreamStore";

const MOCK_FILES = [
  {
    name: "需求文档",
    format: "pdf",
    description: "产品需求说明文档，包含功能描述、用户故事和验收标准",
  },
  {
    name: "设计稿",
    format: "fig",
    description: "UI 设计稿，包含所有页面高保真设计图",
  },
  {
    name: "接口文档",
    format: "md",
    description: "API 接口定义文档，包含请求参数和响应格式",
  },
];

export default function FilesTab() {
  const storeDeliverables = useChatStreamStore((s) => s.blueprint.deliverables);
  const deliverables =
    storeDeliverables.length > 0 ? storeDeliverables : MOCK_FILES;
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  const toggle = (i: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  if (deliverables.length === 0) {
    return (
      <div className="requirements-layout-v2__deliverables-section--new-style" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
        <div className="requirements-layout-v2__deliverables-title--new-style" style={{ flexShrink: 0 }}>
          预计交付文件
        </div>
        <div style={{ padding: "16px", color: "#8b949e", fontSize: 14, flex: 1, overflowY: 'auto', minHeight: 0 }}>
          暂无预计交付物
        </div>
      </div>
    );
  }

  return (
    <div className="requirements-layout-v2__deliverables-section--new-style" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
      <div className="requirements-layout-v2__deliverables-title--new-style" style={{ flexShrink: 0 }}>
        预计交付文件 · {deliverables.length}个文件
      </div>
      <div className="requirements-layout-v2__deliverables-list--new-style" style={{ flex: 1, overflowY: 'auto', maxHeight: 'none', minHeight: 0 }}>
        {deliverables.map((item, index) => {
          const isExpanded = expandedIds.has(index);
          return (
            <div
              key={index}
              className="requirements-layout-v2__deliverable-card--final"
              style={{ position: 'relative', zIndex: 1 }}
              onClick={() => toggle(index)}
            >
              <div
                className="requirements-layout-v2__deliverable-header--final"
              >
                <FileText
                  size={16}
                  className="requirements-layout-v2__deliverable-icon--final"
                />
                <span className="requirements-layout-v2__deliverable-text--final">
                  {item.name}
                </span>
                <span className="requirements-layout-v2__deliverable-toggle--final">
                  {isExpanded ? (
                    <ChevronDown size={16} />
                  ) : (
                    <ChevronRight size={16} />
                  )}
                </span>
              </div>

              {isExpanded && (
                <div className="requirements-layout-v2__deliverable-expand--final">
                  <span className="requirements-layout-v2__deliverable-format--final">
                    {item.format}
                  </span>
                  <span className="requirements-layout-v2__deliverable-desc--final">
                    {item.description}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
