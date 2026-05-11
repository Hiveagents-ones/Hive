import { useMemo, useState } from "react";
import { Button } from "antd";
import { useNavigate } from "react-router-dom";
import { QuestionCircleOutlined, WarningOutlined } from "@ant-design/icons";
import { useChatStreamStore } from "../../store/chatStreamStore";
import couplingBtnIcon from "@/assets/coupling_btn_icon.png";
import couplingModalIcon from "@/assets/coupling_modal_icon.png";
import styles from "./CouplingModule.module.css";

// 后端 coupling_estimate.expected_convergence 是字符串区间 (如 "96-100%" / "85-95%")。
// score 用于进度条滑块位置 (区间中位数,避免简单项目永远 100%);
// label 用于 tooltip 文字 (直接展示区间字符串,信息更完整)。
const TIER_FALLBACK_SCORE: Record<string, number> = {
  S: 95, A: 80, B: 60, C: 30,
};
function parseConvergence(
  expected: string | null,
  tier: string | null,
): { score: number; label: string } | null {
  if (expected) {
    const matches = expected.match(/(\d+)/g);
    if (matches && matches.length > 0) {
      const nums = matches.map(Number);
      const score =
        nums.length >= 2
          ? Math.round((nums[0] + nums[nums.length - 1]) / 2) // 区间取中位
          : nums[0];
      // 标准化 label 为带 % 的区间字符串
      const label = expected.includes("%") ? expected : `${expected}%`;
      return { score, label };
    }
  }
  if (tier && TIER_FALLBACK_SCORE[tier] != null) {
    const s = TIER_FALLBACK_SCORE[tier];
    return { score: s, label: `${s}%` };
  }
  return null;
}

const TIER_COLOR: Record<string, { primary: string; secondary: string }> = {
  S: { primary: "#3cbc80", secondary: "#008787" },
  A: { primary: "#3bc0bc", secondary: "#14c9c9" },
  B: { primary: "#f4b300", secondary: "#d0de68" },
  C: { primary: "#eb343b", secondary: "#cf4848" },
};

const TIER_WARNING: Record<string, string> = {
  B: "当前需求耦合度较高，可能无法完全满足预期。",
};

export default function CouplingModule() {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const tier = useChatStreamStore((s) => s.coupling.tier);
  const conversationId = useChatStreamStore((s) => s.conversation.id);
  const storeMessages = useChatStreamStore((s) => s.dialog.messages);
  const storeRequirements = useChatStreamStore((s) => s.requirements.items);
  const expectedConvergence = useChatStreamStore(
    (s) => s.coupling.expected_convergence,
  );
  const parsed = useMemo(
    () => parseConvergence(expectedConvergence, tier),
    [expectedConvergence, tier],
  );
  const score = parsed?.score ?? null;
  const scoreLabel = parsed?.label ?? null;

  const color = tier ? TIER_COLOR[tier] : TIER_COLOR.A;

  const handleConfirmStart = () => {
    // C 级:复杂度过高,弹 modal 警告
    if (tier === "C") {
      setShowModal(true);
      return;
    }
    // S/A/B 级:跳到团队组建页
    // 把 V2 store 里的 messages/requirements 转成 TeamFormTree 期望的格式
    const messages = storeMessages.map((m) => ({
      id: m.id,
      type: m.role,
      content: m.content,
      createdAt: m.createdAt,
    }));
    const REQ_TYPE_MAP: Record<string, string> = {
      requirement: "需求",
      constraint: "约束",
      goal: "需求",
      preference: "偏好",
      delivery: "交付标准",
    };
    const requirements = storeRequirements.map((r) => ({
      id: r.id,
      content: r.content,
      type: REQ_TYPE_MAP[r.type] ?? "需求",
      deliveryStandards: r.deliveryStandards,
      isImplicit: r.isImplicit,
      reason: r.reason,
    }));
    navigate("/teamFormTree", {
      state: { messages, requirements, conversationId },
    });
  };
  // tooltip box 60px,translate -50% 让中心对齐百分比位置;
  // 留 ~5% 边距防止两端贴边或被 card 切掉
  const tooltipLeft =
    score !== null ? `${Math.max(5, Math.min(95, score))}%` : "50%";
  const showWarning = tier === "B";

  return (
    <div className={styles.tabFooter}>
      <div className={styles.tabFooterHead}>
        预估交付质量
        <div className={styles.tooltipWrapper}>
          <QuestionCircleOutlined style={{ color: "#99a1b0" }} />
          <div className={styles.qualityTable}>
            <div className={styles.tableRow + " " + styles.tableHeader}>
              <div className={styles.tableCell}>评级</div>
              <div className={styles.tableCell}>交付质量区间</div>
              <div className={styles.tableCell}>状态</div>
            </div>
            <div className={styles.tableRow}>
              <div className={styles.tableCell} style={{ color: "#3cbc80" }}>
                S
              </div>
              <div className={styles.tableCell}>~100%</div>
              <div className={styles.tableCell}>
                <span
                  className={styles.statusDot}
                  style={{ backgroundColor: "#3cbc80" }}
                />
                绿灯
              </div>
            </div>
            <div className={styles.tableRow}>
              <div className={styles.tableCell} style={{ color: "#3bc0bc" }}>
                A
              </div>
              <div className={styles.tableCell}>70%~100%</div>
              <div className={styles.tableCell}>
                <span
                  className={styles.statusDot}
                  style={{ backgroundColor: "#3bc0bc" }}
                />
                绿灯
              </div>
            </div>
            <div className={styles.tableRow}>
              <div className={styles.tableCell} style={{ color: "#f4b300" }}>
                B
              </div>
              <div className={styles.tableCell}>50%~70%</div>
              <div className={styles.tableCell}>
                <span
                  className={styles.statusDot}
                  style={{ backgroundColor: "#f4b300" }}
                />
                黄灯
              </div>
            </div>
            <div className={styles.tableRow + " " + styles.tableRowC}>
              <div className={styles.tableCell} style={{ color: "#eb343b" }}>
                C
              </div>
              <div className={styles.tableCell}>&lt;50%</div>
              <div className={styles.tableCell}>
                <span
                  className={styles.statusDot}
                  style={{ backgroundColor: "#eb343b" }}
                />
                红灯
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.progressBody}>
        <div className={styles.progress}>
          {showWarning && (
            <div className={styles.bWarning}>
              <WarningOutlined style={{ fontSize: 14 }} />
              {TIER_WARNING.B}
            </div>
          )}
          <div className={styles.progressLabels}>
            <span style={{ color: "#cf4848" }}>C</span>
            <span style={{ color: "#d0de68" }}>B</span>
            <span style={{ color: "#14c9c9" }}>A</span>
            <span style={{ color: "#008787" }}>S</span>
          </div>
          <div className={styles.progressBar}>
            <div
              className={styles.progressSegment}
              style={{ backgroundColor: "#cf4848" }}
            />
            <div
              className={styles.progressSegment}
              style={{ backgroundColor: "#d0de68" }}
            />
            <div
              className={styles.progressSegment}
              style={{ backgroundColor: "#14c9c9" }}
            />
            <div
              className={styles.progressSegment}
              style={{ backgroundColor: "#008787" }}
            />
          </div>
          <div
            className={styles.progressTooltip}
            style={{ left: tooltipLeft }}
          >
            <div
              className={styles.progressTooltipLine}
              style={{ backgroundColor: color.primary }}
            />
            <div
              className={styles.progressTooltipBox}
              style={{
                borderColor: color.primary,
                color: color.primary,
                boxShadow: `0px 0px 20px 0px ${color.primary}4d`,
              }}
            >
              <div className={styles.progressTooltipPercent}>
                {scoreLabel ?? "-"}
              </div>
              {tier && (
                <div className={styles.progressTooltipGrade}>{tier}</div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className={styles.confirmButtonWrapper}>
        <Button
          className={styles.confirmButton}
          onClick={handleConfirmStart}
          disabled={!conversationId}
        >
          <img
            src={couplingBtnIcon}
            alt="icon"
            className={styles.confirmButtonIcon}
          />
          确认开始
        </Button>
      </div>

      {showModal && (
        <div
          className={styles.modalOverlay}
          onClick={() => setShowModal(false)}
        >
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalIcon}>
                <img
                  src={couplingModalIcon}
                  alt="icon"
                  className={styles.modalIconImg}
                />
              </div>
              <div className={styles.modalTitle}>需求复杂度过高</div>
            </div>
            <div className={styles.modalBody}>
              该需求复杂度过高，预计交付质量低于 50%，继续投入可能无意义。
            </div>
            <div className={styles.modalFooter}>
              <button
                className={styles.modalBtn}
                onClick={() => setShowModal(false)}
              >
                返回修改需求
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
