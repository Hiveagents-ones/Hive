import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Statistic, Tree, Empty, Spin } from "antd";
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
} from "@/api/execution";
import type { ProjectStats, File as ApiFile } from "@/api";
import DeliverableCards from "./DeliverableCards";
import { projectNeedsWebPreview } from "./needsWebPreview";
import type { fileGroupProps } from "@/type/delivery";
// 实际后端 acceptance_map 数据结构（来自 AcceptanceValidator）
interface AcceptanceCheck {
  name: string;
  phase: string;
  passed: boolean;
  reason: string;
}
interface PerRequirementResult {
  score: number;
  passed: boolean;
  reason: string;
  content?: string;  // 需求原文（后端enrichment填充）
}
interface RawAcceptanceMap {
  score: number;
  status: string;
  report_s3_key?: string;
  per_requirement: Record<string, PerRequirementResult>;
  checks: AcceptanceCheck[];
  recommendations: string[];
  user_experience: { score: number };
}
import { useAppContext } from "@/contexts/AppContext";
import ReactMarkdown from "react-markdown";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";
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
  const { project, handleApiError } = useAppContext();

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
  const [, setFileItems] = useState<fileGroupProps[]>([]);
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

  // 验收报告相关
  const [acceptanceMap, setAcceptanceMap] = useState<RawAcceptanceMap | null>(null);
  const [acceptanceReportUrl, setAcceptanceReportUrl] = useState<string | null>(null);
  const [checksExpanded, setChecksExpanded] = useState(false);

  // Tab: "pages" (default for web) or "source" or "acceptance"
  const [activeDeliveryTab, setActiveDeliveryTab] = useState<
    "pages" | "source" | "acceptance"
  >("pages");
  // Currently viewed page index (in pageEntries)
  const [activePageIndex, setActivePageIndex] = useState(0);
  // 设备预览模式
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile" | "tablet">("desktop");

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
    async (
      artifact: ExecutionArtifact,
      // Optional override — fetchData has the fresh previewData in a
      // local variable BEFORE the previewSession state actually commits,
      // and the useCallback closure still references the prior (often
      // null) previewSession. Letting the caller pass the freshly-fetched
      // value fixes that race; existing callers (tree click handler etc.)
      // just omit the arg and continue to read from React state.
      previewOverride?: PreviewSession | null,
    ) => {
      const session = previewOverride ?? previewSession;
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
          session?.preview_url &&
          session.status === "running"
        ) {
          // 动态应用：preview 走 https://p{hash}.{PREVIEW_DOMAIN}/
          // 通配符子域名反代，可以直接在 iframe 里加载。
          console.log(
            "动态应用预览运行中:",
            session.preview_url,
          );
          setPreviewUrl(session.preview_url);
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

          // 存储验收报告数据
          if (executionRoundData?.acceptance_map) {
            setAcceptanceMap(executionRoundData.acceptance_map as unknown as RawAcceptanceMap);
          }
          if (executionRoundData?.acceptance_report_url) {
            setAcceptanceReportUrl(executionRoundData.acceptance_report_url);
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

            // 默认预览入口 HTML 或第一个可预览的文件 — 把刚拉到的
            // previewData 显式传过去,避免 useCallback 闭包还停留在
            // previewSession=null 时的旧值导致 fallback 到 CDN URL
            // (静态 index.html 在 CDN 上 absolute /assets 引用会失效)。
            if (entryHtml) {
              handleSelectArtifact(entryHtml, previewData);
            } else {
              const previewable = artifactsData.find(
                (a) => getPreviewType(a.file_name) !== "none",
              );
              if (previewable) {
                handleSelectArtifact(previewable, previewData);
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
        handleApiError(err);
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

              {/* 多服务入口列表（用户端/管理后台/商户端等） */}
              {previewSession?.services &&
                previewSession.services.length > 0 && (
                <div className={styles.servicesList}>
                  <div className={styles.servicesListTitle}>
                    项目入口（{previewSession.services.length}）
                  </div>
                  {previewSession.services.map((svc) => (
                    <div key={svc.slug} className={styles.serviceItem}>
                      <div className={styles.serviceItemHeader}>
                        <span className={styles.serviceItemIcon}>
                          {svc.type === "frontend" ? "🖥️" : "🔌"}
                        </span>
                        <span className={styles.serviceItemLabel}>
                          {svc.label}
                          {svc.is_primary && (
                            <span className={styles.servicePrimaryBadge}>
                              主入口
                            </span>
                          )}
                        </span>
                        <a
                          href={svc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.serviceItemLink}
                        >
                          打开 →
                        </a>
                      </div>
                      {svc.description && (
                        <div className={styles.serviceItemDesc}>
                          {svc.description}
                        </div>
                      )}
                      {svc.credentials && svc.credentials.length > 0 && (
                        <div className={styles.serviceItemCreds}>
                          {svc.credentials.map((c, idx) => (
                            <div key={idx} className={styles.credRow}>
                              <span className={styles.credRole}>
                                {c.role || "测试账号"}:
                              </span>
                              <code className={styles.credValue}>
                                {c.username}
                                {c.password ? ` / ${c.password}` : ""}
                              </code>
                              {c.login_url && (
                                <span className={styles.credLoginUrl}>
                                  @ {c.login_url}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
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

              {/* ========== Tab 切换：页面 / 源代码 ========== */}
              <div className={styles.deliveryTabs}>
                <button
                  className={`${styles.deliveryTabBtn} ${activeDeliveryTab === "pages" ? styles.deliveryTabActive : ""}`}
                  onClick={() => setActiveDeliveryTab("pages")}
                >
                  页面
                </button>
                <button
                  className={`${styles.deliveryTabBtn} ${activeDeliveryTab === "source" ? styles.deliveryTabActive : ""}`}
                  onClick={() => setActiveDeliveryTab("source")}
                >
                  源代码
                </button>
                {acceptanceMap && (
                  <button
                    className={`${styles.deliveryTabBtn} ${activeDeliveryTab === "acceptance" ? styles.deliveryTabActive : ""}`}
                    onClick={() => setActiveDeliveryTab("acceptance")}
                  >
                    验收报告
                  </button>
                )}
              </div>

              {/* ========== 页面 Tab ========== */}
              {activeDeliveryTab === "pages" && !projectNeedsWebPreview(project) && (
                <div className={styles.pagesTabBody}>
                  <DeliverableCards
                    manifest={deliveryManifest}
                    projectName={projectName}
                  />
                </div>
              )}
              {activeDeliveryTab === "pages" && projectNeedsWebPreview(project) && (
                <div className={styles.pagesTabBody}>
                  {/* 设备切换器 */}
                  <div className={styles.deviceSwitcher}>
                    <button
                      className={`${styles.deviceBtn} ${previewDevice === "desktop" ? styles.deviceBtnActive : ""}`}
                      onClick={() => setPreviewDevice("desktop")}
                      title="桌面端"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                    </button>
                    <button
                      className={`${styles.deviceBtn} ${previewDevice === "tablet" ? styles.deviceBtnActive : ""}`}
                      onClick={() => setPreviewDevice("tablet")}
                      title="平板端"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="12" y1="18" x2="12" y2="18"/></svg>
                    </button>
                    <button
                      className={`${styles.deviceBtn} ${previewDevice === "mobile" ? styles.deviceBtnActive : ""}`}
                      onClick={() => setPreviewDevice("mobile")}
                      title="手机端"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12" y2="18"/></svg>
                    </button>
                  </div>

                  {/* iframe 预览区域 */}
                  <div className={`${styles.pagesPreviewArea} ${styles[`preview_${previewDevice}`]}`}>
                    {(() => {
                      const currentPage = pageEntries[activePageIndex];
                      let iframeSrc: string | null = null;

                      // 动态应用(SPA / 容器化服务)优先走容器 preview URL —
                      // 走 CDN 静态文件时 SPA 的 absolute /assets 引用会
                      // 找不到资源,iframe 空白。
                      const isDynamic =
                        previewSession?.status === "running" &&
                        websiteType === "dynamic" &&
                        websiteUrl;

                      if (isDynamic && currentPage) {
                        const base = websiteUrl.replace(/\/$/, "");
                        if (
                          currentPage.file_name === "index.html" ||
                          currentPage.file_path === "index.html"
                        ) {
                          iframeSrc = websiteUrl;
                        } else {
                          iframeSrc = base + "/" + currentPage.file_path;
                        }
                      } else if (currentPage) {
                        if (currentPage.download_url) {
                          iframeSrc = currentPage.download_url;
                        } else if (currentPage.s3_key) {
                          iframeSrc = cdnBaseUrl + "/" + currentPage.s3_key;
                        } else if (websiteUrl) {
                          const base = websiteUrl.substring(0, websiteUrl.lastIndexOf("/") + 1);
                          iframeSrc = base + currentPage.file_path;
                        }
                      }
                      if (!iframeSrc) {
                        iframeSrc = websiteUrl || previewUrl;
                      }

                      return iframeSrc ? (
                        <iframe
                          src={iframeSrc}
                          title={currentPage?.file_name || "Preview"}
                          className={styles.pagesIframe}
                          sandbox="allow-scripts allow-same-origin"
                          style={previewDevice !== "desktop" ? { width: "auto" } : undefined}
                        />
                      ) : (
                        <div className={styles.emptyState}>
                          <Empty description={
                            artifacts.length > 0
                              ? "暂无可预览的页面"
                              : "暂无文件"
                          } />
                        </div>
                      );
                    })()}
                  </div>

                  {/* 页面切换栏 */}
                  {pageEntries.length > 1 && (
                    <div className={styles.pagesSwitcher}>
                      {pageEntries.map((entry, idx) => (
                        <button
                          key={entry.id}
                          className={`${styles.pagesSwitcherBtn} ${idx === activePageIndex ? styles.pagesSwitcherActive : ""}`}
                          onClick={() => setActivePageIndex(idx)}
                        >
                          <span className={styles.pagesSwitcherName}>
                            {entry.file_name.replace(/\.(html|htm)$/i, "") || "index"}
                          </span>
                          <span className={styles.pagesSwitcherFile}>
                            {entry.file_name}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ========== 源代码 Tab ========== */}
              {activeDeliveryTab === "source" && (
                <div className={styles.sourceTabBody}>
                  {/* 左侧文件树 */}
                  <div className={styles.sourceTree}>
                    <div className={styles.sourceTreeHeader}>
                      <span>文件目录</span>
                      <DownLoadButton />
                    </div>
                    <div className={styles.sourceTreeContent}>
                      {treeData.length === 0 ? (
                        <div className={styles.emptyState}>
                          <Empty description="暂无文件" />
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

                  {/* 右侧代码预览 */}
                  <div className={styles.sourcePreview}>
                    <div className={styles.sourcePreviewHeader}>
                      <span>
                        {selectedArtifact
                          ? selectedArtifact.file_name
                          : "选择文件预览"}
                      </span>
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
                      ) : previewType === "markdown" && previewContent ? (
                        <div className={styles.markdownPreview}>
                          <ReactMarkdown>
                            {extractMarkdownFromWrapper(previewContent)}
                          </ReactMarkdown>
                        </div>
                      ) : (previewType === "code" || previewType === "text") &&
                        previewContent ? (
                        <div className={styles.codePreview}>
                          <pre className={styles.codeContent}>
                            <code>{previewContent}</code>
                          </pre>
                        </div>
                      ) : (
                        <div className={styles.emptyState}>
                          <Empty description="点击左侧文件进行预览" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ========== 验收报告 Tab ========== */}
              {activeDeliveryTab === "acceptance" && acceptanceMap && (() => {
                const perReq = acceptanceMap.per_requirement || {};
                const reqEntries = Object.entries(perReq);
                const passedCount = reqEntries.filter(([, r]) => r.passed).length;
                const totalCount = reqEntries.length;
                const overallScore = Math.round(acceptanceMap.score * 100);

                return (
                  <div className={styles.acceptanceTabBody}>
                    {/* 总览卡片 */}
                    <div className={styles.acceptanceSummary}>
                      <div className={styles.acceptanceSummaryLeft}>
                        <div
                          className={styles.acceptanceScoreCircle}
                          data-status={acceptanceMap.status === "passed" ? "passed" : acceptanceMap.status === "failed" ? "failed" : "partial"}
                        >
                          <span className={styles.acceptanceScoreNumber}>{overallScore}</span>
                          <span className={styles.acceptanceScoreUnit}>%</span>
                        </div>
                        <div className={styles.acceptanceSummaryInfo}>
                          <div className={styles.acceptanceSummaryTitle}>
                            {acceptanceMap.status === "passed"
                              ? "全部通过"
                              : acceptanceMap.status === "failed"
                              ? "验收未通过"
                              : "部分通过"}
                          </div>
                          <div className={styles.acceptanceSummaryDesc}>
                            {totalCount > 0
                              ? `${passedCount} / ${totalCount} 项需求通过验收`
                              : `综合评分 ${overallScore} 分`}
                            {acceptanceMap.user_experience?.score != null &&
                              ` · UX 评分 ${acceptanceMap.user_experience.score}`}
                          </div>
                        </div>
                      </div>
                      {acceptanceReportUrl && (
                        <a
                          href={acceptanceReportUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.acceptanceReportLink}
                        >
                          查看完整报告
                        </a>
                      )}
                    </div>

                    {/* 技术检查项（默认折叠） */}
                    {acceptanceMap.checks && acceptanceMap.checks.length > 0 && (() => {
                      const passedChecks = acceptanceMap.checks.filter((c) => c.passed).length;
                      const totalChecks = acceptanceMap.checks.length;
                      const allPassed = passedChecks === totalChecks;
                      return (
                        <div className={styles.acceptanceCard}>
                          <div
                            className={`${styles.acceptanceCardHeader} ${styles.clickable}`}
                            onClick={() => setChecksExpanded((v) => !v)}
                          >
                            <span className={`${styles.acceptanceStatusBadge} ${allPassed ? styles.badgePassed : styles.badgeFailed}`}>
                              {allPassed ? "ALL PASS" : `${totalChecks - passedChecks} FAIL`}
                            </span>
                            <span className={styles.acceptanceReqId}>技术检查</span>
                            <span className={styles.acceptancePassRate}>
                              {passedChecks}/{totalChecks} 通过
                              <span className={styles.expandArrow}>{checksExpanded ? "\u25B2" : "\u25BC"}</span>
                            </span>
                          </div>
                          {checksExpanded && (
                            <div className={styles.acceptanceCriteria}>
                              {acceptanceMap.checks.map((check, idx) => (
                                <div key={idx} className={styles.criterionRow}>
                                  <span className={`${styles.criterionIcon} ${check.passed ? styles.criterionPassed : styles.criterionFailed}`}>
                                    {check.passed ? "\u2713" : "\u2717"}
                                  </span>
                                  <div className={styles.criterionContent}>
                                    <span className={styles.criterionText}>{check.name}</span>
                                    <span className={check.passed ? styles.criterionReasonMuted : styles.criterionReason}>
                                      {check.reason}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* 逐条需求验收结果 */}
                    {reqEntries.length > 0 && (
                      <>
                        <div className={styles.acceptanceSectionTitle}>需求验收明细</div>
                        <div className={styles.acceptanceList}>
                          {reqEntries.map(([reqId, result]) => (
                            <div key={reqId} className={styles.acceptanceCard}>
                              <div className={styles.acceptanceCardHeader}>
                                <span className={`${styles.acceptanceStatusBadge} ${result.passed ? styles.badgePassed : styles.badgeFailed}`}>
                                  {result.passed ? "PASSED" : "FAILED"}
                                </span>
                                <span className={styles.acceptanceReqId}>{reqId}</span>
                                <span className={styles.acceptancePassRate}>
                                  {Math.round(result.score * 100)}%
                                </span>
                              </div>
                              {result.content && (
                                <div className={styles.acceptanceReqTitle}>
                                  <MarkdownText text={result.content} />
                                </div>
                              )}
                              <div className={styles.acceptanceReqContent}>
                                <MarkdownText text={result.reason || ""} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {/* 建议 */}
                    {acceptanceMap.recommendations && acceptanceMap.recommendations.length > 0 && (
                      <div className={styles.acceptanceCard}>
                        <div className={styles.acceptanceCardHeader}>
                          <span className={styles.acceptanceReqId}>改进建议</span>
                        </div>
                        <div className={styles.acceptanceCriteria}>
                          {acceptanceMap.recommendations.map((rec, idx) => (
                            <div key={idx} className={styles.criterionRow}>
                              <span className={`${styles.criterionIcon} ${styles.criterionInfo}`}>!</span>
                              <div className={styles.criterionContent}>
                                <span className={styles.criterionText}>{rec}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </PageTransition>
      )}
    </>
  );
};

export default Delivery;
