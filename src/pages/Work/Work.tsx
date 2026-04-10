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
import type { WorkProps, DocItemProps, CustomTreeNodeProps } from "@/type/work";
import { fileApi, executionApi, getArtifactContent } from "@/api";
import type { File as ApiFile, ExecutionArtifact, ArtifactEvent } from "@/api";
import Loading from "@/components/Loading/Loading";
import DownLoadButton from "@/components/DownLoadButton/DownLoadButton";
import {
  convertToTreeData,
  convertArtifactsToTreeData,
  getArtifactThumbnail,
  getSseArtifactThumbnail,
} from "@/utils/fileTreeUtils";
import { useAppContext } from "@/contexts/AppContext";

type DirectoryTreeProps = GetProps<typeof Tree.DirectoryTree>;

const { DirectoryTree } = Tree;

// 自定义树节点渲染
const renderTreeNodes = (data: TreeDataNode[]): TreeDataNode[] => {
  return data.map((item) => {
    // 安全地访问可能的 icon 属性
    const itemWithIcon = item as Partial<CustomTreeNodeProps>;

    const nodeProps: TreeDataNode = {
      ...item,
      title: (
        <div className={styles.treeNode}>
          <span className={styles.treeNodeContent}>
            {/* 原有的图标和标题容器，确保不换行 */}
            <span className={styles.treeNodeIconTitle}>
              {itemWithIcon.icon && (
                <span className={styles.treeNodeIcon}>{itemWithIcon.icon}</span>
              )}
              <span className={styles.treeNodeTitle}>
                {item.title as string}
              </span>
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

    // 递归处理子节点
    if (item.children && item.children.length > 0) {
      nodeProps.children = renderTreeNodes(item.children);
    }

    return nodeProps;
  });
};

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

// 将执行产物转换为文档列表格式
function convertArtifactsToDocItems(
  artifacts: ExecutionArtifact[],
): DocItemProps[] {
  return artifacts.map((artifact, index) => ({
    id: index + 1,
    name: artifact.file_name,
    introduction: `类型: ${artifact.artifact_type}，大小: ${(
      artifact.size_bytes / 1024
    ).toFixed(1)}KB，语言: ${artifact.language || "未知"}`,
    imgSrc: getArtifactThumbnail(artifact),
    checked: false,
    size: artifact.size_bytes,
    url: artifact.download_url || "",
    preview: false,
    artifactId: artifact.id,
    storageType: artifact.storage_type,
  }));
}

// 将 SSE ArtifactEvent 转换为文档列表格式（运行中的文件，无法下载）
function convertSseArtifactsToDocItems(
  artifacts: ArtifactEvent[],
): DocItemProps[] {
  return artifacts.map((artifact, index) => ({
    id: -(index + 1), // 使用负数 ID 区分 SSE 文件
    name: artifact.fileName,
    introduction: `🔄 生成中 | 类型: ${artifact.artifactType}，大小: ${(
      artifact.sizeBytes / 1024
    ).toFixed(1)}KB，by ${artifact.generatedBy}`,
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
  filetreeUpdates = [],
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
  const { handleApiError } = useAppContext();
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

  // 监听 filetreeUpdates，将修改的文件追加到树形结构
  useEffect(() => {
    if (filetreeUpdates.length === 0) return;

    // 取最新一条事件的汇总
    const latest = filetreeUpdates[filetreeUpdates.length - 1];
    const modifiedFiles = latest.modifiedFiles || [];
    if (modifiedFiles.length === 0) return;

    const modifiedNodes: TreeDataNode[] = modifiedFiles.map((filePath, i) => ({
      title: `${filePath.split("/").pop()} (by ${latest.agentName})`,
      key: `modified-${i}-${filePath}`,
      isLeaf: true,
    }));

    const modifiedFolder: TreeDataNode = {
      title: `✏️ 已修改 (${modifiedFiles.length})`,
      key: "modified-folder",
      children: modifiedNodes,
    };

    setTreeData((prev) => {
      const filtered = prev.filter((node) => node.key !== "modified-folder");
      return [modifiedFolder, ...filtered];
    });
  }, [filetreeUpdates]);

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
          const artifacts =
            await executionApi.getExecutionArtifacts(executionRoundId);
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
            fileTreeData.rootFiles,
          );
          setTreeData(convertedTree);
          setFileCount(fileTreeData.totalFiles);

          // 转换文档列表
          setDocItems(convertToDocItems(filesData));
        }
      } catch (err) {
        handleApiError(err, "获取文件数据失败");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [projectId, executionRoundId]);

  // 处理treeData，添加自定义渲染
  const customTreeData = renderTreeNodes(treeData);

  // 恢复原始文件列表
  const restoreOriginalFiles = async () => {
    if (!projectId) return;
    try {
      if (executionRoundId) {
        const artifacts =
          await executionApi.getExecutionArtifacts(executionRoundId);
        setDocItems(convertArtifactsToDocItems(artifacts));
      } else {
        const filesData = await fileApi.getPreviewFiles({
          project: projectId,
          page: 1,
        });
        setDocItems(convertToDocItems(filesData));
      }
    } catch (err) {
      handleApiError(err, "恢复文件列表失败");
    }
  };

  const searchFile = async (name: string) => {
    if (!projectId) {
      return;
    }
    // 搜索内容为空时恢复原始列表
    if (!name.trim()) {
      await restoreOriginalFiles();
      return;
    }
    setSearchLoading(true);
    try {
      const file = await fileApi.searchPreviewFiles(name, projectId);
      if (file.length > 0) {
        setDocItems(convertToDocItems(file));
      } else {
        messageApi.warning("未找到该文件");
      }
    } catch (err) {
      handleApiError(err, "搜索失败，请重试");
    } finally {
      setSearchLoading(false);
    }
  };

  const onSearch = (value: string) => {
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
          item.id === itemId ? { ...item, checked: checked } : item,
        ),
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
      })),
    );
  };

  const closeDocPreview = (id: number) => {
    setDocItems((prevItems) =>
      prevItems.map((item) => ({
        ...item,
        preview: item.id === id ? !item.preview : item.preview,
      })),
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
      const fileName = item.name;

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
            <div className={styles.workBox}>
              {/* search */}
              <div className={styles.search}>
                <div className={styles.inputBody}>
                  <Input
                    placeholder="输入搜索的内容"
                    value={searchText}
                    onChange={(e) => {
                      setSearchText(e.target.value);
                      // 清空输入时恢复原始列表
                      if (!e.target.value.trim()) {
                        restoreOriginalFiles();
                      }
                    }}
                    onPressEnter={() => onSearch(searchText)}
                    allowClear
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
                                <div className={styles.docName}>
                                  {item.name}
                                </div>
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
          </div>
        )}
      </div>
    </DndContext>
  );
};

export default Work;
