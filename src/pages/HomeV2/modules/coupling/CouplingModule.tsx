import { useState } from "react";
import { Button } from "antd";
import { QuestionCircleOutlined, WarningOutlined } from "@ant-design/icons";
import couplingBtnIcon from "@/assets/coupling_btn_icon.png";
import couplingModalIcon from "@/assets/coupling_modal_icon.png";
import styles from "./CouplingModule.module.css";

export default function CouplingModule() {
  const [showModal, setShowModal] = useState(false);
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
          <div className={styles.bWarning}>
            <WarningOutlined style={{ fontSize: 14 }} />
            当前需求耦合度较高，可能无法完全满足预期。
          </div>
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
          <div className={styles.progressTooltip} style={{ left: "65%" }}>
            <div className={styles.progressTooltipLine} />
            <div className={styles.progressTooltipBox}>
              <div className={styles.progressTooltipPercent}>65%</div>
              {/* <div className={styles.progressTooltipGrade}>A</div> */}
            </div>
          </div>
        </div>
      </div>
      <div className={styles.confirmButtonWrapper}>
        <Button
          className={styles.confirmButton}
          onClick={() => setShowModal(true)}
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
