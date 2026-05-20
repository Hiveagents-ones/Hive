import React, { useState } from "react";
import { Modal, Button, Tag, message, Tooltip } from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  FileTextOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import chooIcon from "@/assets/choo_Icon.png";
import essIcon from "@/assets/ess_Icon.png";
import "./CapabilityPurchaseModal.css";

// 申请单数据结构定义
interface PurchaseItem {
  id: string;
  name: string;
  type: "必备" | "可选";
  applicant: string;
  reason: string;
  package: string;
  price: string;
  status: "pending" | "approved" | "rejected";
  degraded?: boolean;
}

// 组件 Props 定义
export interface CapabilityPurchaseModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** Round identifier — passed by RoundTableMeeting; consumed by Task 9. */
  roundId?: string;
  /** Proposal IDs to review — passed by RoundTableMeeting; consumed by Task 9. */
  proposalIds?: number[];
}

const mockData: PurchaseItem[] = [
  {
    id: "1",
    name: "nextjs-app-router",
    type: "必备",
    applicant: "前端智能体 (req-2, req-5)",
    reason: "需要 server components 渲染 SSR 页面",
    package: "claude-code/nextjs-app-router@1.2.0 (官方)",
    price: "¥12/轮",
    status: "pending",
  },
  {
    id: "2",
    name: "tailwind-v4",
    type: "可选",
    applicant: "前端智能体 (req-3)",
    reason: "需要新版 css-first 配置语法",
    package: "claude-code/tailwind@4.0.1",
    price: "¥12/轮",
    status: "pending",
  },
  {
    id: "3",
    name: "pg-vector-extension",
    type: "必备",
    applicant: "后端智能体 (req-6)",
    reason: "需要支持知识库向量检索",
    package: "claude-code/pg-vector@2.1.0",
    price: "¥12/轮",
    status: "pending",
  },
  {
    id: "4",
    name: "framer-motion",
    type: "可选",
    applicant: "前端智能体, UI 设计智能体",
    reason: "实现平滑的页面过渡动画",
    package: "npm:framer-motion@11.0.0",
    price: "¥12/轮",
    status: "pending",
    degraded: true,
  },
];

export const CapabilityPurchaseModal: React.FC<
  CapabilityPurchaseModalProps
> = ({ visible, onClose, onConfirm }) => {
  const [items, setItems] = useState<PurchaseItem[]>(mockData);

  // 模拟后端接口调用
  const callApi = async (action: string, ids: string[]) => {
    console.log(`调用接口: ${action}，ids:`, ids);
    // 替换接口
    return new Promise<void>((resolve) => setTimeout(resolve, 300));
  };

  // 单个批准
  const handleApprove = async (id: string) => {
    await callApi("approve", [id]);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "approved" } : item,
      ),
    );
    message.success("已批准");
  };

  // 单个拒绝
  const handleReject = async (id: string) => {
    await callApi("reject", [id]);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "rejected" } : item,
      ),
    );
    message.success("已拒绝");
  };

  // 撤销状态
  const handleUndo = async (id: string) => {
    await callApi("undo", [id]);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "pending" } : item,
      ),
    );
    message.success("已撤销");
  };

  // 批量批准必备
  const handleBatchApproveRequired = async () => {
    const requiredIds = items.filter((i) => i.type === "必备").map((i) => i.id);
    if (requiredIds.length === 0) return;
    await callApi("batchApprove", requiredIds);
    setItems((prev) =>
      prev.map((item) =>
        item.type === "必备" ? { ...item, status: "approved" } : item,
      ),
    );
    message.success("已全部批准必备项");
  };

  // 批量拒绝可选
  const handleBatchRejectOptional = async () => {
    const optionalIds = items.filter((i) => i.type === "可选").map((i) => i.id);
    if (optionalIds.length === 0) return;
    await callApi("batchReject", optionalIds);
    setItems((prev) =>
      prev.map((item) =>
        item.type === "可选" ? { ...item, status: "rejected" } : item,
      ),
    );
    message.success("已一键拒绝可选项");
  };

  return (
    <Modal
      open={visible}
      onCancel={onClose}
      footer={null}
      width={900}
      className="purchase-modal"
    >
      <div className="modal-header-wrapper">
        <div className="modal-header">
          <div className="modal-header-icon">
            <FileTextOutlined style={{ fontSize: 24, color: "#fff" }} />
          </div>
          <div className="modal-header-text">
            <h3 className="modal-title">
              能力采购申请单<span> · Manager 已汇总</span>
            </h3>
            <p className="modal-subtitle">
              共 12 项申请，已自动去重至 4 项 — 请您过目签字
            </p>
          </div>
        </div>
      </div>
      <div className="purchase-list">
        {items.map((item) => (
          <div
            key={item.id}
            className={`purchase-item 
              ${item.status === "rejected" ? "purchase-item--rejected" : ""}
              ${item.status === "approved" ? "purchase-item--approved" : ""} // 新增：已批准的卡片加这个类名
            `}
          >
            <div className="item-header">
              <div className="item-title">
                <img
                  src={item.type === "必备" ? essIcon : chooIcon}
                  alt=""
                  style={{ height: "16px", width: "16px" }}
                />
                <span className="item-name">{item.name}</span>
                <Tag
                  color={item.type === "必备" ? "orange" : "blue"}
                  className="type-tag"
                >
                  {item.type}
                </Tag>
                <span className="applicant-inline">
                  申请人: {item.applicant}
                </span>
              </div>
              <div className="item-actions">
                {item.status === "pending" ? (
                  <>
                    {" "}
                    <Tooltip title="查看详情">
                      <Button
                        type="text"
                        icon={<EyeOutlined />}
                        className="action-btn"
                      />
                    </Tooltip>
                    <Tooltip title="刷新">
                      <Button
                        type="text"
                        icon={<SyncOutlined />}
                        className="action-btn"
                      />
                    </Tooltip>
                    <Button
                      type="primary"
                      icon={<CheckOutlined />}
                      className="approve-btn"
                      onClick={() => handleApprove(item.id)}
                    >
                      批准
                    </Button>
                    <Button
                      danger
                      icon={<CloseOutlined />}
                      className="reject-btn"
                      onClick={() => handleReject(item.id)}
                    >
                      拒绝
                    </Button>
                  </>
                ) : item.status === "approved" ? (
                  <div className="status-badge status-badge--approved">
                    <CheckOutlined style={{ marginRight: "15px" }} />
                    已批准
                    <Button
                      type="text"
                      className="undo-btn"
                      onClick={() => handleUndo(item.id)}
                    >
                      撤销
                    </Button>
                  </div>
                ) : (
                  <div className="status-badge status-badge--rejected">
                    <CloseOutlined style={{ marginRight: "15px" }} />
                    已拒绝
                    <Button
                      type="text"
                      className="undo-btn undo-btn--rejected"
                      onClick={() => handleUndo(item.id)}
                    >
                      撤销
                    </Button>
                  </div>
                )}
              </div>
            </div>
            <div className="item-body">
              <p className="reason">
                <span>申请理由: </span>"{item.reason}"
              </p>
              <p className="package">
                <span>候选包:</span> <code>{item.package}</code>
                {item.degraded && (
                  <Tag
                    color="warning"
                    icon={<ExclamationCircleOutlined />}
                    className="degraded-tag"
                  >
                    已降级为口头交代
                  </Tag>
                )}
              </p>
              <p className="price">
                <span>定价: </span>
                {item.price}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="modal-footer">
        <div className="footer-left">
          <Button className="batch-btn" onClick={handleBatchApproveRequired}>
            全部批准必备
          </Button>
          <Button className="batch-btn" onClick={handleBatchRejectOptional}>
            一键拒绝可选
          </Button>
        </div>
        <Button type="primary" className="confirm-btn" onClick={onConfirm}>
          立即执行任务
        </Button>
      </div>
    </Modal>
  );
};

export default CapabilityPurchaseModal;