import { useState } from "react";
import { Button, message } from "antd";
import { QuestionCircleOutlined, WarningOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useChatStreamStore } from "../../store/chatStreamStore";
import useLaunchSequence from "@/hooks/useLaunchSequence";
import couplingBtnIcon from "@/assets/coupling_btn_icon.png";
import couplingModalIcon from "@/assets/coupling_modal_icon.png";
import styles from "./CouplingModule.module.css";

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
  const [showModal, setShowModal] = useState(false);
  const tier = useChatStreamStore((s) => s.coupling.tier);
  const score = useChatStreamStore((s) => s.completeness.score);
  const projectId = useChatStreamStore((s) => s.projectId);
  const conversationId = useChatStreamStore((s) => s.conversation.id);
  const messages = useChatStreamStore((s) => s.dialog.messages);

  const navigate = useNavigate();
  const launch = useLaunchSequence({ navigate });

  const color = tier ? TIER_COLOR[tier] : TIER_COLOR.A;
  const tooltipLeft =
    score !== null ? `${Math.max(2, Math.min(98, score))}%` : "50%";
  const showWarning = tier === "B";

  const handleConfirm = async () => {
    if (tier === "C") {
      setShowModal(true);
      return;
    }
    if (!projectId || !conversationId) {
      message.error("项目尚未就绪,请稍候再试");
      return;
    }
    await launch.run({
      projectId,
      conversationId,
      requirementText: messages.map((m) => m.content).join("\n"),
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
                {score !== null ? `${score}%` : "-"}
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
          onClick={handleConfirm}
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
