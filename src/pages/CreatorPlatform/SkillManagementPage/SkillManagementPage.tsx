import React, { useState, useEffect } from "react";
import { Button, Input, Table, Tag, Typography, Card, Popover } from "antd";
import {
  SearchOutlined,
  FilterOutlined,
  PlusOutlined,
  RiseOutlined,
  TeamOutlined,
  StarOutlined,
  QuestionCircleOutlined,
  CodeSandboxOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import styles from "./SkillManagementPage.module.css";

const { Text } = Typography;

interface SkillItem {
  key: string;
  name: string;
  version: string;
  status: "promotion" | "online";
  callCount: number;
  successRate: number;
  income: number;
  isNew?: boolean;
}

interface StatsData {
  totalCalls: number;
  totalCallsTrend: string;
  onlineSkills: number;
  promotionCount: number;
  totalUsers: number;
  totalUsersTrend: string;
  totalIncome: number;
  pendingIncome: number;
}

const SkillManagementPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [stats, setStats] = useState<StatsData>({
    totalCalls: 0,
    totalCallsTrend: "",
    onlineSkills: 0,
    promotionCount: 0,
    totalUsers: 0,
    totalUsersTrend: "",
    totalIncome: 0,
    pendingIncome: 0,
  });
  const [skills, setSkills] = useState<SkillItem[]>([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const statsRes: StatsData = await new Promise((resolve) => {
        setTimeout(
          () =>
            resolve({
              totalCalls: 54444,
              totalCallsTrend: "+12%",
              onlineSkills: 3,
              promotionCount: 1,
              totalUsers: 1208,
              totalUsersTrend: "+5%",
              totalIncome: 15650,
              pendingIncome: 1200,
            }),
          500,
        );
      });
      const listRes: SkillItem[] = await new Promise((resolve) => {
        setTimeout(
          () =>
            resolve([
              {
                key: "1",
                name: "高级数据处理节点 (Data Processor Pro)",
                version: "sk-001 · v1.0.0",
                status: "promotion",
                callCount: 142,
                successRate: 98.5,
                income: 0,
                isNew: true,
              },
              {
                key: "2",
                name: "Python 脚本转译器",
                version: "sk-002 · v2.1.4",
                status: "online",
                callCount: 45902,
                successRate: 99.8,
                income: 12450,
              },
              {
                key: "3",
                name: "研发周报自动聚合",
                version: "sk-003 · v1.5.0",
                status: "online",
                callCount: 8400,
                successRate: 95.2,
                income: 3200,
              },
            ]),
          600,
        );
      });
      setStats(statsRes);
      setSkills(listRes);
    } catch (error) {
      console.error("数据加载失败:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const columns = [
    {
      title: "名称 / 版本",
      dataIndex: "name",
      key: "name",
      render: (name: string, record: SkillItem) => (
        <div className={styles.nameColumn}>
          <div className={styles.nameRow}>
            <div className={styles.skillName}>{name}</div>
            {record.isNew && (
              <Tag color="purple" className={styles.newTag}>
                新入库
              </Tag>
            )}
          </div>
          <Text className={styles.versionText}>{record.version}</Text>
        </div>
      ),
    },
    {
      title: "当前状态",
      dataIndex: "status",
      key: "status",
      render: (status: string) => {
        if (status === "promotion") {
          const content = (
            <div className={styles.popoverContent}>
              新上架的 Skill
              需要创作者自行分享和推广，以积累初始调用量，平台暂不提供流量扶持。当调用量达到一定阈值后，将进入系统推荐池。
            </div>
          );
          return (
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Popover
                content={content}
                trigger="click"
                placement="top"
                className="promotion-popover"
              >
                <Tag
                  color="purple"
                  className={`${styles.statusTag} ${styles.promotionTag}`}
                >
                  🚀 推广期
                </Tag>
                <QuestionCircleOutlined className={styles.questionIcon} />
              </Popover>
            </div>
          );
        }
        return (
          <Tag color="green" className={styles.statusTag}>
            🟢 已上线
          </Tag>
        );
      },
    },
    { title: "调用量", dataIndex: "callCount", key: "callCount" },
    {
      title: "成功率",
      dataIndex: "successRate",
      key: "successRate",
      render: (r: number) => <div className={styles.successRate}>{r}%</div>,
    },
    {
      title: "收益 (积分)",
      dataIndex: "income",
      key: "income",
      render: (i: number) => <div className={styles.incomeText}>{i}</div>,
    },
    {
      title: "编辑",
      key: "action",
      render: () => {
        return (
          <div
            className={styles.actionText}
            onClick={() => navigate("/skillReportPage")}
            style={{ cursor: "pointer" }}
          >
            ···
          </div>
        );
      },
    },
  ];

  return (
    <div className={styles.skillManagementPage}>
      <header className={styles.pageHeader}>
        <div className="header-left">
          <div className={styles.mykill}>
            <CodeSandboxOutlined
              className={styles.logoIcon}
              style={{ color: "#3ac1b3" }}
            />
            <div className={styles.workbench}>我的 kills (工作台)</div>
          </div>
        </div>
        <div className="header-right">
          <Button
            type="primary"
            className={styles.createBtn}
            icon={<PlusOutlined />}
            onClick={() => navigate("/CreatorPlatform")}
          >
            创建新 Skill
          </Button>
        </div>
      </header>

      <main className={styles.contentContainer}>
        <div className={styles.statsGrid}>
          <Card className={styles.statCard} loading={loading}>
            <div className={styles.statBox}>
              <div className={styles.statTop}>
                总调用次数 <RiseOutlined />
              </div>
              <div className={styles.statMiddle}>
                {stats.totalCalls.toLocaleString()}
              </div>
              <div className={styles.statBottom}>
                <span className={styles.trendUp}>
                  ↗ {stats.totalCallsTrend} 较上周
                </span>
              </div>
            </div>
          </Card>
          <Card className={styles.statCard} loading={loading}>
            <div className={styles.statBox}>
              <div className={styles.statTop}>在线 Skills {"</>"}</div>
              <div>
                <span className={styles.statMiddle}>{stats.onlineSkills}</span>{" "}
                <span className={styles.statMiddleSpan}>个</span>
              </div>
              <div className={styles.statBottom}>
                <span className={styles.trendDesc}>
                  其中 {stats.promotionCount} 个处于推广期
                </span>
              </div>
            </div>
          </Card>
          <Card className={styles.statCard} loading={loading}>
            <div className={styles.statBox}>
              <div className={styles.statTop}>
                累计使用者
                <TeamOutlined />
              </div>
              <div className={styles.statMiddle}>
                {stats.totalUsers.toLocaleString()}
              </div>
              <div className={styles.statBottom}>
                <span className={styles.trendUp}>
                  ↗ {stats.totalUsersTrend} 较上周
                </span>
              </div>
            </div>
          </Card>
          <Card className={styles.statCard} loading={loading}>
            <div className={styles.statBox}>
              <div className={styles.statTop}>
                累计收益 (积分) <StarOutlined style={{ color: "#F0B100" }} />
              </div>
              <div className={`${styles.statMiddle} ${styles.income}`}>
                {stats.totalIncome.toLocaleString()}
              </div>
              <div className={styles.statBottom}>
                <span className={styles.trendDesc}>
                  待结算: {stats.pendingIncome.toLocaleString()}
                </span>
              </div>
            </div>
          </Card>
        </div>

        <div className={styles.tableSection}>
          <div className={styles.tableHeader}>
            <div className={styles.tableTitle}>全部管理 ({skills.length})</div>
            <div className={styles.tableControls}>
              <Input
                placeholder="搜索 Skill 名称或 ID..."
                prefix={<SearchOutlined />}
                className={styles.searchInput}
              />
              <Button
                type="text"
                icon={<FilterOutlined />}
                className={styles.filterBtn}
              />
            </div>
          </div>
          <Table
            columns={columns}
            dataSource={skills}
            pagination={false}
            loading={loading}
            rowKey="key"
            className="skill-table"
          />
        </div>
      </main>
    </div>
  );
};

export default SkillManagementPage;
