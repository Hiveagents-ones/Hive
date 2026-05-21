import React, { useEffect, useState } from "react";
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
import apiClient from "@/api/client";
import {
  decideSkillProposal,
  decideSkillProposalsBatch,
} from "@/api/skill";
import type { DecideResult } from "@/api/skill";
import "./CapabilityPurchaseModal.css";

// 申请单数据结构定义
// NOTE: proposed_skills backend shape: {name, est_cost_cny, royalty_percent,
//       description_short, requested_by_agents[]}. No is_required / reason field
//       — type defaults to "必备" for all entries, description_short used as reason.
interface PurchaseItem {
  id: string;
  /** Backend SkillProposal.id — a single proposal may expand to multiple items */
  proposalId: number;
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
  roundId: string;
  onClose: () => void;
  onConfirm: () => void;
}

export const CapabilityPurchaseModal: React.FC<
  CapabilityPurchaseModalProps
> = ({ visible, roundId, onClose, onConfirm }) => {
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch pending skill proposals when the modal opens
  useEffect(() => {
    if (!visible || !roundId) return;
    setLoading(true);
    (async () => {
      try {
        const resp = await apiClient.get(
          `/rounds/${roundId}/skill-proposals/?status=pending`,
        );
        // Handle both paginated {count, results} and raw array responses
        const proposals: Array<{
          id: number;
          proposed_skills: Array<{
            name: string;
            est_cost_cny?: string | null;
            description_short?: string;
            requested_by_agents?: string[];
          }>;
        }> = resp.data.results ?? resp.data;
        const flat: PurchaseItem[] = [];
        for (const p of proposals) {
          for (const sk of p.proposed_skills ?? []) {
            flat.push({
              id: `${p.id}-${sk.name}`,
              proposalId: p.id,
              name: sk.name,
              // Backend proposed_skills has no is_required field; default all to "必备"
              type: "必备",
              applicant: (sk.requested_by_agents ?? []).join(", "),
              // Backend uses description_short instead of reason
              reason: sk.description_short ?? "",
              package: sk.name,
              price: sk.est_cost_cny ? `¥${sk.est_cost_cny}/轮` : "免费",
              status: "pending",
            });
          }
        }
        setItems(flat);
      } catch (err) {
        message.error(`加载提案失败: ${(err as Error).message}`);
      } finally {
        setLoading(false);
      }
    })();
  }, [visible, roundId]);

  // 单个批准 — approves entire proposal (backend is proposal-scoped, not skill-scoped)
  const handleApprove = async (item: PurchaseItem) => {
    try {
      await decideSkillProposal(roundId, item.proposalId, "approve");
      setItems((prev) =>
        prev.map((it) =>
          it.proposalId === item.proposalId
            ? { ...it, status: "approved" }
            : it,
        ),
      );
      message.success("已批准");
    } catch (err) {
      message.error(`批准失败: ${(err as Error).message}`);
    }
  };

  // 单个拒绝 — rejects entire proposal (backend is proposal-scoped, not skill-scoped)
  const handleReject = async (item: PurchaseItem) => {
    try {
      await decideSkillProposal(roundId, item.proposalId, "reject");
      setItems((prev) =>
        prev.map((it) =>
          it.proposalId === item.proposalId
            ? { ...it, status: "rejected" }
            : it,
        ),
      );
      message.success("已拒绝");
    } catch (err) {
      message.error(`拒绝失败: ${(err as Error).message}`);
    }
  };

  // 撤销状态 — local-only toggle; no backend undo API in this release
  const handleUndo = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "pending" } : item,
      ),
    );
    message.success("已撤销");
  };

  // 批量批准必备
  const handleBatchApproveRequired = async () => {
    const requiredProposalIds = Array.from(
      new Set(items.filter((i) => i.type === "必备").map((i) => i.proposalId)),
    );
    if (requiredProposalIds.length === 0) return;
    try {
      const r = await decideSkillProposalsBatch(
        roundId,
        requiredProposalIds,
        "approve",
      );
      setItems((prev) =>
        prev.map((it) =>
          requiredProposalIds.includes(it.proposalId)
            ? { ...it, status: "approved" }
            : it,
        ),
      );
      message.success(
        `已批准 ${(r as DecideResult).decided ?? requiredProposalIds.length} 个必备项`,
      );
    } catch (err) {
      message.error(`批量批准失败: ${(err as Error).message}`);
    }
  };

  // 批量拒绝可选
  const handleBatchRejectOptional = async () => {
    const optionalProposalIds = Array.from(
      new Set(items.filter((i) => i.type === "可选").map((i) => i.proposalId)),
    );
    if (optionalProposalIds.length === 0) return;
    try {
      await decideSkillProposalsBatch(roundId, optionalProposalIds, "reject");
      setItems((prev) =>
        prev.map((it) =>
          optionalProposalIds.includes(it.proposalId)
            ? { ...it, status: "rejected" }
            : it,
        ),
      );
      message.success("已一键拒绝可选项");
    } catch (err) {
      message.error(`批量拒绝失败: ${(err as Error).message}`);
    }
  };

  return (
    <Modal
      open={visible}
      onCancel={onClose}
      footer={null}
      width={900}
      className="purchase-modal"
      loading={loading}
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
              共 {items.length} 项待审批 — 请您过目签字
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
              ${item.status === "approved" ? "purchase-item--approved" : ""}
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
                      onClick={() => handleApprove(item)}
                    >
                      批准
                    </Button>
                    <Button
                      danger
                      icon={<CloseOutlined />}
                      className="reject-btn"
                      onClick={() => handleReject(item)}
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