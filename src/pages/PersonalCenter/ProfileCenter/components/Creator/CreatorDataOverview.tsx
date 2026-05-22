import React, { useState, useRef } from "react";
import { Card, Typography, Row, Col, Table, message, Avatar } from "antd";
import {
  EditOutlined,
  LoadingOutlined,
  CheckOutlined,
} from "@ant-design/icons";
import styles from "./Creator.module.css";

const { Text } = Typography;

const skillColumns = [
  { title: "排名", dataIndex: "rank", key: "rank" },
  { title: "SKILL 名称", dataIndex: "name", key: "name" },
  { title: "调用量", dataIndex: "calls", key: "calls" },
  { title: "收入", dataIndex: "income", key: "income" },
  { title: "AI 评分", dataIndex: "score", key: "score" },
];

const skillData = [
  {
    rank: "#1",
    name: "智能翻译助手",
    calls: "18,234",
    income: "¥3,420",
    score: 9.2,
  },
  {
    rank: "#2",
    name: "数据分析大师",
    calls: "12,105",
    income: "¥2,180",
    score: 8.7,
  },
  {
    rank: "#3",
    name: "代码审查员",
    calls: "8,567",
    income: "¥1,560",
    score: 8.5,
  },
];

// ====================== 热力图配置 ======================
// 左侧：7行（周一到周日）
const DAYS_COUNT = 7;
// 上方：12个月 × 4周 ≈ 48列
const COLUMNS_COUNT = 48;

// 生成随机热力图数据
const generateHeatmapData = () =>
  Array.from({ length: DAYS_COUNT }, () =>
    Array.from({ length: COLUMNS_COUNT }, () => Math.floor(Math.random() * 5)),
  );

// 左侧星期：只显示 Mon Wed Fri
const dayLabels = ["Mon", "", "Wed", "", "Fri", "", ""];

// 上方月份标签（12个月）

const monthLabels = [
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
];
// ====================== 组件 ======================
export const CreatorDataOverview: React.FC = () => {
  const [avatarSrc, setAvatarSrc] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 头像上传
  const handleAvatarClick = () => fileInputRef.current?.click();
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      message.error("只能上传图片");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      message.error("不能超过5MB");
      return;
    }

    setLoading(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setAvatarSrc(ev.target?.result as string);
      setLoading(false);
      message.success("头像上传成功");
    };
    reader.onerror = () => {
      setLoading(false);
      message.error("上传失败");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const getDefaultAvatar = () =>
    "https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png";

  // 颜色
  const getColor = (val: number) => {
    const list = ["#ebedf0", "#c6e4e0", "#88d0c7", "#5abaa9", "#3ac1b3"];
    return list[val] || list[0];
  };

  const heatmapData = generateHeatmapData();

  return (
    <div className={styles.container}>
      <div className={styles.pageHeader}>
        <div className={styles.title}>数据概览</div>
        <div className={styles.desc}>查看你的创作数据与趋势</div>
      </div>

      <div className={styles.scrollableContent}>
        {/* 个人信息 */}
        <Card className={styles.profileCard}>
          <div className={styles.profileInfo}>
            <div className={styles.avatarContainer} onClick={handleAvatarClick}>
              <Avatar
                size={64}
                src={avatarSrc || getDefaultAvatar()}
                icon={loading ? <LoadingOutlined /> : null}
                className={styles.avatar}
              />
              <div className={styles.avatarOverlay}>
                <EditOutlined
                  style={{ color: "var(--color-brand-primary-active)" }}
                />
              </div>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleFileChange}
              />
            </div>

            <div>
              <div className={styles.nameRow}>
                <span className={styles.name}>Meiko</span>
                <span className={styles.badge}>
                  <CheckOutlined style={{ marginRight: 5 }} />
                  认证创作者
                </span>
              </div>
              <Text type="secondary" className={styles.meta}>
                UID: 88392147 · 注册于 2024.03.15
              </Text>
              <p className={styles.bio}>
                Ones平台产品经理，专注于AI技能生态建设
              </p>
            </div>
          </div>
        </Card>

        {/* 统计卡片 */}
        <Row gutter={16} className={styles.statsRow}>
          <Col span={6}>
            <Card className={styles.statCard}>
              <Text type="secondary">今日调用</Text>
              <div className={styles.statValue}>2,847</div>
            </Card>
          </Col>
          <Col span={6}>
            <Card className={styles.statCard}>
              <Text type="secondary">今日收入</Text>
              <div className={styles.statValue}>¥342</div>
            </Card>
          </Col>
          <Col span={6}>
            <Card className={styles.statCard}>
              <Text type="secondary">总收益</Text>
              <div className={styles.statValue}>¥8,920</div>
            </Card>
          </Col>
          <Col span={6}>
            <Card className={styles.statCard}>
              <Text type="secondary">我的SKILL</Text>
              <div className={styles.statValue}>12 个</div>
            </Card>
          </Col>
        </Row>

        <Card className={styles.heatmapCard}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitle}>
              调用量热力图{" "}
              <div className={styles.cardTyear}>
                2,847 次调用 in the last year
              </div>
            </div>

            <Text type="secondary">近一年</Text>
          </div>

          <div className={styles.heatmapWrap}>
            {/* 月份 */}
            <div className={styles.monthRow}>
              {monthLabels.map((m, i) => (
                <div key={i} className={styles.monthItem}>
                  {m}
                </div>
              ))}
            </div>

            {/* 主体：星期 + 网格 */}
            <div className={styles.heatMain}>
              {/* 星期（7行，只显示 Mon Wed Fri） */}
              <div className={styles.dayCol}>
                {dayLabels.map((d, i) => (
                  <div key={i} className={styles.dayItem}>
                    {d}
                  </div>
                ))}
              </div>

              {/* 方块 */}
              <div className={styles.heatGrid}>
                {heatmapData.map((row, ri) => (
                  <div key={ri} className={styles.heatRow}>
                    {row.map((val, ci) => (
                      <div
                        key={ci}
                        className={styles.heatBlock}
                        style={{ backgroundColor: getColor(val) }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* 图例 */}
            <div className={styles.legend}>
              <span>Less</span>
              <div className={styles.legendColors}>
                {["#ebedf0", "#c6e4e0", "#88d0c7", "#5abaa9", "#3ac1b3"].map(
                  (c, i) => (
                    <div
                      key={i}
                      style={{ backgroundColor: c }}
                      className={styles.legendBlock}
                    />
                  ),
                )}
              </div>
              <span>More</span>
            </div>
          </div>
        </Card>

        {/* TOP SKILL */}
        <Card className={styles.tableCard}>
           <div className={styles.cardTitle}>Top Skill 排行</div>
          <Table
            dataSource={skillData}
            columns={skillColumns}
            pagination={false}
            rowKey="rank"
            className={styles.transactionTable}
          />
        </Card>
      </div>
    </div>
  );
};

export default CreatorDataOverview;
