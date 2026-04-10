import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Progress, Button, Input, message, Upload } from "antd";
import {
  FolderFilled,
  UploadOutlined,
  //   PlusOutlined,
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
  FolderOutlined,
  FolderAddOutlined,
  DownOutlined,
  CheckOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import type {
  FileUpLoadProps,
  UserQuotaInfo,
  FileMenuProps,
  FileItemProps,
  QuickAccessItemProps,
  FolderItemProps,
} from "@/type/fileUpload";
import type {
  UserProfile,
  FileType,
  FileSource,
  File as ApiFileType,
  TenantFile,
} from "@/api";
import DelConfirmModal from "./components/DelConfirmModal/DelConfirmModal";
import FileMoveModal from "./components/FileMoveModal/FileMoveModal";
import PreviewModal from "./components/PreviewModal/PreviewModal";
import { fileApi, tenantApi } from "@/api";
import styles from "./FileUpload.module.css";
import fileIcon from "@/assets/file_icon.png";
import activeFileIcon from "@/assets/active_file_icon.png";
import imageIcon from "@/assets/image_icon.png";
// import activeImageIcon from "@/assets/active_image_icon.png";
import videoIcon from "@/assets/video_icon.png";
// import activeVideoIcon from "@/assets/active_video_icon.png";
import documentIcon from "@/assets/document_icon.png";
// import activeDocumentIcon from "@/assets/active_document_icon.png";
import spreadsheetIcon from "@/assets/spreadsheet_icon.png";
// import activeSpreadsheetIcon from "@/assets/active_spreadsheet_icon.png";
import otherIcon from "@/assets/other_icon.png";
// import activeOtherIcon from "@/assets/active_other_icon.png";
import presentationIcon from "@/assets/presentation_icon.png";
// import activePresentationIcon from "@/assets/active_presentation_icon.png";
import codeIcon from "@/assets/code_icon.png";
// import activeCodeIcon from "@/assets/active_code_icon.png";
import uploadIcon from "@/assets/upload_icon.png";
import fileCheckIcon from "@/assets/file_check_icon.png";
import folderImg from "@/assets/folder_img.png";
import fileUploadFilterIcon from "@/assets/file_upload_filter_icon.png";

const { Dragger } = Upload;

const QUICK_ACCESS_ITEMS: Array<Omit<QuickAccessItemProps, "count">> = [
  {
    id: 0,
    name: "全部文件",
    icon: fileIcon,
    activeIcon: activeFileIcon,
    fileType: "all",
    isShowMore: false,
    children: [
      {
        id: 8,
        name: "用户上传",
        icon: fileIcon,
        source: "user_upload",
        count: 0,
      },
      { id: 9, name: "项目原型", icon: fileIcon, source: "design", count: 0 },
      {
        id: 10,
        name: "交付文件",
        icon: fileIcon,
        source: "execution",
        count: 0,
      },
    ],
  },
  //   { id: 1, name: "图片", icon: imageIcon, activeIcon: activeImageIcon, fileType: "image" },
  //   { id: 2, name: "视频", icon: videoIcon, activeIcon: activeVideoIcon, fileType: "video" },
  //   { id: 3, name: "演示", icon: presentationIcon, activeIcon: activePresentationIcon, fileType: "presentation" },
  //   { id: 4, name: "表格", icon: spreadsheetIcon, activeIcon: activeSpreadsheetIcon, fileType: "spreadsheet" },
  //   { id: 5, name: "文档", icon: documentIcon, activeIcon: activeDocumentIcon, fileType: "document" },
  //   { id: 6, name: "代码", icon: codeIcon, activeIcon: activeCodeIcon, fileType: "code" },
  //   { id: 7, name: "其他", icon: otherIcon, activeIcon: activeOtherIcon, fileType: "other" },
];

const FOLDER_ITEMS: Array<Omit<FolderItemProps, "count">> = [
  { id: 8, name: "用户上传", icon: fileIcon, source: "user_upload" },
  { id: 9, name: "项目原型", icon: fileIcon, source: "design" },
  { id: 10, name: "交付文件", icon: fileIcon, source: "execution" },
];

// ============ 类型定义 ============
interface UploadFileItem {
  id: string;
  name: string;
  size: string;
  sizeBytes: number;
  progress: number;
  file?: globalThis.File;
  fileId?: number;
  status: "uploading" | "completed" | "error";
  errorMessage?: string;
}

const FileUpload: React.FC<FileUpLoadProps> = ({ onClose }) => {
  const [messageApi, contextHolder] = message.useMessage();
  const [userInfo, setUserInfo] = useState<UserProfile | null>(null);
  // 存储用户配额信息
  const [userQuota, setUserQuota] = useState<UserQuotaInfo | null>(null);
  const [isUploadVisible, setIsUploadVisible] = useState<boolean>(true);
  const [fileListType, setFileListType] = useState<"list" | "card">("card");
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [searchParams] = useSearchParams();
  const projectIdFromUrl = searchParams.get("projectId");
  const [uploadFileList, setUploadFileList] = useState<UploadFileItem[]>([]);
  // 添加 ref 跟踪正在上传的文件
  const uploadingFileNamesRef = useRef<Set<string>>(new Set());
  const [fileList, setFileList] = useState<FileItemProps[]>([]);
  const [isShowFileMenu, setIsShowFileMenu] = useState<boolean>(false);
  const [editingName, setEditingName] = useState<string>(""); // 编辑中的文件名
  const [isMultiSelect, setIsMultiSelect] = useState<boolean>(false); // 多选模式
  const [isMultiSelectVisible, setIsMultiSelectVisible] =
    useState<boolean>(false);
  const [selectedFiles, setSelectedFiles] = useState<number[]>([]); // 已选中的文件ID
  const [isShowMask, setIsShowMask] = useState<boolean>(false);
  const [isShowDelConfirmModal, setIsShowDelConfirmModal] =
    useState<boolean>(false); // 删除确认弹窗
  const [isFolderType, setIsFolderType] = useState<boolean>(false); // 当前操作是否为文件夹
  const [isShowMoveModal, setIsShowMoveModal] = useState<boolean>(false); // 文件移动弹窗
  const [moveFolders, setMoveFolders] = useState<
    { id: number; name: string }[]
  >([]);
  //   const [showFolderMenu, setShowFolderMenu] = useState<boolean>(false); // 文件夹操作菜单
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null); // 当前点击的文件夹id
  const [newFolderId, setNewFolderId] = useState<number | null>(null); // 新增的文件夹ID
  const [previewVisible, setPreviewVisible] = useState<boolean>(false);
  const [previewFile, setPreviewFile] = useState<FileItemProps | null>(null);
  // 排序筛选菜单
  const [isShowSortMenu, setIsShowSortMenu] = useState<boolean>(false);
  const [sortType, setSortType] = useState<
    "default" | "size" | "type" | "time"
  >("default");
  //   const [editingFolderName, setEditingFolderName] = useState<string>(""); // 文件夹重命名

  //   const [isShowAddFolder, setIsAddFolder] = useState<boolean>(false); // 显示添加文件夹
  //   const [newFolderName, setNewFolderName] = useState<string>("");

  // 交付文件项目层级浏览
  const [executionProjectId, setExecutionProjectId] = useState<number | null>(
    null,
  );
  const [executionBreadcrumb, setExecutionBreadcrumb] = useState<string | null>(
    null,
  );
  // 交付文件目录浏览：当前路径 + 缓存的原始文件列表
  const [executionCurrentPath, setExecutionCurrentPath] = useState<string[]>(
    [],
  );
  const executionAllFilesRef = useRef<TenantFile[]>([]);

  // 快速访问列表（动态 count）
  const [quickAccessList, setQuickAccessList] = useState<
    Array<QuickAccessItemProps>
  >(QUICK_ACCESS_ITEMS.map((item) => ({ ...item, count: 0 })));

  const refreshFileStats = useCallback(async () => {
    try {
      const { total, counts } = await fileApi.getFileStats();
      setQuickAccessList(
        QUICK_ACCESS_ITEMS.map((item) => ({
          ...item,
          count:
            item.fileType === "all"
              ? total
              : (counts[item.fileType as keyof typeof counts] ?? 0),
        })),
      );
    } catch (error) {
      console.log("获取文件统计失败", error);
    }
  }, []);

  // 文件夹列表（动态 count）
  const [folderList, setFolderList] = useState<Array<FolderItemProps>>(
    FOLDER_ITEMS.map((item) => ({ ...item, count: 0 })),
  );

  const refreshFolderStats = useCallback(async () => {
    try {
      const [userUpload, design, execution] = await Promise.all([
        tenantApi.getFileProjectSummary("user_upload"),
        tenantApi.getFileProjectSummary("design"),
        tenantApi.getFileProjectSummary("execution"),
      ]);
      const sumCount = (items: { fileCount: number }[]) =>
        items.reduce((acc, i) => acc + i.fileCount, 0);
      setFolderList(
        FOLDER_ITEMS.map((item) => ({
          ...item,
          count:
            item.source === "user_upload"
              ? sumCount(userUpload)
              : item.source === "design"
                ? sumCount(design)
                : sumCount(execution),
        })),
      );
    } catch (error) {
      console.log("获取文件夹统计失败", error);
    }
  }, []);

  // 获取用户信息
  const getUserInfo = async () => {
    const stored = localStorage.getItem("user_profile");
    const userInfo = stored ? JSON.parse(stored) : null;
    Promise.resolve().then(() => {
      setUserInfo(userInfo);
    });
  };

  // 获取用户配额用量
  const getUserQuota = async () => {
    try {
      const res = await tenantApi.getQuota();
      // 原始字节
      const { limitBytes, usedBytes } = res.storage;
      // 转换单位
      const limitGB = (limitBytes / 1024 / 1024 / 1024).toFixed(2);
      const usedMB = (usedBytes / 1024 / 1024).toFixed(2);
      // 构造带字符串的新对象
      const quotaWithStr: UserQuotaInfo = {
        ...res,
        storage: {
          ...res.storage,
          limitBytesStr: `${limitGB} GB`,
          usedBytesStr: `${usedMB} MB`,
        },
      };
      setUserQuota(quotaWithStr);
    } catch (error) {
      console.log("获取配额失败", error);
    }
  };

  useEffect(() => {
    const init = async () => {
      getUserInfo();
      await Promise.all([
        getUserQuota(),
        refreshFileStats(),
        refreshFolderStats(),
      ]);
    };
    init();
  }, [refreshFileStats, refreshFolderStats]);

  // 点击外部关闭排序菜单
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(`.${styles.fileDetailFilterBody}`)) {
        setIsShowSortMenu(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  // 定义统一的转换函数，同时支持 File 和 TenantFile
  const transformFileList = (
    list: (ApiFileType | TenantFile)[],
  ): FileItemProps[] => {
    // 定义文件类型与图标的映射
    const fileIconMap: Record<FileType, string> = {
      image: imageIcon,
      video: videoIcon,
      document: documentIcon,
      spreadsheet: spreadsheetIcon,
      presentation: presentationIcon,
      code: codeIcon,
      other: otherIcon,
    };

    return list.map((item) => {
      // 判断是 File 类型还是 TenantFile 类型
      const isFileType = "project" in item; // File 类型有 project 字段

      if (isFileType) {
        // 处理 File 类型
        const fileItem = item as ApiFileType;
        return {
          id: fileItem.id,
          name: fileItem.name,
          size: fileItem.size,
          fileType: fileItem.fileType,
          url: fileItem.url,
          thumbnailUrl: fileItem.thumbnailUrl,
          createdAt: fileItem.createdAt,
          updatedAt: fileItem.updatedAt,
          project: fileItem.project,
          folder: fileItem.folder,
          mimeType: fileItem.mimeType,
          description: fileItem.description,
          path: fileItem.path,
          // 扩展字段
          sizeStr: formatFileSize(fileItem.size),
          isReName: false,
          isFolder: false,
          imgSrc:
            fileItem.fileType === "image" && fileItem.url
              ? fileItem.url
              : fileIconMap[fileItem.fileType] || otherIcon,
        };
      } else {
        // 处理 TenantFile 类型
        const tenantItem = item as TenantFile;
        return {
          id: tenantItem.id,
          name: tenantItem.name,
          size: tenantItem.size,
          fileType: tenantItem.fileType,
          url: tenantItem.url,
          thumbnailUrl: tenantItem.thumbnailUrl,
          createdAt: tenantItem.createdAt,
          updatedAt: tenantItem.updatedAt,
          // ApiFileType 类型必需但 TenantFile 没有的字段，设置默认值
          project: 0,
          folder: null,
          mimeType: tenantItem.mime_type,
          description: "",
          path: tenantItem.path,
          // 扩展字段
          sizeStr: formatFileSize(tenantItem.size),
          isReName: false,
          isFolder: false,
          imgSrc: fileIconMap[tenantItem.fileType] || otherIcon,
        };
      }
    });
  };

  const getQuickAccessFile = async (id: number, fileType: FileType | null) => {
    try {
      let res = [];
      if (fileType) {
        res = await fileApi.getFiles({ fileType });
      } else {
        res = await fileApi.getFiles();
      }
      const list = transformFileList(res);
      setFileList(list);
      setCurrentFolderId(id);
      setIsUploadVisible(false);
    } catch (error) {
      console.log("获取文件列表失败", error);
      messageApi.error("获取文件列表失败");
    }
  };

  // 根据当前路径，从缓存文件列表构建当前层级的文件夹和文件视图
  const buildDirectoryView = (
    allFiles: TenantFile[],
    currentPath: string[],
  ): FileItemProps[] => {
    const prefix = currentPath.length > 0 ? currentPath.join("/") + "/" : "";
    const fileIconMap: Record<FileType, string> = {
      image: imageIcon,
      video: videoIcon,
      document: documentIcon,
      spreadsheet: spreadsheetIcon,
      presentation: presentationIcon,
      code: codeIcon,
      other: otherIcon,
    };

    const subFolders = new Map<string, { count: number; totalSize: number }>();
    const currentFiles: FileItemProps[] = [];

    for (const file of allFiles) {
      const filePath = file.filePath || file.path || file.name;
      if (!filePath.startsWith(prefix) && prefix) continue;

      const remaining = prefix ? filePath.slice(prefix.length) : filePath;
      const parts = remaining.split("/").filter(Boolean);

      if (parts.length <= 1) {
        // 当前层级的文件
        currentFiles.push({
          id: file.id as number,
          project: file.projectId ?? 0,
          folder: null,
          name: parts[0] || file.name,
          fileType: file.fileType,
          size: file.size,
          mimeType: file.mime_type,
          url: file.url,
          thumbnailUrl: file.thumbnailUrl,
          description: "",
          path: filePath,
          createdAt: file.createdAt,
          updatedAt: file.updatedAt,
          sizeStr: formatFileSize(file.size),
          isReName: false,
          isFolder: false,
          imgSrc: fileIconMap[file.fileType] || otherIcon,
        });
      } else {
        // 子文件夹
        const folderName = parts[0];
        const entry = subFolders.get(folderName);
        if (entry) {
          entry.count++;
          entry.totalSize += file.size || 0;
        } else {
          subFolders.set(folderName, { count: 1, totalSize: file.size || 0 });
        }
      }
    }

    // 虚拟文件夹排在前面
    const folderItems: FileItemProps[] = Array.from(subFolders.entries()).map(
      ([name, info], idx) => ({
        id: -(idx + 1),
        project: 0,
        folder: null,
        name,
        fileType: "other" as FileType,
        size: info.totalSize,
        mimeType: "",
        url: "",
        thumbnailUrl: "",
        description: "",
        path: prefix + name,
        createdAt: "",
        updatedAt: "",
        sizeStr: `${info.count} 个文件`,
        isReName: false,
        isFolder: true,
        fileCount: info.count,
      }),
    );

    return [...folderItems, ...currentFiles];
  };

  // 通用：用分组统计接口生成项目文件夹列表
  const buildProjectFolderList = (
    summary: {
      projectId: number;
      projectName: string;
      fileCount: number;
      totalSize: number;
    }[],
  ): FileItemProps[] =>
    summary.map((item) => ({
      id: item.projectId,
      project: item.projectId,
      folder: null,
      name: item.projectName,
      fileType: "other" as FileType,
      size: item.totalSize,
      mimeType: "",
      url: "",
      thumbnailUrl: "",
      description: "",
      path: "",
      createdAt: "",
      updatedAt: "",
      sizeStr: `${item.fileCount} 个文件`,
      imgSrc: undefined,
      isReName: false,
      isFolder: true,
      projectId: item.projectId,
      projectName: item.projectName,
      fileCount: item.fileCount,
    }));

  const getTenantFile = async (
    id: number,
    source: FileSource,
    projectId?: number,
  ) => {
    try {
      if ((source === "execution" || source === "design") && !projectId) {
        // 交付文件 / 项目原型：用分组统计接口获取项目列表
        const summary = await tenantApi.getFileProjectSummary(source);
        const folders = buildProjectFolderList(summary);
        setFileList(folders);
        setExecutionProjectId(null);
        setExecutionBreadcrumb(null);
        setExecutionCurrentPath([]);
        executionAllFilesRef.current = [];
      } else if ((source === "execution" || source === "design") && projectId) {
        // 项目子级：获取该项目全部文件（后端跳过分页），按目录层级展示
        const res = await tenantApi.getQuotaFiles({
          source,
          project: projectId,
        });
        executionAllFilesRef.current = res;
        setExecutionCurrentPath([]);
        const items = buildDirectoryView(res, []);
        setFileList(items);
      } else {
        // 用户上传：平铺展示
        const filters: { source: FileSource; project?: number } = { source };
        if (projectId) filters.project = projectId;
        const res = await tenantApi.getQuotaFiles(filters);
        const list = transformFileList(res);
        setFileList(list);
      }
      setCurrentFolderId(id);
      setIsUploadVisible(false);
    } catch (error) {
      console.log("获取文件列表失败", error);
      messageApi.error("获取文件列表失败");
    }
  };

  // 点击交付文件中的项目文件夹
  const handleExecutionProjectClick = async (item: FileItemProps) => {
    if (item.isFolder && item.projectId) {
      setExecutionProjectId(item.projectId);
      setExecutionBreadcrumb(item.projectName || "未知项目");
      setExecutionCurrentPath([]);
      const folder = folderList.find((f) => f.id === currentFolderId);
      const source = folder?.source || "execution";
      await getTenantFile(currentFolderId ?? 10, source, item.projectId);
    }
  };

  // 点击目录层级中的文件夹
  const handleDirectoryFolderClick = (item: FileItemProps) => {
    if (!item.isFolder) return;
    const newPath = [...executionCurrentPath, item.name];
    setExecutionCurrentPath(newPath);
    const items = buildDirectoryView(executionAllFilesRef.current, newPath);
    setFileList(items);
  };

  // 面包屑导航：返回交付文件项目列表
  const handleExecutionBack = async () => {
    setExecutionProjectId(null);
    setExecutionBreadcrumb(null);
    setExecutionCurrentPath([]);
    executionAllFilesRef.current = [];
    // 根据当前文件夹返回对应的来源
    const folder = folderList.find((f) => f.id === currentFolderId);
    const source = folder?.source || "execution";
    await getTenantFile(currentFolderId ?? 10, source);
  };

  // 面包屑导航：跳转到指定路径层级
  const handleBreadcrumbNavigate = (pathIndex: number) => {
    if (pathIndex < 0) {
      // 返回项目根目录
      setExecutionCurrentPath([]);
      const items = buildDirectoryView(executionAllFilesRef.current, []);
      setFileList(items);
    } else {
      const newPath = executionCurrentPath.slice(0, pathIndex + 1);
      setExecutionCurrentPath(newPath);
      const items = buildDirectoryView(executionAllFilesRef.current, newPath);
      setFileList(items);
    }
  };

  const handleFolderClick = async (
    id: number,
    fileType?: FileType | null | "all",
    source?: FileSource,
  ) => {
    // 点击全部文件时，自动展开子元素
    if (fileType === "all") {
      setQuickAccessList((prev) =>
        prev.map((q) => (q.id === id ? { ...q, isShowMore: true } : q)),
      );
      getQuickAccessFile(id, null);
    } else if (fileType) {
      getQuickAccessFile(id, fileType);
    }
    if (source) {
      // 切换到其他文件夹时重置交付文件状态
      setExecutionProjectId(null);
      setExecutionBreadcrumb(null);
      setExecutionCurrentPath([]);
      executionAllFilesRef.current = [];
      getTenantFile(id, source);
    }
  };

  const handleUploadClick = () => {
    setIsUploadVisible(true);
    setCurrentFolderId(null);
  };

  //切换文件列表类型
  const handleFileListTypeChange = (type: "list" | "card") => {
    if (isUploadVisible) {
      messageApi.warning("上传文件下无法切换文件列表类型");
      return;
    }
    setFileListType(type);
    setIsShowFileMenu(false);
    setIsMultiSelect(false);
    setSelectedFiles([]);
  };

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // 更新文件进度
  const updateFileProgress = (fileId: string, progress: number) => {
    setUploadFileList((prev) =>
      prev.map((item) => (item.id === fileId ? { ...item, progress } : item)),
    );
  };

  // 更新文件状态
  const updateFileStatus = (
    fileId: string,
    status: "uploading" | "completed" | "error",
    progress: number,
    backendFileId?: number,
    errorMessage?: string,
  ) => {
    setUploadFileList((prev) =>
      prev.map((item) =>
        item.id === fileId
          ? {
              ...item,
              status,
              progress,
              fileId: backendFileId || item.fileId,
              errorMessage,
            }
          : item,
      ),
    );
  };

  // 处理文件上传
  const handleFileUpload = useCallback(
    async (file: File) => {
      // 检查是否正在上传
      if (uploadingFileNamesRef.current.has(file.name)) {
        // messageApi.warning(`文件 ${file.name} 正在上传中，请勿重复添加`);
        return;
      }

      // 检查是否已存在相同文件正在上传（从列表中检查）
      const existingFile = uploadFileList.find(
        (item) => item.name === file.name && item.status === "uploading",
      );
      if (existingFile) {
        messageApi.warning(`文件 ${file.name} 正在上传中`);
        return;
      }

      // 添加到上传中集合
      uploadingFileNamesRef.current.add(file.name);

      // 创建文件项
      const fileItemId = `${Date.now()}-${Math.random()}`;
      const newFileItem: UploadFileItem = {
        id: fileItemId,
        name: file.name,
        size: formatFileSize(file.size),
        sizeBytes: file.size,
        progress: 0,
        file,
        status: "uploading",
      };

      setUploadFileList((prev) => [...prev, newFileItem]);

      try {
        // 使用 fileApi.uploadFile - 内部自动处理分片上传
        const uploadedFile = await fileApi.uploadFile(
          file,
          (percent: number) => {
            updateFileProgress(fileItemId, percent);
          },
        );

        // 上传成功
        updateFileStatus(fileItemId, "completed", 100, uploadedFile.id);
        messageApi.success(`${file.name} 上传成功`);

        // 如果有 projectId，关联文件到项目
        if (projectIdFromUrl && uploadedFile.id) {
          try {
            await fileApi.updateFile(uploadedFile.id, {
              projectId: parseInt(projectIdFromUrl),
            });
          } catch (err) {
            console.warn("Failed to associate file with project:", err);
          }
        }

        // 刷新当前文件列表和配额
        if (currentFolderId !== null) {
          await refreshCurrentFileList();
        }
        getUserQuota();
      } catch (error) {
        console.error("Upload failed:", error);
        const errorMessage =
          error instanceof Error ? error.message : "上传失败";
        updateFileStatus(fileItemId, "error", 0, undefined, errorMessage);
        messageApi.error(`${file.name} 上传失败: ${errorMessage}`);
      } finally {
        // 无论成功还是失败，都从集合中移除
        uploadingFileNamesRef.current.delete(file.name);
      }
    },
    [uploadFileList, projectIdFromUrl, currentFolderId, messageApi],
  );

  // 刷新当前文件列表（根据当前选中的文件夹）
  const refreshCurrentFileList = async () => {
    // 始终刷新统计
    refreshFileStats();
    refreshFolderStats();

    if (currentFolderId === null) return;

    const currentQuickAccess = quickAccessList.find(
      (item) => item.id === currentFolderId,
    );
    const currentFolder = folderList.find(
      (item) => item.id === currentFolderId,
    );

    if (currentQuickAccess) {
      if (currentQuickAccess.fileType === "all") {
        await getQuickAccessFile(currentFolderId, null);
      } else if (currentQuickAccess.fileType) {
        await getQuickAccessFile(currentFolderId, currentQuickAccess.fileType);
      }
    } else if (currentFolder?.source) {
      await getTenantFile(
        currentFolderId,
        currentFolder.source,
        currentFolder.source === "execution"
          ? (executionProjectId ?? undefined)
          : undefined,
      );
    }
  };

  // 删除/取消上传
  const handleDeleteUploadFile = (fileId: string, fileName: string) => {
    // 从上传中集合移除
    uploadingFileNamesRef.current.delete(fileName);
    setUploadFileList((prev) => prev.filter((item) => item.id !== fileId));
    messageApi.success(`已删除: ${fileName}`);
  };

  const draggerProps: UploadProps = useMemo(
    () => ({
      name: "file",
      multiple: true,
      showUploadList: false,
      accept: ".jpg,.jpeg,.png,.gif,.mp4,.pdf,.psd,.ai,.doc,.docx,.ppt,.pptx",
      customRequest: async ({ file, onSuccess, onError }) => {
        const uploadFile = file as File;

        // 文件大小校验（2GB）
        const maxSize = 2 * 1024 * 1024 * 1024;
        if (uploadFile.size > maxSize) {
          messageApi.error(`文件 ${uploadFile.name} 超过 2GB 限制`);
          onError?.(new Error("文件过大"));
          return;
        }

        try {
          await handleFileUpload(uploadFile);
          onSuccess?.({});
        } catch (error) {
          onError?.(error as Error);
        }
      },
      onDrop(e) {
        const files = Array.from(e.dataTransfer.files);
        const maxBatchSize = 10;
        if (files.length > maxBatchSize) {
          messageApi.warning(`一次最多上传 ${maxBatchSize} 个文件`);
          return;
        }
        // 使用 setTimeout 避免阻塞
        setTimeout(() => {
          files.forEach((file) => handleFileUpload(file));
        }, 0);
      },
    }),
    [handleFileUpload, messageApi],
  );

  // 获取上传统计
  const getUploadStats = () => {
    const total = uploadFileList.length;
    const completed = uploadFileList.filter(
      (item) => item.status === "completed",
    ).length;
    const uploading = uploadFileList.filter(
      (item) => item.status === "uploading",
    ).length;
    const failed = uploadFileList.filter(
      (item) => item.status === "error",
    ).length;
    return { total, completed, uploading, failed };
  };

  const { total, completed, failed } = getUploadStats();

  // 处理文件项点击事件
  const handleFileItemClick = (item: FileItemProps, e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止冒泡

    // 如果是用户上传文件夹（id === 8）且是文件（不是文件夹），显示菜单
    if (currentFolderId === 8 && !item.isFolder) {
      setIsShowFileMenu(true);
      setSelectedItemId(item.id);
      setSelectedFiles([item.id]);
      return;
    }

    // 如果是文件，打开预览弹窗或下载
    if (!item.isFolder) {
      const ext = item.name.split(".").pop()?.toLowerCase();
      // 设计原型文件可预览（通过 session ID 获取设计状态）
      const designExts = ["epgz", "pen"];
      if (ext && designExts.includes(ext)) {
        setPreviewFile(item);
        setPreviewVisible(true);
        return;
      }
      if (!item.url) {
        messageApi.warning("该文件无法预览");
        return;
      }
      // 不可内联预览的文件类型直接下载
      const downloadOnlyExts = ["zip", "rar", "7z", "tar", "gz"];
      if (ext && downloadOnlyExts.includes(ext)) {
        window.open(item.url, "_blank");
        return;
      }
      setPreviewFile(item);
      setPreviewVisible(true);
    }
  };

  // 新建文件夹
  const addFolder = () => {
    const newId = Date.now(); // 临时ID
    const newItem: FileItemProps = {
      id: newId,
      project: fileList[0]?.project ?? 0,
      folder: null,
      name: "", // 空名称，触发重命名输入框
      fileType: "other",
      size: 0,
      mimeType: "",
      url: "",
      thumbnailUrl: "",
      description: "",
      path: currentFolderId ? `/${currentFolderId}` : "/",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sizeStr: "0B",
      imgSrc: folderImg,
      isReName: true, // 自动进入编辑状态
      isFolder: true,
    };

    setFileList([newItem, ...fileList]);
    setNewFolderId(newId);
    setEditingName(""); // 清空编辑名称
  };

  //新建文件夹
  const handleAddFolder = async (itemId: number) => {
    try {
      // 调用创建文件夹接口
      const res = await fileApi.createFolder({
        name: editingName.trim(),
        parentId: 0,
        // projectId: 0,
      });
      console.log("handleAddFolder res", res);
      // 更新文件列表，用真实数据替换临时数据
      setFileList((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                id: res.id, // 使用后端返回的真实ID
                name: editingName.trim(),
                isReName: false,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      );

      messageApi.success(`创建文件夹成功: ${editingName.trim()}`);
      setNewFolderId(null);
      setEditingName("");
      setSelectedItemId(null);

      await refreshCurrentFileList();
    } catch (error) {
      console.error("创建文件夹失败:", error);
      messageApi.error("创建文件夹失败");
      // 移除临时文件夹
      setFileList((prev) => prev.filter((item) => item.id !== itemId));
      setNewFolderId(null);
      setEditingName("");
    }
  };

  // 开始重命名
  const handleStartRename = (id: number, currentName: string) => {
    if (fileList.length === 0) {
      return;
    }
    setIsShowFileMenu(false);
    // 每次打开重命名，先清空旧值
    setEditingName("");

    const nameWithoutExt = currentName.replace(/\.[^/.]+$/, "");
    setEditingName(nameWithoutExt);

    setFileList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isReName: true } : item)),
    );
  };

  // 完成重命名
  const handleFinishRename = async (itemId: number, oldName: string) => {
    const targetFile = fileList.find((item) => item.id === itemId);

    if (!targetFile) return;

    // 如果是新建的文件夹（还没有实际创建）
    if (
      targetFile.isFolder &&
      targetFile.name === "" &&
      newFolderId === itemId
    ) {
      if (!editingName.trim()) {
        messageApi.error("请输入文件夹名称");
        // 移除临时文件夹
        setFileList((prev) => prev.filter((item) => item.id !== itemId));
        setNewFolderId(null);
        setEditingName("");
        return;
      }
      handleAddFolder(itemId);
      return;
    }

    if (selectedItemId && editingName) {
      try {
        const res = await fileApi.renameFile(selectedItemId, editingName);
        console.log("重命名成功:", res);
        let newName = oldName;

        // 生成新文件名
        if (editingName.trim()) {
          const ext = oldName.includes(".")
            ? "." + oldName.split(".").pop()
            : "";
          newName = editingName.trim() + ext;
        }

        setFileList((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? { ...item, isReName: false, name: newName }
              : item,
          ),
        );

        // 提示
        if (editingName.trim()) {
          messageApi.success(`重命名成功: ${newName}`);
        }
        setEditingName("");
        setSelectedItemId(null);
      } catch {
        messageApi.error("重命名失败");
      }
    }
  };

  // 处理键盘事件
  const handleKeyDown = (
    e: React.KeyboardEvent,
    itemId: number,
    oldName: string,
  ) => {
    if (e.key === "Enter") {
      handleFinishRename(itemId, oldName);
    } else if (e.key === "Escape") {
      setEditingName(oldName);
      setFileList((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, isReName: false } : item,
        ),
      );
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

  const handleOpenMultiSelect = (currentId: number) => {
    // e.stopPropagation();
    setIsMultiSelectVisible(true);
    setIsShowFileMenu(false);
    setSelectedItemId(null);
    setSelectedFiles([currentId]); // 直接把当前项加入选中
    setTimeout(() => {
      setIsMultiSelect(true);
    }, 250); // 动画时长
  };

  //取消多选
  const onCancelIsMultiSelect = () => {
    setIsMultiSelectVisible(false); // 先播放消失动画
    setTimeout(() => {
      setIsMultiSelect(false);
      setSelectedFiles([]);
    }, 250); // 动画时长
  };

  // 处理删除文件 - 打开删除确认弹窗
  const handleDeleteFile = () => {
    setIsShowFileMenu(false);
    setIsShowMask(true);
    setIsFolderType(false);
    setIsShowDelConfirmModal(true);
  };

  //取消删除
  const onCancelDel = () => {
    setIsShowDelConfirmModal(false);
    // setIsMultiSelect(false);
    // setSelectedFiles([]);
    setSelectedItemId(null);
    setIsShowMask(false);
    // setShowFolderMenu(false);
  };

  const onConfirmDelFile = async () => {
    if (selectedFiles.length === 0) {
      messageApi.warning("请选择要删除的文件");
      return;
    }

    let successCount = 0;
    let failCount = 0;

    for (const id of selectedFiles) {
      try {
        await fileApi.deleteFile(id);
        successCount++;
        // console.log(`文件 ${id} 删除成功`);
      } catch (error) {
        failCount++;
        console.error(`文件 ${id} 删除失败:`, error);
      }
    }

    // 更新文件列表，移除所有成功删除的文件
    if (successCount > 0) {
      setFileList((prevFileList) =>
        prevFileList.filter((file) => !selectedFiles.includes(file.id)),
      );
    }

    // 显示删除结果
    if (failCount === 0) {
      messageApi.success(`成功删除 ${successCount} 个文件`);
    } else {
      messageApi.warning(
        `删除完成：成功 ${successCount} 个，失败 ${failCount} 个`,
      );
    }

    // 关闭弹窗并清空选中状态
    setIsShowDelConfirmModal(false);
    setIsMultiSelect(false);
    setSelectedFiles([]);
    setSelectedItemId(null);
    setIsShowMask(false);
  };

  //确认删除
  const onConfirmDel = () => {
    if (isFolderType && currentFolderId !== null) {
      // 重置选中状态
      setCurrentFolderId(null);
    } else {
      // --- 删除文件逻辑 ---
      onConfirmDelFile();
    }
  };

  // 全选
  const handelFileAllSelect = () => {
    if (selectedFiles.length === fileList.length) {
      setSelectedFiles([]);
    } else {
      setSelectedFiles(fileList.map((file) => file.id));
    }
  };

  //文件移动
  const onFileMove = async () => {
    try {
      const res = await fileApi.getFolders();
      setMoveFolders(res.map((f) => ({ id: f.id, name: f.name })));
    } catch {
      messageApi.error("获取文件夹列表失败");
      return;
    }
    setIsShowFileMenu(false);
    setIsShowMask(true);
    setIsShowMoveModal(true);
  };

  // 确认移动
  const onFileMoveConfirm = async (folderId: number | null) => {
    let successCount = 0;
    let failCount = 0;
    for (const id of selectedFiles) {
      try {
        await fileApi.moveFile(id, folderId);
        successCount++;
      } catch {
        failCount++;
      }
    }
    if (failCount === 0) {
      messageApi.success(`成功移动 ${successCount} 个文件`);
    } else {
      messageApi.warning(
        `移动完成：成功 ${successCount} 个，失败 ${failCount} 个`,
      );
    }
    setIsShowMask(false);
    setIsShowMoveModal(false);
    setSelectedFiles([]);
    setSelectedItemId(null);
    await refreshCurrentFileList();
  };

  //取消移动
  const onFileMoveCancel = () => {
    setIsShowMask(false);
    setIsShowMoveModal(false);
    setSelectedFiles([]);
    setSelectedItemId(null);
  };

  // 打开文件夹更多菜单
  // const handleOpenFolderMenu = (id: number, e: React.MouseEvent) => {
  //   e.stopPropagation();
  //   setCurrentFolderId(id);
  //   // setShowFolderMenu(true);
  // };

  // 搜索文件
  const onSearchFile = async (keywords: string) => {
    const key = keywords.trim();

    if (!key) {
      refreshCurrentFileList();
      return;
    }

    try {
      const currentQuickAccess = quickAccessList.find(
        (item) => item.id === currentFolderId,
      );
      const currentFolder = folderList.find(
        (item) => item.id === currentFolderId,
      );

      // 构建对象参数
      const params: Record<string, unknown> = { name: key };

      // 2. 快速访问分类 → 带 fileType
      if (currentQuickAccess) {
        const fileType = currentQuickAccess.fileType;
        if (fileType && fileType !== "all") {
          params.fileType = fileType;
        }
      }
      // 3. 文件夹分类 → 带 source
      else if (currentFolder?.source) {
        params.source = currentFolder.source;
      }

      // 5. 调用接口
      const res = await fileApi.searchFiles(params);
      const list = transformFileList(res);
      setFileList(list);

      messageApi.success(`找到 ${list.length} 个结果`);
    } catch (error) {
      console.error("搜索失败", error);
      messageApi.error("搜索失败");
    }
  };

  // 关闭文件夹菜单
  //   const handleCloseFolderMenu = () => {
  //     setShowFolderMenu(false);
  //   };

  // 打开文件夹删除确认框
  //   const handleOpenFolderDeleteModal = () => {
  //     setIsFolderType(true); // 标记是文件夹
  //     setIsShowDelConfirmModal(true);
  //     setIsShowMask(true);
  //   };

  //文件夹重命名
  //   const handleRenameFolder = (folderId: number, folderName: string) => {
  //     setEditingFolderName(folderName);
  //     setFolderList((prev) =>
  //       prev.map((item) =>
  //         item.id === folderId ? { ...item, isReName: true } : item,
  //       ),
  //     );
  //   };

  // 完成文件夹重命名
  //   const handleFinishFolderRename = () => {
  //     setFolderList((prev) =>
  //       prev.map((folder) =>
  //         folder.id === currentFolderId
  //           ? { ...folder, isReName: false, name: editingFolderName.trim() }
  //           : folder,
  //       ),
  //     );
  //     messageApi.success("文件夹重命名成功");
  //   };

  // 键盘回车确认重命名
  //   const handleFolderRenameKeyDown = (e: React.KeyboardEvent) => {
  //     if (e.key === "Enter") handleFinishFolderRename();
  //   };

  //关闭文件悬浮菜单
  const onCloseFileMenu = () => {
    // handleCloseFolderMenu();
    setIsShowFileMenu(false);
  };

  //新建文件夹
  //   const handleNewFolder = () => {
  //     setIsAddFolder(true);
  //   };

  //   const onConfirmAddFolder = () => {
  //     if (!newFolderName.trim()) {
  //       messageApi.error("请输入文件夹名称");
  //       return;
  //     }

  //     const maxId = folderList.reduce((max, item) => Math.max(max, item.id), 5);

  //     // 新增文件夹
  //     const newFolder = {
  //       id: maxId + 1,
  //       name: newFolderName.trim(),
  //       count: 0,
  //       icon: fileIcon,
  //       isReName: false,
  //     };

  //     setFolderList((prev) => [...prev, newFolder]);
  //     messageApi.success("新建文件夹成功");

  //     // 关闭输入框
  //     setIsAddFolder(false);
  //     setNewFolderName("");
  //   };

  const FileMenu: React.FC<FileMenuProps> = ({
    onPreview,
    onCheck,
    onRename,
    onMove,
    onDelete,
  }) => {
    return (
      <div className={styles.fileMenuContainer}>
        <div className={styles.fileMenuList}>
          <div className={styles.fileMenuItem} onClick={onPreview}>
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
          <div className={styles.fileMenuItem} onClick={onMove}>
            <DragOutlined style={{ fontSize: "18px" }} />
            移动
          </div>
        </div>
        <div className={styles.delFileBody} onClick={onDelete}>
          <DeleteOutlined style={{ fontSize: "18px" }} />
          删除
        </div>
      </div>
    );
  };

  return (
    <>
      <div className={styles.parentMask}></div>
      <div className={styles.fileUploadContainer}>
        {contextHolder}

        {/* 遮罩层 */}
        {isShowMask && <div className={styles.mask}></div>}
        {isShowMoveModal && (
          <FileMoveModal
            onClose={onFileMoveCancel}
            onConfirm={onFileMoveConfirm}
            fileCount={selectedFiles.length}
            folders={moveFolders}
          />
        )}
        {/* 确认删除弹窗 */}
        {isShowDelConfirmModal && (
          <DelConfirmModal
            name={
              isFolderType
                ? folderList.find((f) => f.id === currentFolderId)?.name || ""
                : isMultiSelect
                  ? selectedFiles.length + "个"
                  : fileList.find((f) => f.id === selectedItemId)?.name || ""
            }
            isFolder={isFolderType}
            onCancel={onCancelDel}
            onConfirm={onConfirmDel}
          />
        )}

        {/* 预览弹窗 */}
        <PreviewModal
          visible={previewVisible}
          onClose={() => {
            setPreviewVisible(false);
            setPreviewFile(null);
          }}
          file={previewFile}
        />
        <div className={styles.fileUploadBody}>
          <div className={styles.fileUploadSideBody}>
            <div className={styles.userInfo}>
              <div className={styles.userSpace}>
                <div className={styles.userImage}>
                  <FolderFilled />
                </div>
                <div className={styles.userSpaceDetail}>
                  <div className={styles.userName}>
                    {userInfo?.nickname || "我的"}的空间
                  </div>
                  <div className={styles.userSpaceSize}>
                    {userQuota?.storage.usedBytesStr} /{" "}
                    {userQuota?.storage.limitBytesStr}
                  </div>
                </div>
              </div>
              <div className={styles.userSpaceProgress}>
                <Progress
                  percent={
                    userQuota?.storage?.usedBytes &&
                    userQuota?.storage?.limitBytes
                      ? Math.min(
                          (userQuota.storage.usedBytes /
                            userQuota.storage.limitBytes) *
                            100,
                          100,
                        )
                      : 0
                  }
                  showInfo={false}
                  strokeColor="var(--v-file-upload-main-color)"
                  trailColor="var( --v-file-upload-user-space-progress-trail-color)"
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
                {/* <div className={styles.fileItemTitle}>快速访问</div> */}
                <div className={styles.fileItemContent}>
                  {quickAccessList.map((item, index) => {
                    return (
                      <div key={index}>
                        {/* 父级项 */}
                        <div className={styles.folderItemContainer}>
                          <div
                            className={`${styles.folderItemArrow} ${!item.isShowMore ? styles.folderItemArrowRotated : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setQuickAccessList((prev) =>
                                prev.map((q, i) =>
                                  i === index
                                    ? { ...q, isShowMore: !q.isShowMore }
                                    : q,
                                ),
                              );
                            }}
                          >
                            <DownOutlined />
                          </div>
                          <div
                            className={`${styles.folderItem} ${currentFolderId === item.id ? styles.folderItemActive : ""}`}
                            onClick={() =>
                              handleFolderClick(item.id, item.fileType)
                            }
                          >
                            <div
                              className={styles.folderNameBody}
                              style={{
                                color:
                                  currentFolderId === item.id
                                    ? "var(--v-file-upload-main-color)"
                                    : "var(--v-file-upload-folder-name-text-color)",
                              }}
                            >
                              <img
                                src={
                                  currentFolderId === item.id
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
                                  currentFolderId === item.id
                                    ? "var(--v-file-upload-main-color)"
                                    : "var(--v-file-upload-folder-count-text-color)",
                                backgroundColor:
                                  currentFolderId === item.id
                                    ? "var(--v-file-upload-folder-count-active-bg-color)"
                                    : "var(--v-file-upload-folder-count-bg-color)",
                              }}
                            >
                              {item.count}
                            </div>
                          </div>
                        </div>
                        {/* 子级项（带缩进） */}
                        {item.children && item.children.length > 0 && (
                          <div
                            className={`${styles.folderChildrenList} ${item.isShowMore ? styles.folderChildrenExpanded : styles.folderChildrenCollapsed}`}
                          >
                            {item.children.map((child, childIndex) => (
                              <div
                                className={`${styles.folderItem} ${currentFolderId === child.id ? styles.folderItemActive : ""}`}
                                key={`${index}-${childIndex}`}
                                onClick={() =>
                                  handleFolderClick(
                                    child.id,
                                    null,
                                    child.source,
                                  )
                                }
                              >
                                <div
                                  className={styles.folderNameBody}
                                  style={{
                                    color:
                                      currentFolderId === child.id
                                        ? "var(--v-file-upload-main-color)"
                                        : "var(--v-file-upload-folder-name-text-color)",
                                  }}
                                >
                                  <img
                                    src={
                                      currentFolderId === child.id
                                        ? activeFileIcon
                                        : child.icon
                                    }
                                    alt="file"
                                    className={styles.itemIcon}
                                  />
                                  {child.name}
                                </div>
                                <div
                                  className={styles.folderCount}
                                  style={{
                                    color:
                                      currentFolderId === child.id
                                        ? "var(--v-file-upload-main-color)"
                                        : "var(--v-file-upload-folder-count-text-color)",
                                    backgroundColor:
                                      currentFolderId === child.id
                                        ? "var(--v-file-upload-folder-count-active-bg-color)"
                                        : "var(--v-file-upload-folder-count-bg-color)",
                                  }}
                                >
                                  {child.count}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              {/* <div className={styles.fileItem}>
                <div className={styles.fileItemTitle}>文件夹</div>
                <div className={styles.fileItemContent}>
                  {folderList.map((item, index) => {
                    return (
                      <div
                        className={`${styles.folderItem} ${currentFolderId === item.id ? styles.folderItemActive : ""}`}
                        key={index}
                        onClick={() =>
                          handleFolderClick(item.id, null, item.source)
                        }
                      >
                        <div
                          className={styles.folderNameBody}
                          style={{
                            color:
                              currentFolderId === item.id
                                ? "var(--v-file-upload-main-color)"
                                : "var(--v-file-upload-folder-name-text-color)",
                          }}
                        >
                          <img
                            src={
                              currentFolderId === item.id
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
                              currentFolderId === item.id
                                ? "var(--v-file-upload-main-color)"
                                : "var(--v-file-upload-folder-count-text-color)",
                            backgroundColor:
                              currentFolderId === item.id
                                ? "var(--v-file-upload-folder-count-active-bg-color)"
                                : "var(--v-file-upload-folder-count-bg-color)",
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenFolderMenu(item.id, e);
                          }}
                        >
                          <span className={styles.folderCountText}>
                            {item.count}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div> */}
            </div>
          </div>
          <div className={styles.fileUploadDetailBody}>
            <div className={styles.fileUploadDetailHeader}>
              <Input
                disabled={isUploadVisible}
                placeholder="搜索文件"
                className={styles.fileInputBody}
                prefix={
                  <SearchOutlined
                    style={{
                      color: "var(--v-file-upload-file-input-body-text-color)",
                      fontSize: 20,
                    }}
                  />
                }
                onPressEnter={(e) => {
                  const value = (e.target as HTMLInputElement).value;
                  onSearchFile(value);
                }}
                allowClear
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
                <Button className={styles.closeBtn} onClick={onClose}>
                  <CloseOutlined />
                </Button>
              </div>
            </div>
            <div className={styles.fileDetailContent} onClick={onCloseFileMenu}>
              {/* 交付文件面包屑导航 */}
              {(currentFolderId === 9 || currentFolderId === 10) &&
                executionBreadcrumb && (
                  <div className={styles.breadcrumb}>
                    <span
                      className={styles.breadcrumbLink}
                      onClick={handleExecutionBack}
                    >
                      {currentFolderId === 9 ? "项目原型" : "交付文件"}
                    </span>
                    <span className={styles.breadcrumbSeparator}>/</span>
                    <span
                      className={
                        executionCurrentPath.length > 0
                          ? styles.breadcrumbLink
                          : styles.breadcrumbCurrent
                      }
                      onClick={
                        executionCurrentPath.length > 0
                          ? () => handleBreadcrumbNavigate(-1)
                          : undefined
                      }
                    >
                      {executionBreadcrumb}
                    </span>
                    {executionCurrentPath.map((segment, idx) => (
                      <span key={idx}>
                        <span className={styles.breadcrumbSeparator}>/</span>
                        <span
                          className={
                            idx < executionCurrentPath.length - 1
                              ? styles.breadcrumbLink
                              : styles.breadcrumbCurrent
                          }
                          onClick={
                            idx < executionCurrentPath.length - 1
                              ? () => handleBreadcrumbNavigate(idx)
                              : undefined
                          }
                        >
                          {segment}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              {/* 多选操作栏 */}
              {isMultiSelect && (
                <div
                  className={`${styles.fileToolBar} ${
                    isMultiSelectVisible ? styles.show : styles.hide
                  }`}
                >
                  <div className={styles.selectFileCnt}>
                    已选择 {selectedFiles.length}项
                  </div>
                  <div className={styles.fileToolBarList}>
                    <Button className={styles.fileMoveBtn} onClick={onFileMove}>
                      移动至...
                    </Button>
                    <Button
                      className={styles.fileDelBtn}
                      onClick={handleDeleteFile}
                    >
                      删除
                    </Button>
                    <Button
                      className={styles.fileSelectBtn}
                      onClick={handelFileAllSelect}
                    >
                      {selectedFiles.length === fileList.length
                        ? "取消全选"
                        : "全选"}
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
                      <Dragger {...draggerProps}>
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
                        <div className={styles.uploadFileListTitle}>
                          正在上传
                        </div>
                        <div className={styles.uploadFileListProgress}>
                          {completed} / {total} 项
                          {failed > 0 && (
                            <span className={styles.failedBadge}>
                              失败: {failed}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className={styles.uploadFileListBody}>
                        {uploadFileList.map((item) => {
                          return (
                            <div
                              className={styles.uploadFileItem}
                              key={item.id}
                            >
                              <div className={styles.uploadFileInfo}>
                                <div
                                  className={`${styles.uploadFileType} ${item.progress === 100 ? styles.uploadFileTypeSuccess : styles.uploadFileLoading}`}
                                >
                                  {item.progress === 100 ? (
                                    <CheckCircleOutlined />
                                  ) : item.status === "error" ? (
                                    <CloseOutlined />
                                  ) : (
                                    <FileOutlined />
                                  )}
                                </div>
                                <div className={styles.uploadFileContent}>
                                  <div className={styles.uploadFileName}>
                                    {item.name}
                                  </div>
                                  <div className={styles.uploadFileSize}>
                                    {item.size}
                                  </div>
                                </div>
                              </div>
                              <div className={styles.uploadFileAction}>
                                <div className={styles.uploadFileStatus}>
                                  {item.status === "completed"
                                    ? "完成"
                                    : item.status === "error"
                                      ? "失败"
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
                                      backgroundColor:
                                        "var(--v-file-upload-main-color)",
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
                <>
                  <div className={styles.fileDetailHeader}>
                    {currentFolderId === 8 && (
                      <Button
                        type="primary"
                        icon={
                          <FolderAddOutlined style={{ fontSize: "18px" }} />
                        }
                        className={styles.addFolderBtn}
                        onClick={addFolder}
                      >
                        创建文件夹
                      </Button>
                    )}
                    <div
                      className={styles.fileDetailFilterBody}
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsShowSortMenu(!isShowSortMenu);
                      }}
                    >
                      <img
                        src={fileUploadFilterIcon}
                        className={styles.fileDetailFilterIcon}
                      />
                      <DownOutlined />
                      {/* 排序筛选菜单 */}
                      {isShowSortMenu && (
                        <div className={styles.sortMenuContainer}>
                          <div className={styles.sortMenuList}>
                            {[
                              { key: "size", label: "文件大小" },
                              { key: "type", label: "文件类型" },
                              { key: "time", label: "创建时间" },
                            ].map((item) => (
                              <div
                                key={item.key}
                                className={styles.sortMenuItem}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSortType(item.key as typeof sortType);
                                  setIsShowSortMenu(false);
                                }}
                              >
                                <span className={styles.sortMenuCheck}>
                                  {sortType === item.key && (
                                    <CheckOutlined
                                      style={{
                                        color:
                                          "var(--v-file-upload-main-color)",
                                      }}
                                    />
                                  )}
                                </span>
                                <span className={styles.sortMenuLabel}>
                                  {item.label}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className={styles.sortMenuDivider} />
                          <div
                            className={styles.sortMenuItem}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSortType("default");
                              setIsShowSortMenu(false);
                            }}
                          >
                            <span className={styles.sortMenuCheck}>
                              {sortType === "default" && (
                                <CheckOutlined
                                  style={{
                                    color: "var(--v-file-upload-main-color)",
                                  }}
                                />
                              )}
                            </span>
                            <span className={styles.sortMenuLabel}>默认</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {fileList.length === 0 && (
                    <div className={styles.fileListEmpty}>
                      <div className={styles.fileListEmptyBody}>
                        <div className={styles.fileListEmptyIcon}>
                          <FolderOutlined />
                        </div>
                        <div className={styles.fileListEmptyTextContainer}>
                          <div className={styles.fileListEmptyText}>
                            这里空空如也
                          </div>
                          <div className={styles.fileListEmptyTip}>
                            尝试上传一些文件或选择其他分类
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  {fileList.length > 0 && (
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
                                style={{
                                  backgroundColor: item.isFolder
                                    ? "transparent"
                                    : "var(--v-file-upload-file-detail-item-bg-color)",
                                  cursor: item.isFolder ? "pointer" : undefined,
                                }}
                                onClick={
                                  item.isFolder
                                    ? () => {
                                        if (item.projectId) {
                                          handleExecutionProjectClick(item);
                                        } else if (item.isFolder) {
                                          handleDirectoryFolderClick(item);
                                        }
                                      }
                                    : undefined
                                }
                              >
                                {item.isFolder ? (
                                  <img
                                    src={folderImg}
                                    className={styles.folderImage}
                                  />
                                ) : (
                                  <div className={styles.fileDetailImageBody}>
                                    <img
                                      src={item.imgSrc}
                                      className={styles.fileDetailImage}
                                      style={{
                                        width:
                                          item.fileType === "image"
                                            ? "100%"
                                            : "66px",
                                        height:
                                          item.fileType === "image"
                                            ? "100%"
                                            : "66px",
                                      }}
                                    />
                                  </div>
                                )}
                                <div className={styles.fileDetailInfo}>
                                  {item.isReName ? (
                                    <Input
                                      className={styles.fileDetailFileNameInput}
                                      autoFocus
                                      placeholder="请输入文件夹名称"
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
                                    <div className={styles.fileDetailFileName}>
                                      {item.name}
                                    </div>
                                  )}

                                  <div className={styles.fileDetailFileSize}>
                                    {item.sizeStr}
                                  </div>
                                </div>
                                {!item.isFolder && (
                                  <div className={styles.fileDetailActionList}>
                                    <div
                                      className={styles.fileDetailActionBody}
                                    >
                                      <div
                                        className={styles.fileDetailActionItem}
                                        onClick={(e) =>
                                          handleFileItemClick(item, e)
                                        }
                                      >
                                        {currentFolderId === 8 ? (
                                          <MoreOutlined />
                                        ) : (
                                          <EyeOutlined />
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* 多选框 - 只有开启多选才显示 */}
                                {isMultiSelect && (
                                  <div
                                    className={styles.checkFileBox}
                                    onClick={(e) =>
                                      toggleFileSelect(item.id, e)
                                    }
                                    style={{
                                      backgroundColor: selectedFiles.includes(
                                        item.id,
                                      )
                                        ? "var(--v-file-upload-main-color)"
                                        : "var(--v-file-upload-check-file-box-bg-color)",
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
                                {isShowFileMenu &&
                                  selectedItemId === item.id && (
                                    <FileMenu
                                      onPreview={() => {
                                        setIsShowFileMenu(false);
                                        if (!item.url) {
                                          messageApi.warning("该文件无法预览");
                                          return;
                                        }
                                        setPreviewFile(item);
                                        setPreviewVisible(true);
                                      }}
                                      onCheck={() =>
                                        handleOpenMultiSelect(item.id)
                                      }
                                      onRename={() =>
                                        handleStartRename(item.id, item.name)
                                      }
                                      onMove={onFileMove}
                                      onDelete={handleDeleteFile}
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
                                    onClick={(e) =>
                                      toggleFileSelect(item.id, e)
                                    }
                                    style={{
                                      backgroundColor: selectedFiles.includes(
                                        item.id,
                                      )
                                        ? "var(--v-file-upload-main-color)"
                                        : "var(--v-file-upload-check-file-box-bg-color)",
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
                                  style={{
                                    cursor: item.isFolder
                                      ? "pointer"
                                      : undefined,
                                  }}
                                  onClick={
                                    item.isFolder
                                      ? () => {
                                          if (item.projectId) {
                                            handleExecutionProjectClick(item);
                                          } else if (item.isFolder) {
                                            handleDirectoryFolderClick(item);
                                          }
                                        }
                                      : undefined
                                  }
                                >
                                  <div className={styles.fileLateralItemInfo}>
                                    {item.isFolder ? (
                                      <img
                                        src={folderImg}
                                        className={styles.folderLateralImage}
                                      />
                                    ) : (
                                      <div
                                        className={styles.fileLateralImageBody}
                                      >
                                        <img
                                          src={item.imgSrc}
                                          className={styles.fileLateralImage}
                                          style={{
                                            width:
                                              item.fileType === "image"
                                                ? "100%"
                                                : "24px",
                                            height:
                                              item.fileType === "image"
                                                ? "100%"
                                                : "24px",
                                          }}
                                        />
                                      </div>
                                    )}
                                    <div
                                      className={styles.fileLateralFileDetail}
                                    >
                                      {item.isReName ? (
                                        <Input
                                          className={
                                            styles.fileDetailFileNameInput
                                          }
                                          autoFocus
                                          value={editingName}
                                          onChange={(e) =>
                                            setEditingName(e.target.value)
                                          }
                                          onBlur={() =>
                                            handleFinishRename(
                                              item.id,
                                              item.name,
                                            )
                                          }
                                          onKeyDown={(e) =>
                                            handleKeyDown(e, item.id, item.name)
                                          }
                                          onClick={(e) => e.stopPropagation()}
                                        />
                                      ) : (
                                        <div
                                          className={styles.fileLateralFileName}
                                        >
                                          {item.name}
                                        </div>
                                      )}
                                      <div
                                        className={styles.fileLateralFileTime}
                                      >
                                        {item.updatedAt}
                                      </div>
                                    </div>
                                  </div>
                                  <div className={styles.fileLateralItemAction}>
                                    <div className={styles.fileLateralItemSize}>
                                      {item.sizeStr}
                                    </div>
                                    <div
                                      className={styles.fileDetailActionIcon}
                                      onClick={(e) =>
                                        handleFileItemClick(item, e)
                                      }
                                    >
                                      <MoreOutlined />
                                    </div>
                                  </div>
                                  {isShowFileMenu &&
                                    selectedItemId === item.id && (
                                      <FileMenu
                                        onPreview={() => {
                                          setIsShowFileMenu(false);
                                          if (!item.url) {
                                            messageApi.warning(
                                              "该文件无法预览",
                                            );
                                            return;
                                          }
                                          setPreviewFile(item);
                                          setPreviewVisible(true);
                                        }}
                                        onCheck={() =>
                                          handleOpenMultiSelect(item.id)
                                        }
                                        onRename={() =>
                                          handleStartRename(item.id, item.name)
                                        }
                                        onMove={onFileMove}
                                        onDelete={handleDeleteFile}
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
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default FileUpload;
