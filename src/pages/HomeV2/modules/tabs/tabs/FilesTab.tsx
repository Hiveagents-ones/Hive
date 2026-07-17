import { useState } from "react";
import { FileText, ChevronRight, ChevronDown } from "lucide-react";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";

export default function FilesTab() {
  // Real deliverables from the blueprint stream only — no mock fallback.
  // When empty, the empty-state branch below renders "暂无预计交付物".
  const deliverables = useChatStreamStore((s) => s.blueprint.deliverables);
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
