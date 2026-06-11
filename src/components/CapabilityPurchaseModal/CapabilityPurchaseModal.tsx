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
import { decideSkillProposalsBatch } from "@/api/skill";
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
}

export const CapabilityPurchaseModal: React.FC<
  CapabilityPurchaseModalProps
> = ({ visible, roundId, onClose }) => {
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

  // 没有任何待审批项(例如 round 已结束、或 proposal 的 proposed_skills 为空)时
  // 立即收起,不要挡着一张空白审批单。
  useEffect(() => {
    if (visible && !loading && items.length === 0) {
      onClose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, visible, loading]);

  // 批准 / 拒绝 / 撤销都只是【本地草稿开关】(proposal 级),不写后端;只有底部
  // 「确认提交」才真正 POST decide-batch。后端收到决策后会自动恢复执行并继续
  // 流程 —— 用户无需驱动"执行"。
  const setStatus = (proposalId: number, status: PurchaseItem["status"]) => {
    setItems((prev) =>
      prev.map((it) =>
        it.proposalId === proposalId ? { ...it, status } : it,
      ),
    );
  };
  const handleApprove = (item: PurchaseItem) =>
    setStatus(item.proposalId, "approved");
  const handleReject = (item: PurchaseItem) =>
    setStatus(item.proposalId, "rejected");
  const handleUndo = (item: PurchaseItem) =>
    setStatus(item.proposalId, "pending");

  // 批量也是本地草稿开关
  const handleBatchApproveRequired = () => {
    setItems((prev) =>
      prev.map((it) =>
        it.type === "必备" ? { ...it, status: "approved" } : it,
      ),
    );
  };
  const handleBatchRejectOptional = () => {
    setItems((prev) =>
      prev.map((it) =>
        it.type === "可选" ? { ...it, status: "rejected" } : it,
      ),
    );
  };

  // 唯一真正提交后端的动作:把本地草稿里 approved / rejected 的提案各自批量
  // decide。要求所有项都已决策(pendingCount === 0)才可提交。
  const pendingCount = items.filter((it) => it.status === "pending").length;
  const handleConfirmSubmit = async () => {
    if (pendingCount > 0) return;
    const approvedIds = Array.from(
      new Set(
        items
          .filter((it) => it.status === "approved")
          .map((it) => it.proposalId),
      ),
    );
    const rejectedIds = Array.from(
      new Set(
        items
          .filter((it) => it.status === "rejected")
          .map((it) => it.proposalId),
      ),
    );
    setSubmitting(true);
    try {
      if (approvedIds.length > 0) {
        await decideSkillProposalsBatch(roundId, approvedIds, "approve");
      }
      if (rejectedIds.length > 0) {
        await decideSkillProposalsBatch(roundId, rejectedIds, "reject");
      }
      message.success("已提交审批,任务将自动继续");
      onClose();
    } catch (err) {
      message.error(`提交失败: ${(err as Error).message}`);
    } finally {
      setSubmitting(false);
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
                      onClick={() => handleUndo(item)}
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
                      onClick={() => handleUndo(item)}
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
        <Button
          type="primary"
          className="confirm-btn"
          loading={submitting}
          disabled={items.length === 0 || pendingCount > 0}
          onClick={handleConfirmSubmit}
        >
          {pendingCount > 0 ? `还有 ${pendingCount} 项待决策` : "确认提交"}
        </Button>
      </div>
    </Modal>
  );
};

export default CapabilityPurchaseModal;