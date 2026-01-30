// Work.tsx
import { useEffect, useState } from "react";
import {
  Input,
  Button,
  Tree,
  Checkbox,
  Image,
  Empty,
  message,
  Spin,
} from "antd";
import {
  SearchOutlined,
  DownloadOutlined,
  EyeOutlined,
  DoubleLeftOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import type { GetProps, TreeDataNode } from "antd";
import { DndContext } from "@dnd-kit/core";
import styles from "./Work.module.css";
import type { CheckboxChangeEvent } from "antd/es/checkbox";
import type { WorkProps, DocItemProps } from "@/type/work";
import { fileApi, executionApi, getArtifactContent } from "@/api";
import type { Folder, File as ApiFile, ExecutionArtifact, ArtifactEvent } from "@/api";
import Loading from "@/components/Loading/Loading";
import DownLoadButton from "@/components/DownLoadButton/DownLoadButton";

type DirectoryTreeProps = GetProps<typeof Tree.DirectoryTree>;

const { DirectoryTree } = Tree;

// 自定义树节点渲染
const renderTreeNodes = (data: any[]) => {
  return data.map((item) => {
    const nodeProps = {
      ...item,
      title: (
        <div className={styles.treeNode}>
          <span className={styles.treeNodeContent}>
            {/* 原有的图标和标题容器，确保不换行 */}
            <span className={styles.treeNodeIconTitle}>
              {item.icon && (
                <span className={styles.treeNodeIcon}>{item.icon}</span>
              )}
              <span className={styles.treeNodeTitle}>{item.title}</span>
            </span>
            {/* 下载按钮容器，默认隐藏 */}
            <span className={styles.treeNodeActions}>
              <Button
                type="text"
                size="small"
                icon={<DownloadOutlined />}
                className={styles.downloadBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  console.log("下载文件:", item.title);
                }}
              />
            </span>
          </span>
        </div>
      ),
    };

    if (item.children) {
      nodeProps.children = renderTreeNodes(item.children);
    }

    return nodeProps;
  });
};

// 将 API 文件树转换为 antd TreeDataNode 格式
function convertToTreeData(
  folders: Folder[],
  rootFiles: ApiFile[]
): TreeDataNode[] {
  const result: TreeDataNode[] = [];

  folders.forEach((folder) => {
    const folderNode: TreeDataNode = {
      title: folder.name,
      key: `folder-${folder.id}`,
      children: [],
    };

    if (folder.children && folder.children.length > 0) {
      const childNodes = convertToTreeData(folder.children, []);
      folderNode.children = [...(folderNode.children || []), ...childNodes];
    }

    if (folder.files && folder.files.length > 0) {
      folder.files.forEach((file) => {
        (folderNode.children as TreeDataNode[]).push({
          title: file.name,
          key: `file-${file.id}`,
          isLeaf: true,
        });
      });
    }

    result.push(folderNode);
  });

  rootFiles.forEach((file) => {
    result.push({
      title: file.name,
      key: `file-${file.id}`,
      isLeaf: true,
    });
  });

  return result;
}

// 将 API 文件转换为文档列表格式
function convertToDocItems(files: ApiFile[]): DocItemProps[] {
  return files.map((file) => ({
    id: file.id,
    name: file.name,
    introduction:
      file.description ||
      `文件类型: ${file.fileType}，大小: ${(file.size / 1024).toFixed(1)}KB`,
    imgSrc:
      file.thumbnailUrl ||
      "https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png",
    checked: false,
    size: 10021,
    url: "",
    preview: false,
  }));
}

// 将执行产物转换为嵌套的树形数据
function convertArtifactsToTreeData(
  artifacts: ExecutionArtifact[]
): TreeDataNode[] {
  // 使用 Map 构建嵌套的文件夹结构
  interface FolderNode {
    name: string;
    children: Map<string, FolderNode>;
    files: ExecutionArtifact[];
  }

  const root: FolderNode = {
    name: "",
    children: new Map(),
    files: [],
  };

  // 遍历所有文件，构建嵌套结构
  artifacts.forEach((artifact) => {
    const pathParts = artifact.file_path.split("/").filter(Boolean);
    if (pathParts.length === 0) return;

    if (pathParts.length === 1) {
      // 根目录文件
      root.files.push(artifact);
    } else {
      // 有目录结构，递归创建文件夹
      let currentFolder = root;
      const folderParts = pathParts.slice(0, -1); // 除最后一个（文件名）外的所有部分

      folderParts.forEach((folderName) => {
        if (!currentFolder.children.has(folderName)) {
          currentFolder.children.set(folderName, {
            name: folderName,
            children: new Map(),
            files: [],
          });
        }
        currentFolder = currentFolder.children.get(folderName)!;
      });

      // 将文件添加到最深层文件夹
      currentFolder.files.push(artifact);
    }
  });

  // 递归转换为 TreeDataNode 格式
  function folderToTreeNode(
    folder: FolderNode,
    parentPath: string
  ): TreeDataNode[] {
    const result: TreeDataNode[] = [];
    const currentPath = parentPath
      ? `${parentPath}/${folder.name}`
      : folder.name;

    // 先添加子文件夹
    folder.children.forEach((childFolder, folderName) => {
      const childPath = currentPath ? `${currentPath}/${folderName}` : folderName;
      const childNodes = folderToTreeNode(childFolder, currentPath);

      // 如果子文件夹有内容，创建文件夹节点
      if (childNodes.length > 0 || childFolder.files.length > 0) {
        const folderNode: TreeDataNode = {
          title: folderName,
          key: `folder-${childPath}`,
          children: [
            ...childNodes,
            ...childFolder.files.map((file) => ({
              title: file.file_name,
              key: `artifact-${file.id}`,
              isLeaf: true,
            })),
          ],
        };
        result.push(folderNode);
      }
    });

    return result;
  }

  // 从根节点开始转换
  const treeData: TreeDataNode[] = [];

  // 添加根目录下的文件夹
  root.children.forEach((childFolder, folderName) => {
    const childNodes = folderToTreeNode(childFolder, "");
    const folderFiles = childFolder.files.map((file) => ({
      title: file.file_name,
      key: `artifact-${file.id}`,
      isLeaf: true,
    }));

    if (childNodes.length > 0 || folderFiles.length > 0) {
      treeData.push({
        title: folderName,
        key: `folder-${folderName}`,
        children: [...childNodes, ...folderFiles],
      });
    }
  });

  // 添加根目录文件
  root.files.forEach((artifact) => {
    treeData.push({
      title: artifact.file_name,
      key: `artifact-${artifact.id}`,
      isLeaf: true,
    });
  });

  return treeData;
}

// 根据文件扩展名获取缩略图
function getArtifactThumbnail(artifact: ExecutionArtifact): string {
  const ext = artifact.file_name.split(".").pop()?.toLowerCase() || "";

  // 图片文件：如果有 download_url，直接使用作为预览
  const imageExtensions = ["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico"];
  if (imageExtensions.includes(ext) && artifact.download_url) {
    return artifact.download_url;
  }

  // 其他文件类型使用 SVG data URL 图标
  const fileTypeIcons: Record<string, string> = {
    // 代码文件 - 蓝色代码图标
    py: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%233776ab'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='white' text-anchor='middle'%3EPY%3C/text%3E%3C/svg%3E",
    js: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23f7df1e'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='%23323330' text-anchor='middle'%3EJS%3C/text%3E%3C/svg%3E",
    ts: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%233178c6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='white' text-anchor='middle'%3ETS%3C/text%3E%3C/svg%3E",
    tsx: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2361dafb'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='%23282c34' text-anchor='middle'%3ETSX%3C/text%3E%3C/svg%3E",
    jsx: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2361dafb'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='%23282c34' text-anchor='middle'%3EJSX%3C/text%3E%3C/svg%3E",
    html: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23e34f26'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='white' text-anchor='middle'%3EHTML%3C/text%3E%3C/svg%3E",
    css: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%231572b6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3ECSS%3C/text%3E%3C/svg%3E",
    json: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23292929'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='%23f5f5f5' text-anchor='middle'%3EJSON%3C/text%3E%3C/svg%3E",
    md: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23083fa1'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='white' text-anchor='middle'%3EMD%3C/text%3E%3C/svg%3E",
    // 文档文件
    pdf: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23ff0000'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EPDF%3C/text%3E%3C/svg%3E",
    doc: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%232b579a'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EDOC%3C/text%3E%3C/svg%3E",
    docx: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%232b579a'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='white' text-anchor='middle'%3EDOCX%3C/text%3E%3C/svg%3E",
    txt: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%236c757d'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3ETXT%3C/text%3E%3C/svg%3E",
  };

  // 返回对应的图标，或默认文件图标
  return (
    fileTypeIcons[ext] ||
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2395a5a6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EFILE%3C/text%3E%3C/svg%3E"
  );
}

// 将执行产物转换为文档列表格式
function convertArtifactsToDocItems(
  artifacts: ExecutionArtifact[]
): DocItemProps[] {
  return artifacts.map((artifact, index) => ({
    id: index + 1,
    name: artifact.file_name,
    introduction: `类型: ${artifact.artifact_type}，大小: ${(artifact.size_bytes / 1024).toFixed(1)}KB，语言: ${artifact.language || "未知"}`,
    imgSrc: getArtifactThumbnail(artifact),
    checked: false,
    size: artifact.size_bytes,
    url: artifact.download_url || "",
    preview: false,
    artifactId: artifact.id,
    storageType: artifact.storage_type,
  }));
}

// 根据文件名获取缩略图（用于 SSE 实时推送的文件）
function getSseArtifactThumbnail(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";

  const fileTypeIcons: Record<string, string> = {
    py: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%233776ab'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='white' text-anchor='middle'%3EPY%3C/text%3E%3C/svg%3E",
    js: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23f7df1e'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='%23323330' text-anchor='middle'%3EJS%3C/text%3E%3C/svg%3E",
    ts: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%233178c6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='white' text-anchor='middle'%3ETS%3C/text%3E%3C/svg%3E",
    tsx: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2361dafb'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='%23282c34' text-anchor='middle'%3ETSX%3C/text%3E%3C/svg%3E",
    html: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23e34f26'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='white' text-anchor='middle'%3EHTML%3C/text%3E%3C/svg%3E",
    css: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%231572b6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3ECSS%3C/text%3E%3C/svg%3E",
    json: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23292929'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='%23f5f5f5' text-anchor='middle'%3EJSON%3C/text%3E%3C/svg%3E",
    md: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23083fa1'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='white' text-anchor='middle'%3EMD%3C/text%3E%3C/svg%3E",
    pdf: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23ff0000'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EPDF%3C/text%3E%3C/svg%3E",
    txt: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%236c757d'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3ETXT%3C/text%3E%3C/svg%3E",
  };

  return (
    fileTypeIcons[ext] ||
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2395a5a6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EFILE%3C/text%3E%3C/svg%3E"
  );
}

// 将 SSE ArtifactEvent 转换为文档列表格式（运行中的文件，无法下载）
function convertSseArtifactsToDocItems(
  artifacts: ArtifactEvent[]
): DocItemProps[] {
  return artifacts.map((artifact, index) => ({
    id: -(index + 1), // 使用负数 ID 区分 SSE 文件
    name: artifact.fileName,
    introduction: `🔄 生成中 | 类型: ${artifact.artifactType}，大小: ${(artifact.sizeBytes / 1024).toFixed(1)}KB，by ${artifact.generatedBy}`,
    imgSrc: getSseArtifactThumbnail(artifact.fileName),
    checked: false,
    size: artifact.sizeBytes,
    url: "", // SSE 文件还在 ECS 中，无法下载
    preview: false,
    // 不设置 artifactId，表示还未同步到数据库
  }));
}

const Work: React.FC<WorkProps> = ({
  onClosePage,
  projectId,
  sseArtifacts = [],
  executionRoundId,
}) => {
  const [searchText, setSearchText] = useState("");
  const [docAllDownload, setDocAllDownload] = useState<boolean>(false);
  const [docItems, setDocItems] = useState<DocItemProps[]>([]);
  const [treeData, setTreeData] = useState<TreeDataNode[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fileCount, setFileCount] = useState(0);
  // SSE 实时创建的文件列表（用于未来扩展）
  const [_sseFiles, setSseFiles] = useState<
    { name: string; path: string; agentName: string }[]
  >([]);
  const [messageApi, contextHolder] = message.useMessage();
  const [searchLoading, setSearchLoading] = useState(false);
  // 监听 SSE artifacts 更新，实时追加到文件列表
  useEffect(() => {
    if (sseArtifacts.length > 0) {
      const newFiles = sseArtifacts.map((artifact) => ({
        name: artifact.fileName,
        path: artifact.filePath || artifact.fileName,
        agentName: artifact.generatedBy || "Agent",
      }));
      setSseFiles(newFiles);

      // 将 SSE 文件添加到树形结构
      if (newFiles.length > 0) {
        const sseTreeNodes: TreeDataNode[] = newFiles.map((file, index) => ({
          title: `${file.name} (by ${file.agentName})`,
          key: `sse-file-${index}`,
          isLeaf: true,
        }));

        // 添加一个"实时生成"文件夹
        const sseFolder: TreeDataNode = {
          title: `🔄 实时生成 (${newFiles.length})`,
          key: "sse-folder",
          children: sseTreeNodes,
        };

        setTreeData((prev) => {
          // 移除旧的 SSE 文件夹，添加新的
          const filtered = prev.filter((node) => node.key !== "sse-folder");
          return [sseFolder, ...filtered];
        });
        setFileCount(newFiles.length);

        // 同时更新 docItems（可预览文件列表）
        const sseDocItems = convertSseArtifactsToDocItems(sseArtifacts);
        setDocItems(sseDocItems);
      }
    }
  }, [sseArtifacts]);

  // 加载文件数据
  useEffect(() => {
    async function fetchData() {
      if (!projectId) {
        return;
      }
      try {
        setLoading(true);

        // 如果有 executionRoundId，优先从执行产物获取文件
        if (executionRoundId) {
          const artifacts = await executionApi.getExecutionArtifacts(
            executionRoundId
          );
          console.log("Loaded execution artifacts:", artifacts);

          // 转换为树形数据
          const artifactTree = convertArtifactsToTreeData(artifacts);
          setTreeData(artifactTree);
          setFileCount(artifacts.length);

          // 转换为文档列表
          setDocItems(convertArtifactsToDocItems(artifacts));
        } else {
          // 没有 executionRoundId，使用项目文件 API
          const [fileTreeData, filesData] = await Promise.all([
            fileApi.getFileTree(projectId),
            fileApi.getPreviewFiles({ project: projectId, page: 1 }),
          ]);

          // 转换文件树
          const convertedTree = convertToTreeData(
            fileTreeData.folders,
            fileTreeData.rootFiles
          );
          setTreeData(convertedTree);
          setFileCount(fileTreeData.totalFiles);

          // 转换文档列表
          setDocItems(convertToDocItems(filesData));
        }
      } catch (err) {
        console.error("Failed to fetch file data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [projectId, executionRoundId]);

  // 处理treeData，添加自定义渲染
  const customTreeData = renderTreeNodes(treeData);

  const searchFile = async (name: string) => {
    if (!projectId) {
      return;
    }
    setSearchLoading(true);
    try {
      const file = await fileApi.searchPreviewFiles(name, projectId);
      // console.log("files:", file);
      if (file.length > 0) {
        setDocItems(convertToDocItems(file));
        setSearchLoading(false);
      } else {
        messageApi.warning("未找到该文件");
        setSearchLoading(false);
      }
    } catch (err) {
      console.error("Failed to fetch file data:", err);
      setSearchLoading(false);
    }
  };

  const onSearch = (value: string) => {
    // console.log("搜索内容:", value);
    searchFile(value);
  };

  const onExpand: DirectoryTreeProps["onExpand"] = (keys, info) => {
    console.log("Trigger Expand", keys, info);
  };

  const onSelectAllDoc = (e: CheckboxChangeEvent) => {
    const checked = e.target.checked;
    setDocAllDownload(checked);
    setDocItems((prevItems) => prevItems.map((item) => ({ ...item, checked })));
  };
  const onSelectDocItem = (itemId: number) => {
    return (e: CheckboxChangeEvent) => {
      const checked = e.target.checked;
      console.log("checked value:", checked);

      setDocItems((prevItems) =>
        prevItems.map((item) =>
          item.id === itemId ? { ...item, checked: checked } : item
        )
      );
    };
  };

  useEffect(() => {
    // 监听docItems变化，并更新docAllDownload状态
    if (docItems.length > 0) {
      const allChecked = docItems.every((item) => item.checked);
      setDocAllDownload(allChecked);
    }
  }, [docItems]);

  const handleClose = () => {
    if (onClosePage) {
      onClosePage();
    }
  };

  const getDocPreview = (id: number) => {
    setDocItems((prevItems) =>
      prevItems.map((item) => ({
        ...item,
        preview: item.id === id,
      }))
    );
  };

  const closeDocPreview = (id: number) => {
    setDocItems((prevItems) =>
      prevItems.map((item) => ({
        ...item,
        preview: item.id === id ? !item.preview : item.preview,
      }))
    );
  };

  // 处理文件下载
  const handleDownload = async (item: DocItemProps) => {
    // SSE 文件（负数 ID）还在 ECS 中，无法下载
    if (item.id < 0) {
      messageApi.warning("文件正在生成中，请等待任务完成后再下载");
      return;
    }

    try {
      let blob: Blob;
      let fileName = item.name;

      if (item.url) {
        // 有 download_url，直接从 S3/CloudFront 下载
        const response = await fetch(item.url);
        if (!response.ok) {
          throw new Error(`下载失败: ${response.statusText}`);
        }
        blob = await response.blob();
      } else if (item.artifactId) {
        // 从数据库获取内容
        const content = await getArtifactContent(item.artifactId);
        blob = new Blob([content.content], { type: "text/plain" });
      } else {
        messageApi.error("无法下载该文件，请刷新页面重试");
        return;
      }

      // 创建下载链接
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      messageApi.success(`${fileName} 下载成功`);
    } catch (err) {
      console.error("Download failed:", err);
      messageApi.error("下载失败，请重试");
    }
  };

  return (
    <DndContext>
      {contextHolder}
      <div className={styles.workContainer}>
        {loading ? (
          <Loading />
        ) : (
          <div className={styles.workBody}>
            {/* sidebar */}
            <div className={styles.sidebar} onClick={handleClose}>
              <DoubleLeftOutlined />
            </div>

            {/* search */}
            <div className={styles.search}>
              <div className={styles.inputBody}>
                <Input
                  placeholder="输入搜索的内容"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onPressEnter={() => onSearch(searchText)}
                  disabled={searchLoading}
                  suffix={
                    searchLoading ? (
                      <Spin
                        size="small"
                        indicator={
                          <LoadingOutlined style={{ color: "#999" }} spin />
                        }
                      />
                    ) : (
                      <SearchOutlined style={{ color: "#999" }} />
                    )
                  }
                  className={styles.customInput}
                />
              </div>
            </div>

            {/* 主内容区域 - 在垂直布局时提供整体滚动 */}
            <div className={styles.mainContent}>
              <div className={styles.filesDocBody}>
                {/* Files */}
                <div className={styles.filesSection}>
                  <div className={styles.filesHeader}>
                    <div className={styles.title}>
                      <div className={styles.name}>文件目录</div>
                      <div className={styles.count}>{fileCount} files</div>
                    </div>
                    <div className={styles.downAllBtn}>
                      <DownLoadButton />
                    </div>
                  </div>
                  <div className={styles.filesListContainer}>
                    {customTreeData.length === 0 ? (
                      <div className={styles.filesList}>
                        <div className={styles.filesListEmpty}>
                          <Empty description="暂无数据" />
                        </div>
                      </div>
                    ) : (
                      <div className={styles.filesList}>
                        <DirectoryTree
                          multiple
                          defaultExpandAll
                          selectable={false}
                          onExpand={onExpand}
                          treeData={customTreeData}
                          className={styles.customTree}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Doc */}
                <div className={styles.docSection}>
                  <div className={styles.docHeader}>
                    <div className={styles.docTitle}>
                      <Checkbox
                        onChange={onSelectAllDoc}
                        checked={docAllDownload}
                        disabled={docItems.length === 0}
                        className={styles.docHeadCheckbox}
                      />
                      <div className={styles.name}>可预览的文件</div>
                      <div className={styles.docCount}>
                        {docItems.length} files
                      </div>
                    </div>
                    <DownLoadButton />
                  </div>

                  <div className={styles.docListContainer}>
                    {docItems.length > 0 ? (
                      <div className={styles.docList}>
                        {docItems.map((item) => (
                          <div className={styles.docItem} key={item.id}>
                            <div className={styles.dcItemCheckboxBody}>
                              <Checkbox
                                onChange={onSelectDocItem(item.id)}
                                checked={item.checked}
                                className={styles.dcItemCheckbox}
                              />
                            </div>

                            <div className={styles.docInfo}>
                              <div className={styles.docImg}>
                                <Image
                                  width="100%"
                                  src={item.imgSrc}
                                  preview={{
                                    visible: item.preview,
                                    onVisibleChange: () =>
                                      closeDocPreview(item.id),
                                  }}
                                />
                              </div>
                              <div className={styles.docName}>{item.name}</div>
                            </div>
                            <div className={styles.docDetailBody}>
                              <div className={styles.docIntroduction}>
                                <div className={styles.docIntroductionText}>
                                  {item.introduction}
                                </div>
                              </div>
                              <div
                                className={styles.docOptions}
                                onClick={() => handleDownload(item)}
                                style={{ cursor: "pointer" }}
                              >
                                <DownloadOutlined />
                                Download
                              </div>
                              <div
                                className={styles.docOptions}
                                onClick={() => getDocPreview(item.id)}
                                style={{ cursor: "pointer" }}
                              >
                                <EyeOutlined />
                                preview
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={styles.docListEmpty}>
                        <Empty description="暂无数据" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DndContext>
  );
};

export default Work;
