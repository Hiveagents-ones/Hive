import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Tabs, Progress, Row, Spin } from "antd";
import { EditOutlined, CameraOutlined } from "@ant-design/icons";
import "antd/dist/reset.css";
import "./OverviewHistory.css";
import { HeaderSearch } from "../../components";
import {
  TeamOutlined,
  HourglassOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { projectApi, taskApi } from "@/api";
import type { ProjectListItem, Task } from "@/api";
import { useNavigate } from "react-router-dom";
import moreLeft from "../../assets/more-left.png";
import moreRight from "../../assets/more-right.png";

// 项目显示数据类型
interface ProjectDisplay {
  id: number;
  title: string;
  cover: string;
  agents: number;
  workingAgents: number;
  runtime: string;
  credits: string;
  progress: number;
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
  type: "需求" | "交付标准";
  deliveryStandards?: string[];
}
export interface OverviewHistoryProps {
  className?: string;
}

export function OverviewHistory() {
  const pieChartRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const navigate = useNavigate();
  // 用户信息状态
  const [userInfo, setUserInfo] = useState({
    nickname: "Meikowo",
    phone: "+86 187xxxxxxxxx",
    avatar: "M",
    remainingPoints: 156,
  });
  // 编辑状态
  const [editingField, setEditingField] = useState<"nickname" | "phone" | null>(
    null,
  );
  // 编辑输入值
  const [editValue, setEditValue] = useState("");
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
    creditsRemaining: 20000,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  // 头像悬停状态
  const [avatarHover, setAvatarHover] = useState(false);
  // 加载数据
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        // 并行获取项目列表和所有任务
        const [projectsData, tasksData] = await Promise.all([
          projectApi.getProjects(),
          taskApi.getTasks(),
        ]);

        // 转换项目数据为显示格式
        const projectDisplays: ProjectDisplay[] = await Promise.all(
          projectsData.map(async (p: ProjectListItem) => {
            // 获取每个项目的详细统计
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
              cover: `https://picsum.photos/id/${p.id + 10}/300/200`,
              agents: stats.memberCount,
              workingAgents: workingCount || Math.floor(stats.memberCount / 2),
              runtime: stats.runTime,
              credits: stats.creditsUsage.toLocaleString(),
              progress: p.progress,
            };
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

        // 计算使用配额
        const totalCredits = projectDisplays.reduce(
          (sum, p) => sum + parseInt(p.credits.replace(/,/g, ""), 10),
          0,
        );
        setUsageQuota({
          runtime: projectDisplays[0]?.runtime || "0h",
          creditsUsed: totalCredits,
          creditsRemaining: Math.max(0, 20000 - totalCredits),
        });
      } catch (err) {
        console.error("Failed to fetch data:", err);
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
      series: [
        {
          name: "Project Tasks",
          type: "pie",
          radius: "80%",
          animation: false, //关闭动画避免重绘抖动
          data: [
            { value: taskStats.doing, name: "进行中" },
            { value: taskStats.done, name: "已完成" },
            { value: taskStats.todo, name: "草稿" },
          ],
          label: { show: true, position: "inside" },
          labelLine: { show: false },
          itemStyle: {
            color: (params: { name: string }) => {
              if (params.name === "进行中") {
                return "#6f6f6f";
              } else if (params.name === "已完成") {
                return "#d4d1d1ff";
              } else {
                return "#747996";
              }
            },
          },
        },
      ],
      legend: {
        visible:true,
        orient: "vertical",
        right: 30,
        top: "center",
        textStyle: { color: "#6f6f6f" },
        // marker:{
        //   symbol:'square',
        //   style:{
        //     width:12,
        //     height:12,
        //     borderRadio:0
        //   }
        // },
        formatter: (name: string) =>
          `${name}: ${
            name === "进行中"
              ? taskStats.doing
              : name === "已完成"
                ? taskStats.done
                : taskStats.todo
          }`,
      },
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
  /**
   * Navigate to monitoring page for a specific project
   * Uses URL parameter to ensure data survives page refresh
   */
  const handleOverview = (projectId: number) => {
    navigate(`/delivery`);
    console.log("projectId:", projectId);
  };
  // 更换头像
  const handleAvatarChange = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          setUserInfo((prev) => ({
            ...prev,
            avatar: event.target?.result as string,
          }));
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };
  // 开始编辑
  const startEditing = (field: "nickname" | "phone") => {
    setEditingField(field);
    setEditValue(userInfo[field]);
  };

  // 保存编辑
  const saveEdit = () => {
    if (editingField) {
      setUserInfo((prev) => ({ ...prev, [editingField]: editValue }));
      setEditingField(null);
    }
  };
  return (
    <div className="overview">
      <HeaderSearch />
      {/* 数据概览区域 */}
      <div style={{ margin: "0 auto", width: "90%" }}>
        <h3 className="overview-h3">我的数据</h3>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {/* 个人信息卡片 */}
          <div className="overview-pie">
            {/* 头像区域 */}
            <div style={{ position: "relative", marginBottom: "12px" }}>
              <div
                className="overview-head"
                onMouseEnter={() => setAvatarHover(true)}
                onMouseLeave={() => setAvatarHover(false)}
                onClick={handleAvatarChange}
              >
                {typeof userInfo.avatar === "string" &&
                userInfo.avatar.startsWith("data:") ? (
                  <img src={userInfo.avatar} alt="头像" className="img-alt" />
                ) : (
                  userInfo.avatar
                )}
                {/* 相机图标 */}
                {avatarHover && (
                  <div className="overview-avatar">
                    {/* 📷 */}
                    <CameraOutlined style={{ color: "#fff" }} />
                  </div>
                )}
              </div>
            </div>

            <div style={{ width: "90%" }}>
              {/* 昵称 */}
              <div className="overview-nickname">
                <div>
                  {" "}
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
                        borderBottom: "1px solid #6366f1",
                        outline: "none",
                        fontSize: "16px",
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: "16px", fontWeight: "500" }}>
                      {userInfo.nickname}
                    </span>
                  )}
                </div>
                <EditOutlined onClick={() => startEditing("nickname")} />
              </div>

              {/* 手机号 */}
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
                  {" "}
                  <span
                    style={{
                      color: "var(--color-text-heading)",
                      fontSize: "16px",
                      opacity: "0.9",
                    }}
                  >
                    手机号：
                  </span>
                  {editingField === "phone" ? (
                    <input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onBlur={saveEdit}
                      onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                      autoFocus
                      style={{
                        border: "none",
                        borderBottom: "1px solid #6366f1",
                        outline: "none",
                        fontSize: "14px",
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: "14px", color: "#6b7280" }}>
                      {userInfo.phone}
                    </span>
                  )}
                </div>
                <EditOutlined
                  onClick={() => startEditing("phone")}
                  style={{ color: "#28303F", opacity: "0.8" }}
                />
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
                  percent={Math.round((usageQuota.creditsUsed / 20000) * 100)}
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

              <button className="overview-button">
                <img src={moreLeft} alt="Logo" />
                <span>需要更多token?</span>
                <img src={moreRight} alt="Logo" />
              </button>
              <div className="overview-Usage-Details">
                <a>
                  token使用详情 <span>→</span>
                </a>
                <span>UID：3101052000xxxxxxxx </span>
              </div>
            </div>
          </div>

          <div className="overview-pie">
            <div className="overview-project">项目:</div>
            <div
              ref={pieChartRef}
              style={{
                width: 380,
                height: 130,
              }}
            />
            <div className="overview-total">
              总项目数量：{taskStats.doing + taskStats.done + taskStats.todo}
            </div>
          </div>
          {/* 积分与运行时间卡片 */}
          <div className="overview-pie">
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
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="overview-project-content"
              onClick={() => handleOverview(project.id)}
            >
              <img
                src={project.cover}
                alt={project.title}
                className="overview-project-img"
              />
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
          ))}
        </Row>
      </div>
    </div>
  );
}

export default OverviewHistory;
