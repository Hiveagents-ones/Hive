import { useState } from "react";
import { Button } from "antd";
import { FolderFilled } from "@ant-design/icons";
import type { FileModalProps } from "@/type/fileModal";
import styles from "./FileMoveModal.module.css";

const FileMoveModal: React.FC<FileModalProps> = ({
  fileCount,
  folders,
  onClose,
  onConfirm,
}) => {
  const [selectedId, setSelectedId] = useState<number | null>(null);

  return (
    <div className={styles.fileMoveModalContainer}>
      <div className={styles.fileMoveModalBody}>
        <div className={styles.fileMoveModalTitle}>
          移动 {fileCount} 个项目至...
        </div>
        <div className={styles.folderList}>
          {/* Root directory option */}
          <div
            className={`${styles.folderItem} ${selectedId === null ? styles.folderItemActive : ""}`}
            onClick={() => setSelectedId(null)}
          >
            <div className={styles.folderIcon}>
              <FolderFilled />
            </div>
            <div className={styles.folderName}>根目录</div>
          </div>
          {folders.map((item) => (
            <div
              className={`${styles.folderItem} ${selectedId === item.id ? styles.folderItemActive : ""}`}
              key={item.id}
              onClick={() => setSelectedId(item.id)}
            >
              <div className={styles.folderIcon}>
                <FolderFilled />
              </div>
              <div className={styles.folderName}>{item.name}</div>
            </div>
          ))}
        </div>
        <div className={styles.fileMoveFooter}>
          <Button className={styles.cancelBtn} onClick={onClose}>
            取消
          </Button>
          <Button
            type="primary"
            className={styles.confirmBtn}
            onClick={() => onConfirm(selectedId)}
          >
            确认移动
          </Button>
        </div>
      </div>
    </div>
  );
};

export default FileMoveModal;
