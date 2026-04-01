import { Button } from "antd";
import { FolderFilled } from "@ant-design/icons";
import type { FileModalProps } from "@/type/fileModal";
import styles from "./FileMoveModal.module.css";

const folderList = [
  {
    id: 0,
    name: "我的文档",
  },
  {
    id: 1,
    name: "工作资料",
  },
  {
    id: 2,
    name: "旅行照片",
  },
];
const FileMoveModal: React.FC<FileModalProps> = ({ fileCount, onClose }) => {
  return (
    <div className={styles.fileMoveModalContainer}>
      <div className={styles.fileMoveModalBody}>
        <div className={styles.fileMoveModalTitle}>
          移动 {fileCount} 个项目至...
        </div>
        <div className={styles.folderList}>
          {folderList.map((item) => {
            return (
              <div className={styles.folderItem} key={item.id}>
                <div className={styles.folderIcon}>
                  <FolderFilled />
                </div>
                <div className={styles.folderName}>{item.name}</div>
              </div>
            );
          })}
        </div>
        <div className={styles.fileMoveFooter}>
          <Button className={styles.cancelBtn} onClick={onClose}>
            取消
          </Button>
        </div>
      </div>
    </div>
  );
};

export default FileMoveModal;
