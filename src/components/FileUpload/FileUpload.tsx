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
  EyeOutlined,
  DeleteOutlined,
  EditOutlined,
  DragOutlined,
  CheckSquareOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import type { FileMenuProps } from "@/type/fileUpload";
import DelConfirmModal from "./components/DelConfirmModal/DelConfirmModal";
// import FileMoveModal from "./components/FileMoveModal/FileMoveModal";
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
import fileCheckIcon from "@/assets/file_check_icon.png";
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

const mockFileList = [
  {
    id: 0,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
    isReName: false,
  },
  {
    id: 1,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
    isReName: false,
  },
  {
    id: 2,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
    isReName: false,
  },
  {
    id: 3,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
    isReName: false,
  },
  {
    id: 4,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
    isReName: false,
  },
  {
    id: 5,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
    isReName: false,
  },
  {
    id: 6,
    name: "全家福.png",
    size: 2.29,
    date: "2025年12月10日 17:27",
    isReName: false,
  },
];

const FileUpload = () => {
  const [messageApi, contextHolder] = message.useMessage();
  const [currentActiveFolder, setCurrentActiveFolder] = useState<number | null>(
    null,
  );
  const [isUploadVisible, setIsUploadVisible] = useState<boolean>(true);
  const [fileListType, setFileListType] = useState<"list" | "card">("card");
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [uploadFileList, setUploadFileList] = useState([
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
  ]);
  const [fileList, setFileList] = useState(mockFileList);
  const [isShowFileMenu, setIsShowFileMenu] = useState<boolean>(false);
  const [editingName, setEditingName] = useState<string>(""); // 编辑中的文件名
  const [isMultiSelect, setIsMultiSelect] = useState(false); // 多选模式
  const [selectedFiles, setSelectedFiles] = useState<number[]>([]); // 已选中的文件ID
  const [isShowMask, setIsShowMask] = useState<boolean>(false);
  const [isShowDelConfirmModal, setIsShowDelConfirmModal] =
    useState<boolean>(false); // 删除确认弹窗
  const [isFolderType, setIsFolderType] = useState<boolean>(false); // 当前操作是否为文件夹

  const handleFolderClick = (id: number) => {
    setIsUploadVisible(false);
    setCurrentActiveFolder(id);
  };

  const handleUploadClick = () => {
    setIsUploadVisible(true);
    setCurrentActiveFolder(null);
  };

  //切换文件列表类型
  const handleFileListTypeChange = (type: "list" | "card") => {
    setFileListType(type);
    setIsShowFileMenu(false);
    setIsMultiSelect(false);
    setSelectedFiles([]);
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
        messageApi.success(`${info.file.name} file uploaded successfully.`);
      } else if (status === "error") {
        messageApi.error(`${info.file.name} file upload failed.`);
      }
    },
    onDrop(e) {
      console.log("Dropped files", e.dataTransfer.files);
    },
  };

  // 处理文件项点击事件
  const handleFileItemClick = (itemId: number, e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止冒泡
    setSelectedItemId(itemId);
    setIsShowFileMenu(true);
  };

  // 删除上传文件
  const handleDeleteUploadFile = (fileId: number, fileName: string) => {
    setUploadFileList((prevList) =>
      prevList.filter((item) => item.id !== fileId),
    );
    messageApi.success(`文件删除成功: ${fileName}`);
  };

  // 开始重命名
  const handleStartRename = (id: number, currentName: string) => {
    // 每次打开重命名，先清空旧值
    setEditingName("");

    const nameWithoutExt = currentName.replace(/\.[^/.]+$/, "");
    setEditingName(nameWithoutExt);

    setFileList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isReName: true } : item)),
    );
  };

  // 完成重命名
  const handleFinishRename = (itemId: number, oldName: string) => {
    let newName = oldName;

    // 生成新文件名
    if (editingName.trim()) {
      const ext = oldName.includes(".") ? "." + oldName.split(".").pop() : "";
      newName = editingName.trim() + ext;
    }

    setFileList((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, isReName: false, name: newName } : item,
      ),
    );

    // 提示
    if (editingName.trim()) {
      messageApi.success(`重命名成功: ${newName}`);
    }

    setEditingName("");
    setSelectedItemId(null);
  };

  // 处理键盘事件
  const handleKeyDown = (
    e: React.KeyboardEvent,
    itemId: number,
    oldName: string,
  ) => {
    if (e.key === "Enter") {
      handleFinishRename(itemId, oldName);
    }
  };

  // 切换文件选中状态
  const toggleFileSelect = (fileId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFiles((prev) =>
      prev.includes(fileId)
        ? prev.filter((id) => id !== fileId)
        : [...prev, fileId],
    );
  };

  const handleOpenMultiSelect = (e: React.MouseEvent, currentId: number) => {
    e.stopPropagation();
    setIsShowFileMenu(false);
    setSelectedItemId(null);
    setIsMultiSelect(true);
    setSelectedFiles([currentId]); // 直接把当前项加入选中
  };

  //取消多选
  const onCancelIsMultiSelect = () => {
    setIsMultiSelect(false);
    setSelectedFiles([]);
  };

  // 处理删除文件 - 打开删除确认弹窗
  const handleDeleteFile = () => {
    setIsShowMask(true);
    setIsFolderType(false);
    setIsShowDelConfirmModal(true);
  };

  //取消删除
  const onCancelDel = () => {
    setIsShowDelConfirmModal(false);
    setIsMultiSelect(false);
    setSelectedFiles([]);
    setSelectedItemId(null);
    setIsShowMask(false);
  };

  //确认删除
  const onConfirmDel = () => {
    setFileList((prevFileList) =>
      prevFileList.filter((file) => !selectedFiles.includes(file.id)),
    );

    messageApi.success(`成功删除 ${selectedFiles.length} 个文件`);

    setIsShowDelConfirmModal(false);
    setIsMultiSelect(false);
    setSelectedFiles([]);
    setSelectedItemId(null);
    setIsShowMask(false);
  };

  const FileMenu: React.FC<FileMenuProps> = ({ onCheck, onRename }) => {
    return (
      <div className={styles.fileMenuContainer}>
        <div className={styles.fileMenuList}>
          <div className={styles.fileMenuItem}>
            <EyeOutlined style={{ fontSize: "18px" }} />
            预览
          </div>
          <div className={styles.fileMenuItem} onClick={onCheck}>
            <CheckSquareOutlined style={{ fontSize: "18px" }} />
            多选
          </div>
          <div className={styles.fileMenuItem} onClick={onRename}>
            <EditOutlined style={{ fontSize: "18px" }} />
            重命名
          </div>
          <div className={styles.fileMenuItem}>
            <DragOutlined style={{ fontSize: "18px" }} />
            移动
          </div>
        </div>
        <div className={styles.delFileBody}>
          <DeleteOutlined style={{ fontSize: "18px" }} />
          删除
        </div>
      </div>
    );
  };

  //关闭文件悬浮菜单
  const onCloseFileMenu = () => {
    setSelectedItemId(null);
  };

  return (
    <div className={styles.fileUploadContainer}>
      {contextHolder}
      {/* 遮罩层 */}
      {isShowMask && <div className={styles.mask}></div>}
      {/* <FileMoveModal /> */}
      {/* 确认删除弹窗 */}
      {isShowDelConfirmModal && (
        <DelConfirmModal
          name={isFolderType ? "" : selectedFiles.length + "个"}
          isFolder={isFolderType}
          onCancel={onCancelDel}
          onConfirm={onConfirmDel}
        />
      )}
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
                  onClick={() => handleFileListTypeChange("card")}
                >
                  <TableOutlined />
                </div>
                <div
                  className={`${styles.typeItem} ${fileListType === "list" ? styles.typeItemActive : ""}`}
                  onClick={() => handleFileListTypeChange("list")}
                >
                  <BarsOutlined />
                </div>
              </div>
              <Button className={styles.closeBtn}>
                <CloseOutlined />
              </Button>
            </div>
          </div>
          <div className={styles.fileDetailContent} onClick={onCloseFileMenu}>
            {/* 多选操作栏 */}
            {isMultiSelect && (
              <div className={styles.fileToolBar}>
                <div className={styles.selectFileCnt}>
                  已选择 {selectedFiles.length}项
                </div>
                <div className={styles.fileToolBarList}>
                  <Button className={styles.fileMoveBtn}>移动至...</Button>
                  <Button
                    className={styles.fileDelBtn}
                    onClick={handleDeleteFile}
                  >
                    删除
                  </Button>
                  <Button
                    className={styles.fileCancelBtn}
                    onClick={onCancelIsMultiSelect}
                  >
                    取消
                  </Button>
                </div>
              </div>
            )}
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
                            <div className={styles.uploadFileAction}>
                              <div className={styles.uploadFileStatus}>
                                {item.progress === 100
                                  ? "完成"
                                  : `${item.progress}%`}
                              </div>
                              <Button
                                type="primary"
                                className={styles.delUploadFileBtn}
                                icon={<DeleteOutlined />}
                                onClick={() =>
                                  handleDeleteUploadFile(item.id, item.name)
                                }
                              />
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
                {/* 文件列表 */}
                {fileListType === "card" ? (
                  <div className={styles.fileDetailList}>
                    {fileList.map((item) => {
                      return (
                        <div
                          className={`${styles.fileDetailItem} ${selectedItemId === item.id ? styles.active : ""}`}
                          key={item.id}
                        >
                          <div className={styles.fileDetailImageBody}></div>
                          <div className={styles.fileDetailInfo}>
                            {item.isReName ? (
                              <Input
                                className={styles.fileDetailFileNameInput}
                                autoFocus
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onBlur={() =>
                                  handleFinishRename(item.id, item.name)
                                }
                                onKeyDown={(e) =>
                                  handleKeyDown(e, item.id, item.name)
                                }
                                onClick={(e) => e.stopPropagation()}
                              />
                            ) : (
                              <div className={styles.fileDetailFileName}>
                                {item.name}
                              </div>
                            )}

                            <div className={styles.fileDetailFileSize}>
                              {item.size} MB
                            </div>
                          </div>
                          <div className={styles.fileDetailActionList}>
                            <div className={styles.fileDetailActionBody}>
                              <div
                                className={styles.fileDetailActionItem}
                                onClick={(e) => handleFileItemClick(item.id, e)}
                              >
                                <MoreOutlined />
                              </div>
                            </div>
                          </div>
                          {/* 多选框 - 只有开启多选才显示 */}
                          {isMultiSelect && (
                            <div
                              className={styles.checkFileBox}
                              onClick={(e) => toggleFileSelect(item.id, e)}
                              style={{
                                backgroundColor: selectedFiles.includes(item.id)
                                  ? "#3ac1b3"
                                  : "#00000080",
                                border: selectedFiles.includes(item.id)
                                  ? "1px solid #3ac1b3"
                                  : "1px solid #99a1af",
                              }}
                            >
                              {selectedFiles.includes(item.id) && (
                                <img
                                  src={fileCheckIcon}
                                  alt="check"
                                  className={styles.checkFileIcon}
                                />
                              )}
                            </div>
                          )}
                          {isShowFileMenu && selectedItemId === item.id && (
                            <FileMenu
                              onCheck={(e) => handleOpenMultiSelect(e, item.id)}
                              onRename={() =>
                                handleStartRename(item.id, item.name)
                              }
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className={styles.fileDetailList}>
                    {fileList.map((item) => {
                      return (
                        <div
                          className={styles.fileDetailItemContianer}
                          key={item.id}
                        >
                          {isMultiSelect && (
                            <div
                              className={styles.listCheckBox}
                              onClick={(e) => toggleFileSelect(item.id, e)}
                              style={{
                                backgroundColor: selectedFiles.includes(item.id)
                                  ? "#3ac1b3"
                                  : "#00000080",
                                border: selectedFiles.includes(item.id)
                                  ? "1px solid #3ac1b3"
                                  : "1px solid #99a1af",
                              }}
                            >
                              {selectedFiles.includes(item.id) && (
                                <img
                                  src={fileCheckIcon}
                                  alt="check"
                                  className={styles.checkFileIcon}
                                />
                              )}
                            </div>
                          )}

                          <div
                            className={`${styles.fileLateralItem} ${selectedItemId === item.id ? styles.active : ""}`}
                          >
                            <div className={styles.fileLateralItemInfo}>
                              <div
                                className={styles.fileLateralImageBody}
                              ></div>
                              <div className={styles.fileLateralFileDetail}>
                                {item.isReName ? (
                                  <Input
                                    className={styles.fileDetailFileNameInput}
                                    autoFocus
                                    value={editingName}
                                    onChange={(e) =>
                                      setEditingName(e.target.value)
                                    }
                                    onBlur={() =>
                                      handleFinishRename(item.id, item.name)
                                    }
                                    onKeyDown={(e) =>
                                      handleKeyDown(e, item.id, item.name)
                                    }
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                ) : (
                                  <div className={styles.fileLateralFileName}>
                                    {item.name}
                                  </div>
                                )}
                                <div className={styles.fileLateralFileTime}>
                                  {item.date}
                                </div>
                              </div>
                            </div>
                            <div className={styles.fileLateralItemAction}>
                              <div className={styles.fileLateralItemSize}>
                                {item.size} MB
                              </div>
                              <div
                                className={styles.fileDetailActionIcon}
                                onClick={(e) => handleFileItemClick(item.id, e)}
                              >
                                <MoreOutlined />
                              </div>
                            </div>
                            {isShowFileMenu && selectedItemId === item.id && (
                              <FileMenu
                                onCheck={(e) =>
                                  handleOpenMultiSelect(e, item.id)
                                }
                                onRename={() =>
                                  handleStartRename(item.id, item.name)
                                }
                              />
                            )}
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
