import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Tabs, Progress, Row, Spin, Popover, Button } from "antd";
import {
  EditOutlined,
  CameraOutlined,
  DeleteOutlined,
  EllipsisOutlined,
  CloseOutlined,
} from "@ant-design/icons";
import "antd/dist/reset.css";
import "./OverviewHistory.css";
import { HeaderSearch, PricingModal } from "../../components";
import {
  TeamOutlined,
  HourglassOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { projectApi, taskApi, userApi, tenantApi } from "@/api";
import type { ProjectListItem, Task, UserProfile, QuotaInfo } from "@/api";
import { message } from "antd";
import { useNavigate } from "react-router-dom";
import { useAppContext } from "@/contexts/AppContext";
import moreLeft from "../../assets/more-left.png";
import moreRight from "../../assets/more-right.png";
import badgeFree from "../../assets/history-img1.webp";
import badgePro from "../../assets/history-img2.webp";
import badgeSupporter from "../../assets/history-img3.webp";
import badgeMax from "../../assets/history-img.webp";
import {
  processAvatarImage,
  validateImageFile,
  AVATAR_MAX_FILE_SIZE,
} from "@/utils/imageProcessor";
import { generateProjectCover } from "@/utils/projectCover";

// 项目显示数据类型
interface ProjectDisplay {
  id: number;
  title: string;
  agents: number;
  workingAgents: number;
  runtime: string;
  credits: string;
  progress: number;
  phase: "conversation" | "team_building" | "working" | "delivery";
}

// 配额数据类型
interface UsageQuota {
  runtime: string;
  creditsUsed: number;
  creditsRemaining: number;
}

// 任务统计类型
interface TaskStats {
  doing: number;
  done: number;
  todo: number;
}

export interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
}

export interface Requirement {
  id: string;
  content: string;
  type: "需求" | "交付标准" | "约束" | "偏好";
  deliveryStandards?: string[];
}
export interface OverviewHistoryProps {
  className?: string;
}

function formatRemaining(iso: string): string {
  const end = new Date(iso);
  const now = new Date();
  if (end.getFullYear() >= 9999) {
    return "永久有效";
  }
  const diffMs = end.getTime() - now.getTime();
  if (diffMs <= 0) return "已过期";
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const dateStr = end
    .toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" })
    .replace(/\//g, "-");
  return `剩 ${diffDays} 天（到期 ${dateStr}）`;
}

export function OverviewHistory() {
  const pieChartRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const navigate = useNavigate();
  const { handleApiError } = useAppContext();
  // 用户信息状态
  const [userInfo, setUserInfo] = useState<UserProfile | null>(null);
  const [userLoading, setUserLoading] = useState(true);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  // 编辑状态
  const [editingField, setEditingField] = useState<"nickname" | null>(null);
  // 编辑输入值
  const [editValue, setEditValue] = useState("");
  const [activePopoverId, setActivePopoverId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<number | null>(null);
  // API 数据状态
  const [projects, setProjects] = useState<ProjectDisplay[]>([]);
  const [taskStats, setTaskStats] = useState<TaskStats>({
    doing: 0,
    done: 0,
    todo: 0,
  });
  const [usageQuota, setUsageQuota] = useState<UsageQuota>({
    runtime: "0天 0小时 0分钟",
    creditsUsed: 0,
    creditsRemaining: 0,
  });

  const [quotaInfo, setQuotaInfo] = useState<QuotaInfo | null>(null);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  // 头像悬停状态
  const [avatarHover, setAvatarHover] = useState(false);
  // 加载用户信息
  useEffect(() => {
    async function fetchUserProfile() {
      try {
        setUserLoading(true);
        const profile = await userApi.getCurrentUser();
        setUserInfo(profile);
      } catch (err) {
        console.error("Failed to fetch user profile:", err);
        // 如果获取失败，可能是未登录，可以跳转到登录页
      } finally {
        setUserLoading(false);
      }
    }
    fetchUserProfile();
  }, []);

  // 加载数据
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        setFetchError(null);
        // 并行获取项目列表和所有任务
        const [projectsData, tasksData] = await Promise.all([
          projectApi.getProjects(),
          taskApi.getTasks(),
        ]);

        // 转换项目数据为显示格式
        const projectDisplays: ProjectDisplay[] = await Promise.all(
          projectsData.map(async (p: ProjectListItem) => {
            // 获取每个项目的详细统计
            try {
              const stats = await projectApi.getProjectStats(p.id);
              const projectTasks = tasksData.filter(
                (t: Task) =>
                  t.id && projectsData.some((proj) => proj.id === p.id),
              );
              const workingCount = projectTasks.filter(
                (t: Task) => t.status === "Working",
              ).length;

              return {
                id: p.id,
                title: p.name,
                agents: stats.memberCount,
                workingAgents:
                  workingCount || Math.floor(stats.memberCount / 2),
                runtime: stats.runTime,
                credits: stats.creditsUsage.toLocaleString(),
                progress: p.progress,
                phase: p.phase,
              };
            } catch {
              // 单个项目统计获取失败不阻塞整体
              return {
                id: p.id,
                title: p.name,
                agents: 0,
                workingAgents: 0,
                runtime: "0h",
                credits: "0",
                progress: p.progress,
                phase: p.phase,
              };
            }
          }),
        );

        setProjects(projectDisplays);

        // 计算任务统计
        const stats: TaskStats = {
          doing: tasksData.filter((t: Task) => t.status === "Working").length,
          done: tasksData.filter((t: Task) => t.status === "Complete").length,
          todo: tasksData.filter((t: Task) => t.status === "Await").length,
        };
        setTaskStats(stats);

        // 计算使用配额 — 从 QuotaView API 获取真实积分
        const totalCredits = projectDisplays.reduce(
          (sum, p) => sum + parseInt(p.credits.replace(/,/g, ""), 10),
          0,
        );
        try {
          const quota = await tenantApi.getQuota();
          setQuotaInfo(quota);
          setUsageQuota({
            runtime: projectDisplays[0]?.runtime || "0h",
            creditsUsed: totalCredits,
            creditsRemaining: quota.creditsBalance,
          });
        } catch {
          // Fallback if quota API fails
          setUsageQuota({
            runtime: projectDisplays[0]?.runtime || "0h",
            creditsUsed: totalCredits,
            creditsRemaining: 0,
          });
        }
      } catch (err) {
        console.error("Failed to fetch data:", err);
        setFetchError("数据加载失败，请刷新页面重试");
        handleApiError(err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  // 初始化饼图
  useEffect(() => {
    if (!pieChartRef.current || loading) return;

    // 销毁旧图表
    if (chartRef.current) {
      chartRef.current.dispose();
    }

    const chart = echarts.init(pieChartRef.current);
    chartRef.current = chart;

    chart.setOption({
      tooltip: { trigger: "item" },
      backgroundColor: "transparent",
      series: [
        {
          name: "Project Tasks",
          type: "pie",
          radius: "80%",
          animation: false,
          data: [
            { value: taskStats.doing, name: "进行中" },
            { value: taskStats.done, name: "已完成", label: { color: "#fff" } },
            { value: taskStats.todo, name: "草稿", label: { color: "#fff" } },
          ],
          label: {
            show: true,
            position: "inside",
            fontSize: 16,
            color: "#666",
          },
          labelLine: { show: false },
          itemStyle: {
            color: (params: { name: string }) => {
              if (params.name === "进行中") return "#C7FFFE";
              if (params.name === "已完成") return "#36CFC9";
              return "#148889";
            },
            borderWidth: 1,
            borderColor: "#fff", //饼图分割线
          },
          // 饼图移到右侧
          center: ["65%", "40%"],
        },
      ],
      legend: {
        visible: true,
        orient: "vertical",
        // 图例移到左侧
        left: 100,
        top: "5%",
        itemWidth: 24,
        itemHeight: 24,
        itemGap: 25,
        textStyle: {
          color: "#6f6f6f",
          fontSize: 16,
        },
        icon: "rect", // 图例标记为方形
        formatter: (name: string) =>
          `${name}: ${
            name === "进行中"
              ? taskStats.doing
              : name === "已完成"
                ? taskStats.done
                : taskStats.todo
          }`,
      },
      graphic: [
        {
          type: "text",
          left: "58%",
          bottom: 2,
          style: {
            text: `总项目数量：${taskStats.doing + taskStats.done + taskStats.todo}`,
            fontSize: 16,
            fill: "#666",
          },
        },
      ],
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.dispose();
        chartRef.current = null;
      }
    };
  }, [taskStats, loading]);

  // 根据 tab 过滤项目
  const filteredProjects = projects.filter((p) => {
    if (activeTab === "all") return true;
    if (activeTab === "doing") return p.progress > 0 && p.progress < 100;
    if (activeTab === "done") return p.progress === 100;
    if (activeTab === "todo") return p.progress === 0;
    return true;
  });

  if (loading) {
    return (
      <div className="overview">
        <Spin size="large" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="overview">
        <HeaderSearch />
        <div style={{ textAlign: "center", padding: "80px 0" }}>
          <p style={{ fontSize: "16px", color: "#999", marginBottom: "16px" }}>
            {fetchError}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: "8px 24px",
              borderRadius: "6px",
              border: "1px solid #d9d9d9",
              background: "#fff",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            重新加载
          </button>
        </div>
      </div>
    );
  }
  /**
   * Navigate to the appropriate page based on project phase
   * Uses URL parameter to ensure data survives page refresh
   */
  const handleOverview = (projectId: number) => {
    const project = filteredProjects.find((p) => p.id === projectId);
    if (!project) {
      console.error("Project not found:", projectId);
      return;
    }

    // Navigate based on project phase — all use URL params for refresh safety
    switch (project.phase) {
      case "working":
        navigate(`/workSpace/project/${projectId}`);
        break;
      case "delivery":
        navigate(`/delivery?projectId=${projectId}`);
        break;
      case "team_building":
        // 团队组建已并入需求页 in-stream 团队 tab
        navigate(`/?projectId=${projectId}`);
        break;
      case "conversation":
        navigate(`/?projectId=${projectId}`);
        break;
      default:
        navigate(`/workSpace/project/${projectId}`);
    }
  };
  // 更换头像
  const handleAvatarChange = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/gif,image/webp";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      // 验证文件格式和大小
      const validation = validateImageFile(file);
      if (!validation.valid) {
        message.error(validation.error);
        return;
      }

      try {
        setAvatarUploading(true);

        // 处理图片：裁剪为正方形并压缩
        message.loading({ content: "正在处理图片...", key: "avatar" });
        const processed = await processAvatarImage(file);

        // 显示处理结果
        const sizeMB = (processed.file.size / 1024 / 1024).toFixed(2);
        const maxSizeMB = (AVATAR_MAX_FILE_SIZE / 1024 / 1024).toFixed(1);
        console.log(
          `Avatar processed: ${processed.width}x${processed.height}, ${sizeMB}MB (max: ${maxSizeMB}MB)`,
        );

        // 上传处理后的图片
        message.loading({ content: "正在上传...", key: "avatar" });
        const updatedProfile = await userApi.uploadAvatar(processed.file);
        setUserInfo(updatedProfile);
        message.success({ content: "头像更新成功", key: "avatar" });
      } catch (err) {
        console.error("Failed to upload avatar:", err);
        handleApiError(err);
      } finally {
        setAvatarUploading(false);
      }
    };
    input.click();
  };
  // 开始编辑
  const startEditing = (field: "nickname") => {
    if (!userInfo) return;
    setEditingField(field);
    setEditValue(userInfo.nickname || "");
  };

  // 点击删除时的回调
  const handleDelete = (projectId: string) => {
    setActivePopoverId((prev) => (prev === projectId ? null : projectId));
    // setActivePopoverId(null); // 删除后关闭弹窗
  };
  const deleteContent = (projectId: string) => (
    <div className="delete-content">
      <Button
        type="primary"
        danger
        icon={<DeleteOutlined />}
        onClick={() => handleDelete(projectId)}
      >
        删除
      </Button>
      <CloseOutlined
        style={{ fontSize: "14px", color: "#fff" }}
        onClick={() => setActivePopoverId(null)}
      />
    </div>
  );
  // 保存编辑
  const saveEdit = async () => {
    if (!editingField || !userInfo) return;

    try {
      const updatedProfile = await userApi.updateProfile({
        nickname: editValue,
      });
      setUserInfo(updatedProfile);
      message.success("昵称更新成功");
    } catch (err) {
      console.error("Failed to update profile:", err);
      handleApiError(err);
    } finally {
      setEditingField(null);
    }
  };

  return (
    <div className="overview">
      <HeaderSearch />
      {showModal && (
        <PricingModal handleShowModal={() => setShowModal(false)} />
      )}
      {/* 数据概览区域 */}
      <div style={{ margin: "0 auto", width: "90%" }}>
        <h3 className="overview-h3">我的数据</h3>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {/* 个人信息卡片 */}
          <div className="overview-pie">
            {/* 头像区域 */}
            <div className="title-content">
              <div
                className="overview-head"
                onMouseEnter={() => setAvatarHover(true)}
                onMouseLeave={() => setAvatarHover(false)}
                onClick={handleAvatarChange}
                style={{ cursor: avatarUploading ? "wait" : "pointer" }}
              >
                {userLoading || avatarUploading ? (
                  <Spin size="small" />
                ) : userInfo?.avatar ? (
                  <div className="avatar-container">
                    <img src={userInfo.avatar} alt="头像" className="img-alt" />
                  </div>
                ) : (
                  <div>
                    {(userInfo?.nickname || userInfo?.username || "U")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}
                {avatarHover && !avatarUploading && (
                  <div className="overview-avatar">
                    <CameraOutlined style={{ color: "#fff" }} />
                  </div>
                )}
              </div>

              <div
                className="tag-date"
                style={{
                  backgroundImage: `url(${
                    quotaInfo?.supporterNumber
                      ? quotaInfo.tier === "free" || quotaInfo.tier === "supporter"
                        ? badgeSupporter
                        : quotaInfo.tier === "pro"
                          ? badgePro
                          : quotaInfo.tier === "max"
                            ? badgeMax
                            : badgeSupporter
                      : quotaInfo?.tier === "pro"
                        ? badgePro
                        : quotaInfo?.tier === "max"
                          ? badgeMax
                          : badgeFree
                  })`,
                }}
              >
                {(quotaInfo?.proExpiresAt || quotaInfo?.maxExpiresAt) ? (
                  <>
                    {quotaInfo.maxExpiresAt && new Date(quotaInfo.maxExpiresAt) > new Date() && (
                      <div className="time-text max-bucket">
                        Max 权益：{formatRemaining(quotaInfo.maxExpiresAt)}
                      </div>
                    )}
                    {quotaInfo.proExpiresAt && new Date(quotaInfo.proExpiresAt) > new Date() && (
                      <div className="time-text pro-bucket">
                        Pro 权益：{formatRemaining(quotaInfo.proExpiresAt)}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="time-text free">当前为免费档</div>
                )}
                {quotaInfo?.supporterNumber && (
                  <div className="bubble-text">NO.{quotaInfo.supporterNumber}</div>
                )}
              </div>
            </div>

            <div style={{ width: "100%" }}>
              <div className="overview-nickname">
                <div>
                  <span
                    style={{
                      color: "var(--color-text-heading)",
                      fontSize: "16px",
                      opacity: "0.9",
                    }}
                  >
                    昵称：
                  </span>
                  {editingField === "nickname" ? (
                    <input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onBlur={saveEdit}
                      onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                      autoFocus
                      style={{
                        border: "none",
                        borderBottom: "1px solid var(--color-avatar-border)",
                        outline: "none",
                        fontSize: "16px",
                        color: "var(--color-text-heading)",
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        fontSize: "16px",
                        color: "var(--color-text-heading)",
                      }}
                    >
                      {userLoading
                        ? "..."
                        : userInfo?.nickname || userInfo?.username || "未设置"}
                    </span>
                  )}
                </div>
                <EditOutlined
                  style={{ color: "var(--color-text-heading)" }}
                  onClick={() => startEditing("nickname")}
                />
              </div>

              {/* 手机号/邮箱 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  marginBottom: "4px",
                }}
              >
                <div>
                  <span
                    style={{
                      color: "var(--color-text-heading)",
                      fontSize: "16px",
                      opacity: "0.9",
                    }}
                  >
                    {userInfo?.phone ? "手机号：" : "邮箱："}
                  </span>
                  <span style={{ fontSize: "14px", color: "#6b7280" }}>
                    {userLoading
                      ? "..."
                      : userInfo?.phone
                        ? `+86 ${userInfo.phone.slice(0, 3)}****${userInfo.phone.slice(-4)}`
                        : userInfo?.email || "未绑定"}
                  </span>
                </div>
              </div>

              {/* 剩余积分 */}
              <div
                style={{
                  color: "var(--color-text-heading)",
                  fontSize: "16px",
                  opacity: "0.9",
                }}
              >
                剩余积分
              </div>
              <div className="integral-progress">
                <Progress
                  percent={
                    usageQuota.creditsRemaining + usageQuota.creditsUsed > 0
                      ? Math.round(
                          (usageQuota.creditsUsed /
                            (usageQuota.creditsRemaining +
                              usageQuota.creditsUsed)) *
                            100,
                        )
                      : 0
                  }
                  size="small"
                  strokeColor="var(--color-brand-primary-light)"
                  showInfo={false}
                  style={{ flex: 1 }}
                />
                <span
                  className="overview-property-value"
                  style={{ fontSize: "12px" }}
                >
                  {usageQuota.creditsRemaining.toLocaleString()} 剩余
                </span>
                <span
                  className="overview-property-value"
                  style={{ marginTop: "10px" }}
                ></span>
              </div>

              <button
                className="overview-button"
                onClick={() => setShowModal(true)}
              >
                <img src={moreLeft} alt="Logo" />
                <span>需要更多token?</span>
                <img src={moreRight} alt="Logo" />
              </button>
              <div className="overview-Usage-Details">
                <a>
                  <span style={{ transform: "rotate(45deg)" }}>→</span>
                  token使用详情
                </a>
                <span>UID：{userInfo?.id || "---"}</span>
              </div>
            </div>
          </div>

          <div className="overview-pie" style={{ alignItems: "center" }}>
            <div className="overview-project">项目:</div>
            <div
              ref={pieChartRef}
              style={{
                width: 600,
                height: 160,
              }}
            ></div>
            <div
              style={{
                marginTop: 40,
                padding: "0 30px",
                display: "flex",
                alignItems: "center",
                gap: 20,
                width: "100%",
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  color: "var(--color-text-body)",
                  flexShrink: 0,
                }}
              >
                空间已使用
              </div>
              <div
                style={{
                  fontSize: 16,
                  color: "#36CFC9",
                  fontWeight: 500,
                  flexShrink: 0,
                }}
              >
                1.5 GB{" "}
                <span style={{ color: "var(--color-text-body)" }}>/ 2 GB</span>
              </div>
              <Progress
                // percent={Math.round((usageQuota.creditsUsed / 20000) * 100)}
                percent={10}
                size="small"
                strokeColor="var(--color-brand-primary-light)"
                showInfo={false}
                style={{ flex: 1, minWidth: 0 }} // flex:1 占满剩余空间，minWidth:0 防止溢出
              />
            </div>
          </div>
          {/* 积分与运行时间卡片 */}
          <div className="overview-pie overview-pie-integral">
            <div className="overview-property-Text">已使用积分</div>

            <div className="integral">
              {usageQuota.creditsUsed.toLocaleString()}
            </div>
            <div className="gradient-divider "></div>

            <div className="overview-property-Text">运行时间</div>
            <div className="overview-property-value">{usageQuota.runtime}</div>
          </div>
        </div>
      </div>
      {/* 项目列表区域 */}
      <div style={{ margin: "0 auto", width: "90%" }}>
        <div className="overview-project-list">
          <div>
            排序:{" "}
            <select defaultValue="default">
              <option value="default">默认排序</option>
            </select>
          </div>
          <Tabs
            defaultActiveKey="all"
            activeKey={activeTab}
            onChange={setActiveTab}
            size="small"
            className="overview-project-Tabs"
            items={[
              { key: "all", label: "所有项目" },
              { key: "todo", label: "草稿" },
              { key: "doing", label: "进行中" },
              { key: "done", label: "已完成" },
            ]}
          />
        </div>

        <Row style={{ display: "flex", justifyContent: "space-between" }}>
          {filteredProjects.length === 0 && (
            <div
              style={{
                width: "100%",
                textAlign: "center",
                padding: "60px 0",
                color: "#999",
              }}
            >
              暂无项目数据
            </div>
          )}
          {filteredProjects.map((project) => {
            const coverInfo = generateProjectCover(project.id, project.title);
            return (
              <div
                key={project.id}
                className="overview-project-content"
                style={{ position: "relative" }}
                // 核心：记录当前悬浮的是哪个项目 ID
                onMouseEnter={() => setHoverId(project.id)}
                onMouseLeave={() => {
                  setHoverId(null);
                  setActivePopoverId(null);
                }}
              >
                {/* 只有悬浮当前卡片时，才显示图标 */}
                {hoverId === project.id && (
                  <Popover
                    content={() => deleteContent(project.id.toString())}
                    trigger="click"
                    placement="bottomRight"
                    open={activePopoverId === project.id.toString()}
                    onOpenChange={(open) => {
                      setActivePopoverId(open ? project.id.toString() : null);
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        top: 16,
                        right: 16,
                        cursor: "pointer",
                        zIndex: 999,
                      }}
                    >
                      <EllipsisOutlined
                        style={{ fontSize: 30, color: "#fff" }}
                      />
                    </div>
                  </Popover>
                )}

                {/* 原有卡片内容 */}
                <div
                  className="overview-project-img overview-project-cover"
                  style={{
                    background: coverInfo.gradient,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "20px",
                  }}
                  onClick={() => handleOverview(project.id)}
                >
                  <span
                    style={{
                      fontSize: "24px",
                      fontWeight: 600,
                      color: coverInfo.textColor,
                      textShadow: "0 2px 4px rgba(0,0,0,0.15)",
                      userSelect: "none",
                      textAlign: "center",
                      wordBreak: "break-word",
                      lineHeight: 1.4,
                      maxWidth: "100%",
                    }}
                  >
                    {project.title}
                  </span>
                </div>
                <div style={{ padding: "20px" }}>
                  <h4 className="overview-project-h4">{project.title}</h4>
                  <div className="overview-project-agents">
                    当前有{project.workingAgents}名智能体正在工作中
                  </div>
                  <div className="overview-project-span">
                    <span>
                      <TeamOutlined style={{ fontSize: "22px" }} />{" "}
                      {project.agents}
                    </span>
                    <span style={{ margin: "0 30px" }}>
                      <HourglassOutlined style={{ fontSize: "22px" }} />{" "}
                      {project.runtime}
                    </span>
                    <span>
                      <ThunderboltOutlined style={{ fontSize: "22px" }} />
                      {project.credits} tokens
                    </span>
                  </div>
                  <Progress
                    percent={project.progress}
                    size="small"
                    strokeColor="var(--color-brand-primary-light)"
                    className="overview-project-Progress"
                  />
                </div>
              </div>
            );
          })}
        </Row>
      </div>
    </div>
  );
}

export default OverviewHistory;
