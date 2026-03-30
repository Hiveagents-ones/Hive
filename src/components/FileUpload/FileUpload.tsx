import { useState } from "react";
import { Progress, Button, Input, message, Upload } from "antd";
import {
  FolderFilled,
  UploadOutlined,
  PlusOutlined,
  SearchOutlined,
  TableOutlined,
  BarsOutlined,
  CloseOutlined,
  CheckCircleOutlined,
  FileOutlined,
  MoreOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import fileIcon from "@/assets/file_icon.png";
import activeFileIcon from "@/assets/active_file_icon.png";
import imageIcon from "@/assets/image_icon.png";
import activeImageIcon from "@/assets/active_image_icon.png";
import videoIcon from "@/assets/video_icon.png";
import activeVideoIcon from "@/assets/active_video_icon.png";
import audioIcon from "@/assets/audio_icon.png";
import activeAudioIcon from "@/assets/active_audio_icon.png";
import documentIcon from "@/assets/document_icon.png";
import activeDocumentIcon from "@/assets/active_document_icon.png";
import uploadIcon from "@/assets/upload_icon.png";
import styles from "./FileUpload.module.css";

const { Dragger } = Upload;

const quickAccessList = [
  {
    id: 0,
    name: "全部文件",
    count: 9,
    icon: fileIcon,
    activeIcon: activeFileIcon,
  },
  {
    id: 1,
    name: "图片",
    count: 5,
    icon: imageIcon,
    activeIcon: activeImageIcon,
  },
  {
    id: 2,
    name: "视频",
    count: 2,
    icon: videoIcon,
    activeIcon: activeVideoIcon,
  },
  {
    id: 3,
    name: "音频",
    count: 1,
    icon: audioIcon,
    activeIcon: activeAudioIcon,
  },
  {
    id: 4,
    name: "文档",
    count: 1,
    icon: documentIcon,
    activeIcon: activeDocumentIcon,
  },
];

const folderList = [
  { id: 5, name: "工作资料", count: 1, icon: fileIcon },
  { id: 6, name: "旅行照片", count: 0, icon: fileIcon },
];

const uploadFileList = [
  {
    id: 0,
    name: "20251210-172735.jpeg",
    size: 2.29,
    progress: 100,
  },
  {
    id: 1,
    name: "20251210-172735.jpeg",
    size: 2.29,
    progress: 67,
  },
];

const fileList = [
  {
    id: 0,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
  },
  {
    id: 1,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
  },
  {
    id: 2,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
  },
  {
    id: 3,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
  },
  {
    id: 4,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
  },
  {
    id: 5,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
  },
  {
    id: 6,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
  },
];

const FileUpload = () => {
  const [currentActiveFolder, setCurrentActiveFolder] = useState<number | null>(
    null,
  );
  const [isUploadVisible, setIsUploadVisible] = useState<boolean>(true);
  const [fileListType, setFileListType] = useState<"list" | "card">("list");

  const handleFolderClick = (id: number) => {
    setIsUploadVisible(false);
    setCurrentActiveFolder(id);
  };

  const handleUploadClick = () => {
    setIsUploadVisible(true);
    setCurrentActiveFolder(null);
  };

  const props: UploadProps = {
    name: "file",
    multiple: true,
    action: "https://660d2bd96ddfa2943b33731c.mockapi.io/api/upload",
    onChange(info) {
      const { status } = info.file;
      if (status !== "uploading") {
        console.log(info.file, info.fileList);
      }
      if (status === "done") {
        message.success(`${info.file.name} file uploaded successfully.`);
      } else if (status === "error") {
        message.error(`${info.file.name} file upload failed.`);
      }
    },
    onDrop(e) {
      console.log("Dropped files", e.dataTransfer.files);
    },
  };

  return (
    <div className={styles.fileUploadContainer}>
      <div className={styles.fileUploadBody}>
        <div className={styles.fileUploadSideBody}>
          <div className={styles.userInfo}>
            <div className={styles.userSpace}>
              <div className={styles.userImage}>
                <FolderFilled />
              </div>
              <div className={styles.userSpaceDetail}>
                <div className={styles.userName}>userName的空间</div>
                <div className={styles.userSpaceSize}>155.69 MB / 1 GB</div>
              </div>
            </div>
            <div className={styles.userSpaceProgress}>
              <Progress
                percent={50}
                showInfo={false}
                strokeColor="#40eae3"
                trailColor="#252c3d"
                size={{ height: 5 }}
              />
            </div>
          </div>
          <div className={styles.uploadBtnBody}>
            <Button
              type="primary"
              icon={<UploadOutlined style={{ fontSize: 24 }} />}
              className={styles.uploadBtn}
              onClick={handleUploadClick}
            >
              上传文件
            </Button>
          </div>
          <div className={styles.fileList}>
            <div className={styles.fileItem}>
              <div className={styles.fileItemTitle}>快速访问</div>
              <div className={styles.fileItemContent}>
                {quickAccessList.map((item, index) => {
                  return (
                    <div
                      className={`${styles.folderItem} ${currentActiveFolder === item.id ? styles.folderItemActive : ""}`}
                      key={index}
                      onClick={() => handleFolderClick(item.id)}
                    >
                      <div
                        className={styles.folderNameBody}
                        style={{
                          color:
                            currentActiveFolder === item.id
                              ? "#42D3C4"
                              : "#99a1af",
                        }}
                      >
                        <img
                          src={
                            currentActiveFolder === item.id
                              ? item.activeIcon
                              : item.icon
                          }
                          alt="file"
                          className={styles.itemIcon}
                        />
                        {item.name}
                      </div>
                      <div
                        className={styles.folderCount}
                        style={{
                          color:
                            currentActiveFolder === item.id
                              ? "#42D3C4"
                              : "#99a1af",
                          backgroundColor:
                            currentActiveFolder === item.id
                              ? "#1F4A49"
                              : "#252c3d",
                        }}
                      >
                        {item.count}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className={styles.fileItem}>
              <div className={styles.fileItemTitle}>文件夹</div>
              <div className={styles.fileItemContent}>
                {folderList.map((item, index) => {
                  return (
                    <div
                      className={`${styles.folderItem} ${currentActiveFolder === item.id ? styles.folderItemActive : ""}`}
                      key={index}
                      onClick={() => handleFolderClick(item.id)}
                    >
                      <div
                        className={styles.folderNameBody}
                        style={{
                          color:
                            currentActiveFolder === item.id
                              ? "#42D3C4"
                              : "#99a1af",
                        }}
                      >
                        <img
                          src={
                            currentActiveFolder === item.id
                              ? activeFileIcon
                              : fileIcon
                          }
                          alt="file"
                          className={styles.itemIcon}
                        />
                        {item.name}
                      </div>
                      <div
                        className={styles.folderCount}
                        style={{
                          color:
                            currentActiveFolder === item.id
                              ? "#42D3C4"
                              : "#99a1af",
                          backgroundColor:
                            currentActiveFolder === item.id
                              ? "#1F4A49"
                              : "#252c3d",
                        }}
                      >
                        {item.count}
                      </div>
                    </div>
                  );
                })}
                <Button className={styles.addFolderBtn}>
                  <div className={styles.folderNameBody}>
                    <PlusOutlined />
                    新建文件夹
                  </div>
                </Button>
              </div>
            </div>
          </div>
        </div>
        <div className={styles.fileUploadDetailBody}>
          <div className={styles.fileUploadDetailHeader}>
            <Input
              placeholder="搜索文件"
              className={styles.fileInputBody}
              prefix={
                <SearchOutlined style={{ color: "#6A7282", fontSize: 20 }} />
              }
            />
            <div className={styles.listTypeBody}>
              <div className={styles.typeBody}>
                <div
                  className={`${styles.typeItem} ${fileListType === "card" ? styles.typeItemActive : ""}`}
                  onClick={() => setFileListType("card")}
                >
                  <TableOutlined />
                </div>
                <div
                  className={`${styles.typeItem} ${fileListType === "list" ? styles.typeItemActive : ""}`}
                  onClick={() => setFileListType("list")}
                >
                  <BarsOutlined />
                </div>
              </div>
              <Button className={styles.closeBtn}>
                <CloseOutlined />
              </Button>
            </div>
          </div>
          <div className={styles.fileDetailContent}>
            {isUploadVisible ? (
              // {/* 上传文件 */}
              <div className={styles.fileDetailBody}>
                <div className={styles.uploadBody}>
                  <div className={styles.uploadTitle}>上传文件</div>
                  <p className={styles.uploadTip}>
                    将文件拖拽至下方区域，或点击选择文件
                  </p>
                  <div className={styles.draggerBody}>
                    <Dragger {...props}>
                      <div className={styles.uploadIcon}>
                        <img
                          src={uploadIcon}
                          alt="upload"
                          className={styles.uploadImage}
                        />
                      </div>

                      <div className={styles.uploadText}>拖拽文件到这里</div>
                      <div className={styles.uploadHint}>
                        支持格式: JPEG, PNG, GIF, MP4, PDF, PSD, AI, Word, PPT
                      </div>
                    </Dragger>
                  </div>
                  <div className={styles.uploadFileList}>
                    <div className={styles.uploadFileListHeader}>
                      <div className={styles.uploadFileListTitle}>正在上传</div>
                      <div className={styles.uploadFileListProgress}>
                        1 / 3 项
                      </div>
                    </div>
                    <div className={styles.uploadFileListBody}>
                      {uploadFileList.map((item) => {
                        return (
                          <div className={styles.uploadFileItem} key={item.id}>
                            <div className={styles.uploadFileInfo}>
                              <div
                                className={`${styles.uploadFileType} ${item.progress === 100 ? styles.uploadFileTypeSuccess : styles.uploadFileLoading}`}
                              >
                                {item.progress === 100 ? (
                                  <CheckCircleOutlined />
                                ) : (
                                  <FileOutlined />
                                )}
                              </div>
                              <div className={styles.uploadFileContent}>
                                <div className={styles.uploadFileName}>
                                  {item.name}
                                </div>
                                <div className={styles.uploadFileSize}>
                                  {item.size} MB
                                </div>
                              </div>
                            </div>
                            <div className={styles.uploadFileStatus}>
                              {item.progress === 100
                                ? "完成"
                                : `${item.progress}%`}
                            </div>
                            {item.progress !== 100 && (
                              <div className={styles.uploadFileProgress}>
                                <div
                                  style={{
                                    width: `${item.progress}%`,
                                    backgroundColor: "#40eae3",
                                    height: "100%",
                                    transition: "width 0.3s ease",
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              //   {/* 文件列表 */}

              <div
                className={styles.fileDetailBody}
                style={{ overflowY: "auto" }}
              >
                {fileListType === "card" ? (
                  <div className={styles.fileDetailList}>
                    {fileList.map((item) => {
                      return (
                        <div className={styles.fileDetailItem} key={item.id}>
                          <div className={styles.fileDetailImageBody}></div>
                          <div className={styles.fileDetailInfo}>
                            <div className={styles.fileDetailFileName}>
                              {item.name}
                            </div>
                            <div className={styles.fileDetailFileSize}>
                              {item.size} MB
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className={styles.fileDetailList}>
                    {fileList.map((item) => {
                      return (
                        <div className={styles.fileLateralItem} key={item.id}>
                          <div className={styles.fileLateralItemInfo}>
                            <div className={styles.fileLateralImageBody}></div>
                            <div className={styles.fileLateralFileDetail}>
                              <div className={styles.fileLateralFileName}>
                                {item.name}
                              </div>
                              <div className={styles.fileLateralFileTime}>
                                {item.date}
                              </div>
                            </div>
                          </div>
                          <div className={styles.fileLateralItemAction}>
                            <div className={styles.fileLateralItemSize}>
                              {item.size} MB
                            </div>
                            <div className={styles.fileDetailActionIcon}>
                              <MoreOutlined />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FileUpload;
