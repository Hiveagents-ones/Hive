import { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Statistic, Tree, Empty } from "antd";
import {
  DownOutlined,
  UpOutlined,
  FilePdfFilled,
  FileExcelFilled,
  FileOutlined,
  FolderOutlined,
} from "@ant-design/icons";
import CountUp from "react-countup";
import type { StatisticProps, TreeDataNode, GetProps } from "antd";
import styles from "./Delivery.module.css";
import { projectApi, fileApi } from "@/api";
import { getExecutionRound, getExecutionArtifacts } from "@/api/execution";
import type { ExecutionArtifact } from "@/api/execution";
import type {
  ProjectStats,
  Folder,
  File as ApiFile,
  ArtifactFolder,
  ArtifactFile,
} from "@/api";
import type { fileGroupProps } from "@/type/delivery";
import { useAppContext } from "@/contexts/AppContext";
import Loading from "@/components/Loading/Loading";
import DownLoadButton from "@/components/DownLoadButton/DownLoadButton";
import PageTransition from "@/components/PageTransition/PageTransition";

const formatter: StatisticProps["formatter"] = (value) => (
  <CountUp end={value as number} separator="," />
);

// Cost formatter with 2 decimal places
const costFormatter: StatisticProps["formatter"] = (value) => (
  <CountUp end={value as number} decimals={2} separator="," />
);

type DirectoryTreeProps = GetProps<typeof Tree.DirectoryTree>;

const { DirectoryTree } = Tree;

// 将 API 文件树转换为 antd TreeDataNode 格式
function convertToTreeData(
  folders: Folder[],
  rootFiles: ApiFile[],
  artifactFolders?: ArtifactFolder[],
  artifactFiles?: ArtifactFile[]
): TreeDataNode[] {
  const result: TreeDataNode[] = [];

  // 处理文件夹 (来自 File/Folder 模型)
  folders.forEach((folder) => {
    const folderNode: TreeDataNode = {
      title: folder.name,
      key: `folder-${folder.id}`,
      children: [],
    };

    // 添加子文件夹
    if (folder.children && folder.children.length > 0) {
      const childNodes = convertToTreeData(folder.children, []);
      folderNode.children = [...(folderNode.children || []), ...childNodes];
    }

    // 添加文件夹内的文件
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

  // 添加根目录文件 (来自 File 模型)
  rootFiles.forEach((file) => {
    result.push({
      title: file.name,
      key: `file-${file.id}`,
      isLeaf: true,
    });
  });

  // 处理 artifact 文件夹 (来自 ExecutionArtifact)
  if (artifactFolders && artifactFolders.length > 0) {
    artifactFolders.forEach((folder) => {
      const folderNode: TreeDataNode = {
        title: folder.name,
        key: `artifact-folder-${folder.name}`,
        children: folder.files.map((file) => ({
          title: file.name,
          key: `artifact-${file.id}`,
          isLeaf: true,
        })),
      };
      result.push(folderNode);
    });
  }

  // 添加 artifact 根目录文件 (来自 ExecutionArtifact)
  if (artifactFiles && artifactFiles.length > 0) {
    artifactFiles.forEach((file) => {
      result.push({
        title: file.name,
        key: `artifact-${file.id}`,
        isLeaf: true,
      });
    });
  }

  return result;
}

// 根据文件扩展名判断类型
function getFileTypeGroup(fileName: string): "pdf" | "excel" | "other" {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "pdf";
  if (["xlsx", "xls", "csv"].includes(ext || "")) return "excel";
  return "other";
}

// 将文件列表按类型分组
function groupFilesByType(files: ApiFile[]): fileGroupProps[] {
  const groups: Record<string, fileGroupProps> = {
    pdf: { id: 1, type: "pdf", name: "Pdf Type", expanded: true, files: [] },
    excel: {
      id: 2,
      type: "excel",
      name: "Excel Type",
      expanded: true,
      files: [],
    },
  };

  files.forEach((file) => {
    const typeGroup = getFileTypeGroup(file.name);
    if (typeGroup !== "other" && groups[typeGroup]) {
      groups[typeGroup].files.push({ id: file.id, name: file.name });
    }
  });

  // 只返回有文件的分组
  return Object.values(groups).filter((g) => g.files.length > 0);
}

// 将执行工件转换为树形数据
function convertArtifactsToTreeData(
  artifacts: ExecutionArtifact[]
): TreeDataNode[] {
  const root: Record<string, TreeDataNode> = {};

  artifacts.forEach((artifact) => {
    // 跳过没有 file_path 的工件
    if (!artifact.file_path) {
      console.warn("工件缺少 file_path:", artifact);
      return;
    }
    const pathParts = artifact.file_path.split("/").filter(Boolean);
    let currentLevel = root;

    pathParts.forEach((part, index) => {
      const isFile = index === pathParts.length - 1;
      const key = pathParts.slice(0, index + 1).join("/");

      if (!currentLevel[part]) {
        if (isFile) {
          currentLevel[part] = {
            title: part,
            key: `artifact-${artifact.id}`,
            isLeaf: true,
            icon: <FileOutlined />,
          };
        } else {
          currentLevel[part] = {
            title: part,
            key: `folder-${key}`,
            icon: <FolderOutlined />,
            children: [],
          };
        }
      }

      if (!isFile && currentLevel[part].children) {
        const children = currentLevel[part].children as TreeDataNode[];
        const childMap: Record<string, TreeDataNode> = {};
        children.forEach((child) => {
          const childTitle = child.title as string;
          childMap[childTitle] = child;
        });
        currentLevel = childMap as Record<string, TreeDataNode>;
      }
    });
  });

  // 将 map 转换为数组
  const convertMapToArray = (
    map: Record<string, TreeDataNode>
  ): TreeDataNode[] => {
    return Object.values(map).map((node) => {
      if (node.children && Array.isArray(node.children)) {
        const childMap: Record<string, TreeDataNode> = {};
        (node.children as TreeDataNode[]).forEach((child) => {
          const childTitle = child.title as string;
          childMap[childTitle] = child;
        });
        return {
          ...node,
          children: convertMapToArray(childMap),
        };
      }
      return node;
    });
  };

  return convertMapToArray(root);
}

// 将执行工件按类型分组
function groupArtifactsByType(
  artifacts: ExecutionArtifact[]
): fileGroupProps[] {
  const groups: Record<string, fileGroupProps> = {
    pdf: { id: 1, type: "pdf", name: "Pdf Type", expanded: true, files: [] },
    excel: {
      id: 2,
      type: "excel",
      name: "Excel Type",
      expanded: true,
      files: [],
    },
    other: {
      id: 3,
      type: "other",
      name: "Code Files",
      expanded: true,
      files: [],
    },
  };

  artifacts.forEach((artifact) => {
    // 跳过没有 file_name 的工件
    if (!artifact.file_name) {
      return;
    }
    const ext = artifact.file_name.split(".").pop()?.toLowerCase();

    if (ext === "pdf") {
      groups.pdf.files.push({
        id: artifact.id as unknown as number,
        name: artifact.file_name,
      });
    } else if (["xlsx", "xls", "csv"].includes(ext || "")) {
      groups.excel.files.push({
        id: artifact.id as unknown as number,
        name: artifact.file_name,
      });
    } else if (
      ["py", "js", "ts", "tsx", "jsx", "html", "css", "json"].includes(
        ext || ""
      )
    ) {
      groups.other.files.push({
        id: artifact.id as unknown as number,
        name: artifact.file_name,
      });
    }
  });

  // 只返回有文件的分组
  return Object.values(groups).filter((g) => g.files.length > 0);
}

const Delivery = () => {
  const appRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { project } = useAppContext();

  // 从路由 state 获取 executionRoundId 和 projectId
  const { executionRoundId, projectId: stateProjectId } = (location.state ||
    {}) as {
    executionRoundId?: string;
    projectId?: number;
  };

  console.log("Delivery 页面 state:", {
    executionRoundId,
    projectId: stateProjectId,
  });

  // API 数据状态
  const [stats, setStats] = useState<ProjectStats | null>(null);
  const [treeData, setTreeData] = useState<TreeDataNode[]>([]);
  const [fileItems, setFileItems] = useState<fileGroupProps[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentProjectId, setCurrentProjectId] = useState<number | null>(null);

  const prevProjectIdRef = useRef<number | null>(null);

  // 当 project 变化时更新 projectId，优先使用 state 传递的 projectId
  useEffect(() => {
    const targetProjectId = stateProjectId || project?.id;
    if (targetProjectId && targetProjectId !== prevProjectIdRef.current) {
      setCurrentProjectId(targetProjectId);
      prevProjectIdRef.current = targetProjectId;
    }
  }, [project, stateProjectId]);

  // 当 project 更新时，获取执行快照
  useEffect(() => {
    if (project?.executionSnapshot) {
      console.log("Delivery 页面执行数据快照:", {
        executionRoundId: project.executionSnapshot.executionRoundId,
        status: project.executionSnapshot.status,
        totalTokens: project.executionSnapshot.totalTokens,
        timelineEventsCount:
          project.executionSnapshot.timelineEvents?.length || 0,
        executionRecordsCount:
          project.executionSnapshot.executionRecords?.length || 0,
        artifactsCount: project.executionSnapshot.artifacts?.length || 0,
        // 示例：显示最近的 agent 事件
        recentAgentEvents: (project.executionSnapshot.timelineEvents || [])
          .filter(
            (e: any) =>
              e.eventType === "agent_start" || e.eventType === "agent_end"
          )
          .slice(0, 5)
          .map((e: any) => ({
            type: e.eventType,
            message: e.message,
            timestamp: e.timestamp,
          })),
      });
    }
  }, [project]);

  // 加载数据 - 优先使用 executionRoundId
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);

        // 如果有 executionRoundId，优先使用执行数据
        if (executionRoundId) {
          console.log("使用 executionRoundId 获取数据:", executionRoundId);

          const [executionRoundData, artifactsData] = await Promise.all([
            getExecutionRound(executionRoundId).catch((err) => {
              console.warn("获取执行轮次失败:", err);
              return null;
            }),
            getExecutionArtifacts(executionRoundId).catch((err) => {
              console.warn("获取执行工件失败:", err);
              return [];
            }),
          ]);

          console.log("执行轮次数据:", executionRoundData);
          console.log("执行工件:", artifactsData);

          // 转换执行数据为统计格式
          if (executionRoundData) {
            const durationSecs = executionRoundData.duration_seconds || 0;
            const hours = Math.floor(durationSecs / 3600);
            const mins = Math.floor((durationSecs % 3600) / 60);
            setStats({
              memberCount: 1, // Agent 数量
              runTime: `${hours}h${mins}mins`,
              creditsUsage: executionRoundData.total_tokens || 0,
              totalCost: executionRoundData.total_cost_usd || 0,
              progress: executionRoundData.status === "completed" ? 100 : 0,
              progressTotal: 100,
            });
          }

          // 转换工件为树形数据
          if (artifactsData && artifactsData.length > 0) {
            const convertedTree = convertArtifactsToTreeData(artifactsData);
            setTreeData(convertedTree);

            const groupedFiles = groupArtifactsByType(artifactsData);
            setFileItems(groupedFiles);
          } else {
            setTreeData([]);
            setFileItems([]);
          }

          setLoading(false);
          return;
        }

        // Fallback: 使用 projectId
        let projectIdToUse = currentProjectId;
        if (!projectIdToUse) {
          const projects = await projectApi.getProjects();
          if (projects.length > 0) {
            projectIdToUse = projects[0].id;
            setCurrentProjectId(projectIdToUse);
          } else {
            // 没有项目，显示空状态
            setLoading(false);
            return;
          }
        }

        console.log("使用 projectId 获取数据:", projectIdToUse);

        const [statsData, fileTreeData, filesData] = await Promise.all([
          projectApi.getProjectStats(projectIdToUse).catch((err) => {
            console.warn("获取项目统计失败:", err);
            return null;
          }),
          fileApi.getFileTree(projectIdToUse).catch((err) => {
            console.warn("获取文件树失败:", err);
            return {
              totalFiles: 0,
              folders: [],
              rootFiles: [],
              artifactFolders: [],
              artifactFiles: [],
              artifactCount: 0,
            };
          }),
          fileApi.getFiles({ project: projectIdToUse }).catch((err) => {
            console.warn("获取文件列表失败:", err);
            return [];
          }),
        ]);

        setStats(statsData);

        const convertedTree = convertToTreeData(
          fileTreeData?.folders || [],
          fileTreeData?.rootFiles || [],
          fileTreeData?.artifactFolders || [],
          fileTreeData?.artifactFiles || []
        );
        setTreeData(convertedTree);

        const groupedFiles = groupFilesByType(filesData || []);
        setFileItems(groupedFiles);
      } catch (err) {
        console.error("获取数据失败:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [executionRoundId, currentProjectId]);

  const onSelect: DirectoryTreeProps["onSelect"] = (keys, info) => {
    console.log("Trigger Select", keys, info);
  };

  const onExpand: DirectoryTreeProps["onExpand"] = (keys, info) => {
    console.log("Trigger Expand", keys, info);
  };

  const toggleExpand = (id: number) => {
    setFileItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, expanded: !item.expanded } : item
      )
    );
  };

  // 解析 runTime 字符串
  const parseRunTime = (runTime: string) => {
    const match = runTime.match(/(\d+)h(\d+)mins?/);
    if (match) {
      return { hours: parseInt(match[1]), minutes: parseInt(match[2]) };
    }
    const hoursMatch = runTime.match(/(\d+)\s*h/);
    const minsMatch = runTime.match(/(\d+)\s*min/);
    return {
      hours: hoursMatch ? parseInt(hoursMatch[1]) : 0,
      minutes: minsMatch ? parseInt(minsMatch[1]) : 0,
    };
  };

  const runTimeData = stats
    ? parseRunTime(stats.runTime)
    : { hours: 0, minutes: 0 };

  return (
    <>
      {loading ? (
        <Loading />
      ) : (
        <PageTransition>
          <div className={styles.deliveryContainer} ref={appRef}>
            <div className={styles.deliveryBox}>
              {/* header */}
              <div className={styles.deliveryHeader}>
                <div className={styles.headerItem}>
                  <div className={styles.headerItemNumber}>
                    <Statistic
                      value={stats?.memberCount ?? 0}
                      valueStyle={{
                        fontSize: "50px",
                        fontWeight: "600",
                        color: "var(--v-text-primary-color)",
                      }}
                      formatter={formatter}
                    />
                  </div>
                  <div className={styles.headerItemText}>Member</div>
                </div>
                <div className={styles.headerItem}>
                  <div className={styles.headerItemBody}>
                    <div className={styles.headerItemNumber}>
                      <Statistic
                        value={runTimeData.hours}
                        valueStyle={{
                          fontSize: "50px",
                          fontWeight: "600",
                          color: "var(--v-text-primary-color)",
                        }}
                        formatter={formatter}
                      />
                    </div>
                    <div className={styles.headerItemTime}>h</div>
                    <div className={styles.headerItemNumber}>
                      <Statistic
                        value={runTimeData.minutes}
                        valueStyle={{
                          fontSize: "50px",
                          fontWeight: "600",
                          color: "var(--v-text-primary-color)",
                        }}
                        formatter={formatter}
                      />
                    </div>
                    <div className={styles.headerItemTime}>mins</div>
                  </div>

                  <div className={styles.headerItemText}>Run Time</div>
                </div>
                <div className={styles.headerItem}>
                  <Statistic
                    value={stats?.creditsUsage ?? 0}
                    valueStyle={{
                      fontSize: "50px",
                      fontWeight: "600",
                      color: "var(--v-text-primary-color)",
                    }}
                    formatter={formatter}
                  />
                  <div className={styles.headerItemText}>Credits Usage</div>
                </div>
                <div className={styles.headerItem}>
                  <div className={styles.headerItemBody}>
                    <div className={styles.headerItemUnit}>$</div>
                    <Statistic
                      value={stats?.totalCost ?? 0}
                      valueStyle={{
                        fontSize: "50px",
                        fontWeight: "600",
                        color: "var(--v-text-primary-color)",
                      }}
                      formatter={formatter}
                    />
                  </div>

                  <div className={styles.headerItemText}>Run Time</div>
                </div>
                <div className={styles.headerItem}>
                  <Statistic
                    value={stats?.creditsUsage ?? 0}
                    valueStyle={{
                      fontSize: "50px",
                      fontWeight: "600",
                      color: "var(--v-text-primary-color)",
                    }}
                    formatter={formatter}
                  />
                  <div className={styles.headerItemText}>Credits Usage</div>
                </div>
                <div className={styles.headerItem}>
                  <div className={styles.headerItemBody}>
                    <div className={styles.headerItemUnit}>$</div>
                    <Statistic
                      value={stats?.totalCost ?? 0}
                      valueStyle={{
                        fontSize: "50px",
                        fontWeight: "600",
                        color: "var(--v-text-primary-color)",
                      }}
                      formatter={costFormatter}
                    />
                  </div>
                </div>
                <div className={styles.deliveryBody}>
                  <div className={styles.treeBody}>
                    <div className={styles.deliveryBodyHeader}>
                      <div className={styles.bodyHeaderItem}>
                        <div className={styles.headerItemTitle}>文件目录</div>
                        <DownLoadButton />
                      </div>
                    </div>
                    <div
                      className={`${styles.deliveryDetail} ${styles.fileTreeBody}`}
                    >
                      {treeData.length === 0 ? (
                        <div className={styles.emptyState}>
                          <Empty description="暂无数据" />
                        </div>
                      ) : (
                        <DirectoryTree
                          multiple
                          defaultExpandAll
                          onSelect={onSelect}
                          onExpand={onExpand}
                          treeData={treeData}
                          className={styles.customTree}
                        />
                      )}
                    </div>
                  </div>
                  <div className={styles.fileBody}>
                    <div className={styles.deliveryBodyHeader}>
                      <div className={styles.bodyHeaderItem}>
                        <div className={styles.headerItemTitle}>交付文件</div>
                        <DownLoadButton />
                      </div>
                    </div>
                    <div className={styles.deliveryDetail}>
                      {fileItems.length === 0 ? (
                        <div className={styles.emptyState}>
                          <Empty description="暂无数据" />
                        </div>
                      ) : (
                        <>
                          {fileItems.map((item) => {
                            return (
                              <div className={styles.fileItem} key={item.id}>
                                <div className={styles.fileItemHeader}>
                                  <div className={styles.fileTypeName}>
                                    {item.name}
                                  </div>
                                  <div
                                    className={styles.fileTypeIcon}
                                    onClick={() => toggleExpand(item.id)}
                                  >
                                    {item.expanded ? (
                                      <UpOutlined />
                                    ) : (
                                      <DownOutlined />
                                    )}
                                  </div>
                                </div>
                                {item.expanded && (
                                  <div
                                    className={`${styles.deliveryFileList} ${
                                      item.expanded ? styles.expanded : ""
                                    }`}
                                  >
                                    <div
                                      className={styles.deliveryFileListInner}
                                    >
                                      {item.files.map((file, index) => (
                                        <div
                                          key={file.id}
                                          className={styles.deliveryFileItem}
                                          style={
                                            {
                                              "--item-index": index,
                                            } as React.CSSProperties
                                          }
                                        >
                                          {item.type === "pdf" && (
                                            <FilePdfFilled
                                              className={`${styles.fileIcon} ${styles.pdfIcon}`}
                                            />
                                          )}
                                          {item.type === "excel" && (
                                            <FileExcelFilled
                                              className={`${styles.fileIcon} ${styles.csvIcon}`}
                                            />
                                          )}
                                          <div
                                            className={styles.deliveryFileName}
                                          >
                                            {file.name}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </div>
                  <div className={styles.previewBody}>
                    <div className={styles.deliveryBodyHeader}>
                      <div className={styles.bodyHeaderItem}>
                        <div className={styles.headerItemTitle}>Preview</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </PageTransition>
      )}
    </>
  );
};

export default Delivery;
