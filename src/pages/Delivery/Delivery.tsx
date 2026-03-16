import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Statistic, Tree, Empty, Spin } from "antd";
import {
  DownOutlined,
  UpOutlined,
  FilePdfFilled,
  FileExcelFilled,
} from "@ant-design/icons";
import CountUp from "react-countup";
import type { StatisticProps, TreeDataNode, GetProps } from "antd";
import styles from "./Delivery.module.css";
import { projectApi, fileApi } from "@/api";
import {
  getExecutionRound,
  getExecutionArtifacts,
  getArtifactContent,
  getExecutionPreview,
  getLatestExecutionRound,
} from "@/api/execution";
import type {
  ExecutionArtifact,
  PreviewSession,
  DeliveryManifest,
  DeliveryDeliverable,
  DeliveryItemEntry,
} from "@/api/execution";
import type { ProjectStats, File as ApiFile } from "@/api";
import type { fileGroupProps } from "@/type/delivery";
import { useAppContext } from "@/contexts/AppContext";
import ReactMarkdown from "react-markdown";
import Loading from "@/components/Loading/Loading";
import DownLoadButton from "@/components/DownLoadButton/DownLoadButton";
import PageTransition from "@/components/PageTransition/PageTransition";
import {
  convertToTreeData,
  convertArtifactsToTreeData,
} from "@/utils/fileTreeUtils";

// 从 JSON/Python dict 字符串中提取 Markdown 内容
function extractMarkdownFromWrapper(content: string): string {
  // 尝试匹配 Python dict 格式: {'type': 'result', 'result': '...'}
  const pythonResultMatch = content.match(
    /['"]result['"]\s*:\s*['"]([\s\S]*)['"]\s*\}/,
  );
  if (pythonResultMatch) {
    // 处理转义字符
    return pythonResultMatch[1]
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }

  // 尝试 JSON 格式: {"type": "result", "result": "..."}
  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed.result === "string") {
      return parsed.result;
    }
    // 也处理 content 字段
    if (parsed && typeof parsed.content === "string") {
      return parsed.content;
    }
  } catch {
    // 不是 JSON，返回原内容
  }

  return content;
}

// 预览类型
type PreviewType =
  | "website"
  | "image"
  | "pdf"
  | "code"
  | "text"
  | "markdown"
  | "none";

// 根据文件扩展名判断预览类型
function getPreviewType(fileName: string): PreviewType {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (!ext) return "none";

  // 图片
  if (["png", "jpg", "jpeg", "gif", "svg", "webp", "ico"].includes(ext)) {
    return "image";
  }
  // PDF
  if (ext === "pdf") {
    return "pdf";
  }
  // 代码文件
  if (
    [
      "js",
      "ts",
      "tsx",
      "jsx",
      "py",
      "css",
      "scss",
      "less",
      "json",
      "xml",
      "yaml",
      "yml",
      "sh",
      "bash",
      "sql",
    ].includes(ext)
  ) {
    return "code";
  }
  // HTML - 特殊处理，可以作为网站预览
  if (ext === "html" || ext === "htm") {
    return "website";
  }
  // Markdown 文件
  if (ext === "md") {
    return "markdown";
  }
  // 文本文件
  if (["txt", "log", "csv"].includes(ext)) {
    return "text";
  }
  return "none";
}

const formatter: StatisticProps["formatter"] = (value) => (
  <CountUp end={value as number} separator="," />
);

// Cost formatter with 2 decimal places
const costFormatter: StatisticProps["formatter"] = (value) => (
  <CountUp end={value as number} decimals={2} separator="," />
);

type DirectoryTreeProps = GetProps<typeof Tree.DirectoryTree>;

const { DirectoryTree } = Tree;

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

// 将执行工件按类型分组
function groupArtifactsByType(
  artifacts: ExecutionArtifact[],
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
        ext || "",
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
  const [searchParams] = useSearchParams();
  const { project } = useAppContext();

  // 从路由 state 或 URL 参数获取 executionRoundId 和 projectId
  const stateData = (location.state || {}) as {
    executionRoundId?: string;
    projectId?: number;
  };

  // 优先使用 URL 参数，其次使用路由 state
  const initialExecutionRoundId =
    searchParams.get("executionRoundId") || stateData.executionRoundId;
  const [executionRoundId, setExecutionRoundId] = useState<string | undefined>(
    initialExecutionRoundId,
  );
  const stateProjectId = searchParams.get("projectId")
    ? parseInt(searchParams.get("projectId")!, 10)
    : stateData.projectId;

  console.log("Delivery 页面参数:", {
    executionRoundId,
    projectId: stateProjectId,
    source: searchParams.get("executionRoundId") ? "URL" : "state",
  });

  // API 数据状态
  const [stats, setStats] = useState<ProjectStats | null>(null);
  const [treeData, setTreeData] = useState<TreeDataNode[]>([]);
  const [fileItems, setFileItems] = useState<fileGroupProps[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentProjectId, setCurrentProjectId] = useState<number | null>(null);

  // 预览相关状态
  const [artifacts, setArtifacts] = useState<ExecutionArtifact[]>([]);
  const [selectedArtifact, setSelectedArtifact] =
    useState<ExecutionArtifact | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<PreviewType>("none");
  const [previewContent, setPreviewContent] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // 网站页面入口列表（多个 HTML 页面）
  const [pageEntries, setPageEntries] = useState<ExecutionArtifact[]>([]);

  // 网站访问链接（静态网站或框架网站）
  const [websiteUrl, setWebsiteUrl] = useState<string | null>(null);
  const [websiteType, setWebsiteType] = useState<"static" | "dynamic" | null>(
    null,
  );
  const [previewSession, setPreviewSession] = useState<PreviewSession | null>(
    null,
  );

  // Delivery manifest (LLM-analyzed)
  const [deliveryManifest, setDeliveryManifest] =
    useState<DeliveryManifest | null>(null);
  const [sourceFilesExpanded, setSourceFilesExpanded] = useState(false);

  // 项目信息
  const [projectName, setProjectName] = useState<string>("");
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [requirementsPassed, setRequirementsPassed] = useState<{
    passed: number;
    total: number;
  } | null>(null);

  const prevProjectIdRef = useRef<number | null>(null);

  // CDN 基础 URL
  const cdnBaseUrl =
    import.meta.env.VITE_CDN_BASE_URL ||
    "https://d26rgfbarpilag.cloudfront.net";

  // 选择文件进行预览
  const handleSelectArtifact = useCallback(
    async (artifact: ExecutionArtifact) => {
      setSelectedArtifact(artifact);
      const type = getPreviewType(artifact.file_name);
      setPreviewType(type);
      setPreviewContent(null);

      if (type === "none") {
        setPreviewUrl(null);
        return;
      }

      // 对于网站类型
      if (type === "website") {
        if (
          previewSession?.preview_url &&
          previewSession.status === "running"
        ) {
          // 动态应用：preview 服务在 HTTP 端口运行，
          // HTTPS 页面无法在 iframe 中加载 HTTP URL（mixed content），
          // 不设置 previewUrl，渲染区会显示引导提示
          console.log(
            "动态应用预览运行中，引导用户点击访问网站:",
            previewSession.preview_url,
          );
          setPreviewUrl(null);
          return;
        }
        // 回退到 CDN URL（纯静态站点）
        const url =
          artifact.download_url ||
          (artifact.s3_key ? `${cdnBaseUrl}/${artifact.s3_key}` : null);
        if (url) {
          console.log("使用 CDN URL:", url);
          setPreviewUrl(url);
          return;
        }
      }

      // 对于图片、PDF，使用 CDN URL
      if (type === "image" || type === "pdf") {
        const url =
          artifact.download_url ||
          (artifact.s3_key ? `${cdnBaseUrl}/${artifact.s3_key}` : null);
        if (url) {
          setPreviewUrl(url);
          return;
        }
      }

      // 对于代码、文本和 Markdown，获取内容
      if (type === "code" || type === "text" || type === "markdown") {
        setPreviewLoading(true);
        try {
          const contentResponse = await getArtifactContent(artifact.id);
          setPreviewContent(contentResponse.content);
          setPreviewUrl(null);
        } catch (err) {
          console.error("获取文件内容失败:", err);
          // 回退到 CDN URL
          const fallbackUrl =
            artifact.download_url ||
            (artifact.s3_key ? `${cdnBaseUrl}/${artifact.s3_key}` : null);
          if (fallbackUrl) {
            setPreviewUrl(fallbackUrl);
          }
        } finally {
          setPreviewLoading(false);
        }
      }
    },
    [cdnBaseUrl, previewSession],
  );

  // 点击页面 tab 时同步切换预览和 websiteUrl
  const handlePageTabClick = useCallback(
    (artifact: ExecutionArtifact) => {
      handleSelectArtifact(artifact);
      // 静态站点同步"访问网站"URL
      if (websiteType === "static") {
        const url =
          artifact.download_url ||
          (artifact.s3_key ? `${cdnBaseUrl}/${artifact.s3_key}` : null);
        if (url) setWebsiteUrl(url);
      }
    },
    [handleSelectArtifact, websiteType, cdnBaseUrl],
  );

  // 当 project 变化时更新 projectId 和项目名称
  useEffect(() => {
    const targetProjectId = stateProjectId || project?.id;
    if (targetProjectId && targetProjectId !== prevProjectIdRef.current) {
      setCurrentProjectId(targetProjectId);
      prevProjectIdRef.current = targetProjectId;
    }
    // 从 project 上下文补充名称（如果 executionRound 没有提供）
    if (project?.name && !projectName) {
      setProjectName(project.name);
    }
  }, [project, stateProjectId, projectName]);

  // 当 project 更新时，获取执行快照
  useEffect(() => {
    if (project?.executionSnapshot) {
      const snapshot = project.executionSnapshot;
      const timelineEvents = snapshot.timelineEvents || [];

      // 定义 TimelineEvent 类型（如果需要）
      type TimelineEvent = {
        eventType: string;
        message?: string;
        timestamp: string;
        agentName?: string;
        [key: string]: unknown;
      };

      const recentAgentEvents = timelineEvents
        .filter(
          (event: TimelineEvent) =>
            event.eventType === "agent_start" ||
            event.eventType === "agent_end",
        )
        .slice(0, 5)
        .map((event: TimelineEvent) => ({
          type: event.eventType,
          message: event.message || "",
          timestamp: event.timestamp,
        }));

      console.log("Delivery 页面执行数据快照:", {
        executionRoundId: snapshot.executionRoundId,
        status: snapshot.status,
        totalTokens: snapshot.totalTokens,
        totalCostUsd: snapshot.totalCostUsd,
        timelineEventsCount: timelineEvents.length,
        executionRecordsCount: snapshot.executionRecords?.length || 0,
        artifactsCount: snapshot.artifacts?.length || 0,
        recentAgentEvents,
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

          const [executionRoundData, artifactsData, previewData] =
            await Promise.all([
              getExecutionRound(executionRoundId).catch((err) => {
                console.warn("获取执行轮次失败:", err);
                return null;
              }),
              getExecutionArtifacts(executionRoundId).catch((err) => {
                console.warn("获取执行工件失败:", err);
                return [];
              }),
              getExecutionPreview(executionRoundId).catch((err) => {
                console.warn("获取预览会话失败:", err);
                return null;
              }),
            ]);

          console.log("执行轮次数据:", executionRoundData);
          console.log("执行工件:", artifactsData);
          console.log("预览会话:", previewData);

          // 设置预览会话
          setPreviewSession(previewData);

          // 动态应用（frontend/backend/fullstack）使用容器预览 URL
          // 静态站点使用 CDN URL（更可靠，HTTPS，与 iframe 预览一致）
          if (
            previewData?.preview_url &&
            previewData.status === "running" &&
            previewData.preview_type !== "static"
          ) {
            console.log(
              "使用后端预览 URL (动态应用):",
              previewData.preview_url,
            );
            setWebsiteUrl(previewData.preview_url);
            setWebsiteType("dynamic");
          }

          // 存储项目信息
          if (executionRoundData) {
            setProjectName(executionRoundData.project_name || "");
            setCompletedAt(executionRoundData.completed_at);
            if (executionRoundData.total_requirements > 0) {
              setRequirementsPassed({
                passed: executionRoundData.passed_requirements || 0,
                total: executionRoundData.total_requirements,
              });
            }
          }

          // 存储 delivery manifest
          if (executionRoundData?.delivery_manifest) {
            setDeliveryManifest(executionRoundData.delivery_manifest);
          }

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
            setArtifacts(artifactsData);
            const convertedTree = convertArtifactsToTreeData(artifactsData);
            setTreeData(convertedTree);

            const groupedFiles = groupArtifactsByType(artifactsData);
            setFileItems(groupedFiles);

            // === 构建入口页面列表 ===
            const apiEntryFiles: string[] = previewData?.entry_files || [];
            let entries: ExecutionArtifact[] = [];

            if (apiEntryFiles.length > 0) {
              // 优先使用 Claude Code 发现的入口
              for (const entryFile of apiEntryFiles) {
                const found = artifactsData.find(
                  (a) =>
                    a.file_path.endsWith(entryFile) ||
                    a.file_name === entryFile,
                );
                if (found) entries.push(found);
              }
            }

            // 回退：从 artifacts 中查找所有 HTML 文件
            if (entries.length === 0) {
              entries = artifactsData.filter((a) => {
                const ext = a.file_name.split(".").pop()?.toLowerCase();
                return ext === "html" || ext === "htm";
              });
              // 把 index.html 排到第一位
              entries.sort((a, b) => {
                if (a.file_name === "index.html") return -1;
                if (b.file_name === "index.html") return 1;
                return a.file_name.localeCompare(b.file_name);
              });
            }

            setPageEntries(entries);

            const entryHtml = entries[0] || null;

            // 静态站点（或无动态预览）使用 CDN URL 作为"访问网站"入口
            if (
              entryHtml &&
              (!previewData?.preview_url ||
                previewData.preview_type === "static" ||
                previewData.status !== "running")
            ) {
              const siteUrl =
                entryHtml.download_url ||
                (entryHtml.s3_key ? `${cdnBaseUrl}/${entryHtml.s3_key}` : null);
              if (siteUrl) {
                console.log("使用 CDN 静态网站 URL:", siteUrl);
                setWebsiteUrl(siteUrl);
                setWebsiteType("static");
              }
            }

            // 默认预览入口 HTML 或第一个可预览的文件
            if (entryHtml) {
              handleSelectArtifact(entryHtml);
            } else {
              const previewable = artifactsData.find(
                (a) => getPreviewType(a.file_name) !== "none",
              );
              if (previewable) {
                handleSelectArtifact(previewable);
              }
            }
          } else {
            setArtifacts([]);
            setTreeData([]);
            setFileItems([]);
            setPreviewUrl(null);
            setPreviewType("none");
            setSelectedArtifact(null);
            // 如果没有 artifacts 也没有后端预览 URL，清空
            if (!previewData?.preview_url) {
              setWebsiteUrl(null);
              setWebsiteType(null);
            }
          }

          setLoading(false);
          return;
        }

        // Fallback: 使用 projectId 查最新 execution round
        let projectIdToUse = currentProjectId;
        if (!projectIdToUse) {
          const projects = await projectApi.getProjects();
          if (projects.length > 0) {
            projectIdToUse = projects[0].id;
            setCurrentProjectId(projectIdToUse);
          } else {
            setLoading(false);
            return;
          }
        }

        console.log("使用 projectId 查最新 execution round:", projectIdToUse);

        // 尝试获取最新 execution round，用它走 execution 数据路径
        const latestRound = await getLatestExecutionRound(projectIdToUse).catch(
          (err) => {
            console.warn("获取最新执行轮次失败:", err);
            return null;
          },
        );

        if (latestRound?.id) {
          console.log("找到最新 execution round:", latestRound.id);
          // 只有值真正变化时才更新，避免 useEffect 无限循环
          if (latestRound.id !== executionRoundId) {
            setExecutionRoundId(latestRound.id);
            // 下一次 useEffect 触发会走 executionRoundId 路径
            setLoading(false);
            return;
          }
        }

        // 最终 fallback: 使用 projectId 的老文件 API
        console.log(
          "无 execution round，使用 projectId 获取文件:",
          projectIdToUse,
        );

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
          fileTreeData?.artifactFiles || [],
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [executionRoundId, currentProjectId, cdnBaseUrl]);

  const onSelect: DirectoryTreeProps["onSelect"] = (keys, info) => {
    console.log("Trigger Select", keys, info);
    // 从 key 中提取文件路径，查找对应的 artifact
    if (keys.length > 0) {
      const selectedKey = String(keys[0]);
      // key 格式可能是 "artifact-{id}" 或文件路径
      const artifact = artifacts.find(
        (a) =>
          a.id === selectedKey ||
          a.file_path === selectedKey ||
          `artifact-${a.id}` === selectedKey,
      );
      if (artifact) {
        handleSelectArtifact(artifact);
      }
    }
  };

  const onExpand: DirectoryTreeProps["onExpand"] = (keys, info) => {
    console.log("Trigger Expand", keys, info);
  };

  const toggleExpand = (id: number) => {
    setFileItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, expanded: !item.expanded } : item,
      ),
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
              {/* 项目信息 */}
              {projectName && (
                <div className={styles.projectInfo}>
                  <h1 className={styles.projectName}>{projectName}</h1>
                  <div className={styles.projectMetaRow}>
                    {completedAt && (
                      <span className={styles.metaItem}>
                        {new Date(completedAt).toLocaleDateString("zh-CN", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {" 完成"}
                      </span>
                    )}
                    {requirementsPassed && (
                      <span className={styles.metaItem}>
                        需求通过 {requirementsPassed.passed}/
                        {requirementsPassed.total}
                      </span>
                    )}
                    {artifacts.length > 0 && (
                      <span className={styles.metaItem}>
                        {artifacts.length} 个文件
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* 统计头部 */}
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
                    <div className={styles.headerItemUnit}>¥</div>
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
                  <div className={styles.headerItemText}>Cost</div>
                </div>
              </div>

              {/* 网站访问入口 */}
              {websiteUrl && (
                <div className={styles.websiteAccessCard}>
                  <div className={styles.websiteAccessContent}>
                    <div className={styles.websiteAccessIcon}>
                      {websiteType === "static" ? "🌐" : "🚀"}
                    </div>
                    <div className={styles.websiteAccessInfo}>
                      <div className={styles.websiteAccessTitle}>
                        {websiteType === "static"
                          ? "静态网站已就绪"
                          : previewSession?.preview_type === "frontend"
                            ? "前端应用已部署"
                            : previewSession?.preview_type === "backend"
                              ? "后端服务已部署"
                              : previewSession?.preview_type === "fullstack"
                                ? "全栈应用已部署"
                                : "应用已部署"}
                      </div>
                      <div className={styles.websiteAccessDesc}>
                        {websiteType === "static"
                          ? "静态网站，永久可访问"
                          : previewSession?.expires_at
                            ? `预览将于 ${new Date(previewSession.expires_at).toLocaleString()} 过期`
                            : "点击下方按钮访问您的网站"}
                      </div>
                    </div>
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.websiteAccessButton}
                    >
                      访问网站
                    </a>
                  </div>
                </div>
              )}

              {/* 预览构建中状态 */}
              {previewSession &&
                previewSession.status === "building" &&
                !websiteUrl && (
                  <div
                    className={`${styles.websiteAccessCard} ${styles.buildingCard}`}
                  >
                    <div className={styles.websiteAccessContent}>
                      <div className={styles.websiteAccessIcon}>⏳</div>
                      <div className={styles.websiteAccessInfo}>
                        <div className={styles.websiteAccessTitle}>
                          正在构建预览...
                        </div>
                        <div className={styles.websiteAccessDesc}>
                          {previewSession.status_message ||
                            "请稍候，预览正在准备中"}
                        </div>
                      </div>
                      <Spin />
                    </div>
                  </div>
                )}

              {/* ========== Manifest-based delivery view ========== */}
              {deliveryManifest?.status === "analyzed" &&
              deliveryManifest.deliverables.length > 0 ? (
                <div className={styles.manifestBody}>
                  {/* 左侧：交付物列表 + 源文件 */}
                  <div className={styles.manifestSidebar}>
                    {deliveryManifest.deliverables.map(
                      (deliverable: DeliveryDeliverable) => (
                        <div
                          key={deliverable.id}
                          className={styles.deliverableCard}
                        >
                          <div className={styles.deliverableHeader}>
                            <div className={styles.deliverableTitle}>
                              {deliverable.title}
                            </div>
                            <div className={styles.deliverableDesc}>
                              {deliverable.description}
                            </div>
                          </div>
                          <div className={styles.deliverableItems}>
                            {deliverable.items.map(
                              (item: DeliveryItemEntry, idx: number) => {
                                if (item.type === "summary" && item.content) {
                                  return (
                                    <div
                                      key={idx}
                                      className={styles.summaryContent}
                                    >
                                      <ReactMarkdown>
                                        {item.content}
                                      </ReactMarkdown>
                                    </div>
                                  );
                                }
                                if (item.type === "link" && item.url) {
                                  return (
                                    <a
                                      key={idx}
                                      href={item.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={styles.deliveryActionBtn}
                                    >
                                      {item.label}
                                    </a>
                                  );
                                }
                                if (
                                  item.type === "preview" &&
                                  item.artifact_id
                                ) {
                                  const artifact = artifacts.find(
                                    (a) => a.id === item.artifact_id,
                                  );
                                  return (
                                    <button
                                      key={idx}
                                      className={styles.deliveryActionBtn}
                                      onClick={() => {
                                        if (artifact)
                                          handleSelectArtifact(artifact);
                                      }}
                                    >
                                      {item.label}
                                    </button>
                                  );
                                }
                                if (
                                  item.type === "document" &&
                                  item.artifact_id
                                ) {
                                  const artifact = artifacts.find(
                                    (a) => a.id === item.artifact_id,
                                  );
                                  return (
                                    <button
                                      key={idx}
                                      className={styles.deliveryActionBtn}
                                      onClick={() => {
                                        if (artifact)
                                          handleSelectArtifact(artifact);
                                      }}
                                    >
                                      {item.label}
                                    </button>
                                  );
                                }
                                if (item.type === "download") {
                                  return (
                                    <button
                                      key={idx}
                                      className={styles.deliveryActionBtn}
                                      onClick={() => {
                                        /* TODO: batch download */
                                      }}
                                    >
                                      {item.label}
                                    </button>
                                  );
                                }
                                return null;
                              },
                            )}
                          </div>
                        </div>
                      ),
                    )}

                    {/* Collapsible source files */}
                    <div className={styles.sourceFilesSection}>
                      <div
                        className={styles.sourceFilesHeader}
                        onClick={() =>
                          setSourceFilesExpanded(!sourceFilesExpanded)
                        }
                      >
                        <span>
                          全部源文件 ({artifacts.length})
                        </span>
                        <span className={styles.sourceFilesToggle}>
                          {sourceFilesExpanded ? (
                            <UpOutlined />
                          ) : (
                            <DownOutlined />
                          )}
                        </span>
                        <DownLoadButton />
                      </div>
                      {sourceFilesExpanded && treeData.length > 0 && (
                        <div className={styles.sourceFilesTree}>
                          <DirectoryTree
                            multiple
                            defaultExpandAll
                            onSelect={onSelect}
                            onExpand={onExpand}
                            treeData={treeData}
                            className={styles.customTree}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 右侧：预览区 */}
                  <div className={styles.manifestMain}>
                    <div className={styles.manifestPreview}>
                      <div className={styles.deliveryBodyHeader}>
                        <div className={styles.bodyHeaderItem}>
                          <div className={styles.headerItemTitle}>
                            Preview
                            {selectedArtifact && (
                              <span className={styles.previewFileName}>
                                {" "}
                                - {selectedArtifact.file_name}
                              </span>
                            )}
                          </div>
                          {previewUrl && (
                            <a
                              href={previewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.previewLink}
                            >
                              在新窗口打开
                            </a>
                          )}
                        </div>
                      </div>
                      <div className={styles.previewContent}>
                        {previewLoading ? (
                          <div className={styles.emptyState}>
                            <Spin tip="加载中..." />
                          </div>
                        ) : previewType === "website" && previewUrl ? (
                          <iframe
                            src={previewUrl}
                            title="Preview"
                            className={styles.previewIframe}
                            sandbox="allow-scripts allow-same-origin"
                          />
                        ) : previewType === "image" && previewUrl ? (
                          <div className={styles.imagePreview}>
                            <img
                              src={previewUrl}
                              alt={selectedArtifact?.file_name || "Preview"}
                              className={styles.previewImage}
                            />
                          </div>
                        ) : previewType === "pdf" && previewUrl ? (
                          <iframe
                            src={previewUrl}
                            title="PDF Preview"
                            className={styles.previewIframe}
                          />
                        ) : previewType === "markdown" && previewContent ? (
                          <div className={styles.markdownPreview}>
                            <ReactMarkdown>
                              {extractMarkdownFromWrapper(previewContent)}
                            </ReactMarkdown>
                          </div>
                        ) : (previewType === "code" ||
                            previewType === "text") &&
                          previewContent ? (
                          <div className={styles.codePreview}>
                            <pre className={styles.codeContent}>
                              <code>{previewContent}</code>
                            </pre>
                          </div>
                        ) : (
                          <div className={styles.emptyState}>
                            <Empty
                              description={
                                artifacts.length > 0
                                  ? "点击左侧交付物进行预览"
                                  : "暂无文件"
                              }
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : deliveryManifest?.status === "analyzing" ? (
                /* Manifest is being generated */
                <div className={styles.manifestAnalyzing}>
                  <Spin size="large" />
                  <div className={styles.analyzingText}>
                    正在分析交付物...
                  </div>
                </div>
              ) : (
                /* ========== Fallback: legacy three-column layout ========== */
                <div className={styles.deliveryBody}>
                  <div className={styles.treeBody}>
                    <div className={styles.deliveryBodyHeader}>
                      <div className={styles.bodyHeaderItem}>
                        <div className={styles.headerItemTitle}>
                          文件目录
                        </div>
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
                        <div className={styles.headerItemTitle}>
                          交付文件
                        </div>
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
                          {fileItems.map((item) => (
                            <div
                              className={styles.fileItem}
                              key={item.id}
                            >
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
                                  className={`${styles.deliveryFileList} ${styles.expanded}`}
                                >
                                  <div
                                    className={
                                      styles.deliveryFileListInner
                                    }
                                  >
                                    {item.files.map((file, index) => (
                                      <div
                                        key={file.id}
                                        className={
                                          styles.deliveryFileItem
                                        }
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
                                          className={
                                            styles.deliveryFileName
                                          }
                                        >
                                          {file.name}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                  <div className={styles.previewBody}>
                    <div className={styles.deliveryBodyHeader}>
                      <div className={styles.bodyHeaderItem}>
                        <div className={styles.headerItemTitle}>
                          Preview
                          {pageEntries.length <= 1 &&
                            selectedArtifact && (
                              <span className={styles.previewFileName}>
                                {" "}
                                - {selectedArtifact.file_name}
                              </span>
                            )}
                        </div>
                        {previewUrl && (
                          <a
                            href={previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.previewLink}
                          >
                            在新窗口打开
                          </a>
                        )}
                      </div>
                      {pageEntries.length > 1 && (
                        <div className={styles.pageTabs}>
                          {pageEntries.map((entry) => (
                            <button
                              key={entry.id}
                              className={`${styles.pageTab} ${
                                selectedArtifact?.id === entry.id
                                  ? styles.pageTabActive
                                  : ""
                              }`}
                              onClick={() => handlePageTabClick(entry)}
                            >
                              {entry.file_name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className={styles.previewContent}>
                      {previewLoading ? (
                        <div className={styles.emptyState}>
                          <Spin tip="加载中..." />
                        </div>
                      ) : previewType === "website" && previewUrl ? (
                        <iframe
                          src={previewUrl}
                          title="Website Preview"
                          className={styles.previewIframe}
                          sandbox="allow-scripts allow-same-origin"
                        />
                      ) : previewType === "website" &&
                        !previewUrl &&
                        previewSession?.preview_url &&
                        previewSession.status === "running" ? (
                        <div className={styles.emptyState}>
                          <div style={{ textAlign: "center" }}>
                            <div
                              style={{
                                fontSize: 48,
                                marginBottom: 16,
                              }}
                            >
                              🚀
                            </div>
                            <div
                              style={{
                                fontSize: 16,
                                fontWeight: 500,
                                marginBottom: 8,
                              }}
                            >
                              应用正在运行中
                            </div>
                            <div
                              style={{
                                color: "#666",
                                marginBottom: 16,
                              }}
                            >
                              请点击上方「访问网站」按钮在新窗口中查看
                            </div>
                            <a
                              href={previewSession.preview_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "inline-block",
                                padding: "8px 24px",
                                backgroundColor: "#1890ff",
                                color: "#fff",
                                borderRadius: 6,
                                textDecoration: "none",
                                fontSize: 14,
                              }}
                            >
                              访问网站
                            </a>
                          </div>
                        </div>
                      ) : previewType === "image" && previewUrl ? (
                        <div className={styles.imagePreview}>
                          <img
                            src={previewUrl}
                            alt={
                              selectedArtifact?.file_name || "Preview"
                            }
                            className={styles.previewImage}
                          />
                        </div>
                      ) : previewType === "pdf" && previewUrl ? (
                        <iframe
                          src={previewUrl}
                          title="PDF Preview"
                          className={styles.previewIframe}
                        />
                      ) : previewType === "markdown" &&
                        previewContent ? (
                        <div className={styles.markdownPreview}>
                          <ReactMarkdown>
                            {extractMarkdownFromWrapper(previewContent)}
                          </ReactMarkdown>
                        </div>
                      ) : (previewType === "code" ||
                          previewType === "text") &&
                        previewContent ? (
                        <div className={styles.codePreview}>
                          <pre className={styles.codeContent}>
                            <code>{previewContent}</code>
                          </pre>
                        </div>
                      ) : (
                        <div className={styles.emptyState}>
                          <Empty
                            description={
                              artifacts.length > 0
                                ? "点击左侧文件进行预览"
                                : "暂无文件"
                            }
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </PageTransition>
      )}
    </>
  );
};

export default Delivery;
