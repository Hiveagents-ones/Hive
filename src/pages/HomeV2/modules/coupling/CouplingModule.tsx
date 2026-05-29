import { useMemo, useState } from "react";
import { Button, message } from "antd";
import { QuestionCircleOutlined, WarningOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useChatStreamStore } from "../../store/chatStreamStore";
import useLaunchSequence from "@/hooks/useLaunchSequence";
import couplingBtnIcon from "@/assets/coupling_btn_icon.png";
import couplingModalIcon from "@/assets/coupling_modal_icon.png";
import { PricingModal } from "@/components";
import { getQuota } from "@/api/tenant";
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
  const [showPricingModal, setShowPricingModal] = useState(false);
  const tier = useChatStreamStore((s) => s.coupling.tier);
  const projectId = useChatStreamStore((s) => s.projectId);
  const conversationId = useChatStreamStore((s) => s.conversation.id);
  const storeMessages = useChatStreamStore((s) => s.dialog.messages);
  const expectedConvergence = useChatStreamStore(
    (s) => s.coupling.expected_convergence,
  );
  const parsed = useMemo(
    () => parseConvergence(expectedConvergence, tier),
    [expectedConvergence, tier],
  );
  const score = parsed?.score ?? null;
  const scoreLabel = parsed?.label ?? null;
  const launch = useLaunchSequence({ navigate });

  const color = tier ? TIER_COLOR[tier] : TIER_COLOR.A;

  // tooltip box 60px,translate -50% 让中心对齐百分比位置;
  // 留 ~5% 边距防止两端贴边或被 card 切掉
  const tooltipLeft =
    score !== null ? `${Math.max(5, Math.min(95, score))}%` : "50%";
  const showWarning = tier === "B";

  // P-E: 确认开始 → useLaunchSequence (replaces V1 navigate('/teamFormTree')).
  // /teamFormTree 路由已在 P-F 删除,改走 launch.run;落点由 useLaunchSequence
  // 决定:新建 round 进会议室 /round/{roundId}(起始即共识阶段),复用已运行
  // 的 round 才落办公室 /workSpace/{roundId}.
  const handleConfirm = async () => {
    // C 级:复杂度过高,弹 modal 警告 (优先于余额 — 修需求比充值更值)
    if (tier === "C") {
      setShowModal(true);
      return;
    }

    // Balance pre-flight: 复杂度通过后才检查余额.
    // 余额不足弹 PricingModal,不继续执行.下游 launch.run 内部
    // confirm-team gate 是双重兜底.
    // getQuota 抖动/失败放行,信任下游兜底.
    let quota = null;
    try {
      quota = await getQuota();
    } catch {
      // intentional fallthrough; rely on downstream server gate
    }
    if (quota && !quota.hasBalance) {
      setShowPricingModal(true);
      return;
    }

    if (!projectId || !conversationId) {
      message.error("项目尚未就绪,请稍候再试");
      return;
    }
    await launch.run({
      projectId,
      conversationId,
      requirementText: storeMessages.map((m) => m.content).join("\n"),
      slotCards: [],
    });
  };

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
          <div className={styles.progressTooltip} style={{ left: tooltipLeft }}>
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
            </div>
          </div>
        </div>
      </div>
      <div className={styles.confirmButtonWrapper}>
        <Button
          className={styles.confirmButton}
          onClick={handleConfirm}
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
      {showPricingModal && (
        <PricingModal handleShowModal={() => setShowPricingModal(false)} />
      )}
    </div>
  );
}
