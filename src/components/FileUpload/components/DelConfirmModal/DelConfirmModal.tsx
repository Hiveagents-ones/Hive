import { Button } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import type { DelConfirmModalProps } from "@/type/delconfirmModal";
import styles from "./DelConfirmModal.module.css";

const DelConfirmModal: React.FC<DelConfirmModalProps> = ({
  name,
  isFolder = false,
  onCancel,
  onConfirm,
}) => {
  // 根据类型动态生成标题文案
  const titleText = isFolder
    ? `删除 "${name}" 文件夹？`
    : `删除 "${name}" 文件？`;

  return (
    <div className={styles.delConfirmModalContainer}>
      <div className={styles.delConfirmModalBody}>
        <div className={styles.delConfirmModalHeader}>
          <div className={styles.delConfirmModalHeaderIcon}>
            <DeleteOutlined />
          </div>
          <div className={styles.delConfirmModalHeaderText}>{titleText}</div>
        </div>
        <div className={styles.delConfirmModalContent}>
          此操作将永久删除该{isFolder ? "文件夹" : "文件"}，
          {isFolder && (
            <span className={styles.tips}>同时删除该文件夹内的所有文件。</span>
          )}
          您确定要继续吗？
        </div>
        <div className={styles.delConfirmModalFooter}>
          <Button
            className={`${styles.footerBtn} ${styles.cancelBtn}`}
            onClick={onCancel}
          >
            取消
          </Button>
          <Button
            className={`${styles.footerBtn} ${styles.confirmBtn}`}
            onClick={onConfirm}
          >
            确认删除
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DelConfirmModal;
