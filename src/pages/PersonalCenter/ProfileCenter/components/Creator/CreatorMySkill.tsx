import React, { useState } from "react";
import {
  Card,
  Button,
  Typography,
  Tag,
  Dropdown,
  Table,
  Input,
  Avatar,
} from "antd";
import { MoreOutlined, DownOutlined, UpOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import styles from "./Creator.module.css";

const { Text } = Typography;

// 类型定义
interface Reply {
  text: string;
  date: string;
}

interface Review {
  id: number;
  user: string;
  skill: string;
  comment: string;
  date: string;
  replies: Reply[];
}

interface Skill {
  id: number;
  name: string;
  status: string;
  score: number;
  calls: string;
  callsChange: string;
  income: string;
  incomeChange: string;
  createDate: string;
  tags: string[];
}

interface Competitor {
  id: number;
  name: string;
  price: string;
  calls: string;
  score: number;
}

const skillList: Skill[] = [
  {
    id: 1,
    name: "智能翻译助手",
    status: "已上线",
    score: 9.2,
    calls: "18,234",
    callsChange: "+5%",
    income: "¥3,420",
    incomeChange: "+12%",
    createDate: "2024.08.12",
    tags: ["翻译", "NLP"],
  },
  {
    id: 2,
    name: "数据分析大师",
    status: "已上线",
    score: 8.7,
    calls: "12,105",
    callsChange: "-3%",
    income: "¥2,180",
    incomeChange: "+8%",
    createDate: "2024.09.03",
    tags: ["数据可视化", "分析"],
  },
  {
    id: 3,
    name: "API 文档生成器",
    status: "审核中",
    score: 7.8,
    calls: "-",
    callsChange: "-",
    income: "-",
    incomeChange: "-",
    createDate: "2025.01.15",
    tags: ["开发工具", "API"],
  },
  {
    id: 4,
    name: "爬虫模板工具",
    status: "已上线",
    score: 8.2,
    calls: "5,432",
    callsChange: "+15%",
    income: "¥890",
    incomeChange: "-2%",
    createDate: "2024.11.20",
    tags: ["爬虫", "自动化"],
  },
];

const competitorData: Competitor[] = [
  { id: 1, name: "万能翻译器", price: "¥0.5/次", calls: "25,430", score: 9.4 },
  { id: 2, name: "多语言通", price: "¥0.3/次", calls: "31,200", score: 9.5 },
  { id: 3, name: "精准译匠", price: "¥0.8/次", calls: "12,800", score: 9.3 },
];

const initialReviews: Review[] = [
  {
    id: 1,
    user: "Alex",
    skill: "智能翻译助手",
    comment: "太好用了！批量翻译功能帮我省了很多时间，准确率也很高。",
    date: "2025-05-17",
    replies: [],
  },
  {
    id: 2,
    user: "Bob",
    skill: "数据分析大师",
    comment: "可视化功能很强大，但是希望能支持更多图表类型。",
    date: "2025-05-16",
    replies: [],
  },
];

const competitorColumns = [
  { title: "技能名称", dataIndex: "name", key: "name" },
  { title: "价格", dataIndex: "price", key: "price" },
  { title: "调用量", dataIndex: "calls", key: "calls" },
  { title: "评分", dataIndex: "score", key: "score" },
  {
    title: "",
    key: "action",
    render: () => <a style={{ color: "#3ac1b3" }}>查看</a>,
  },
];

export const CreatorMySkill: React.FC = () => {
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>(
    {},
  );
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState<string>("");
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const navigate = useNavigate();
  const toggleCompetitor = (skillId: number) => {
    setExpandedCards((prev) => ({
      ...prev,
      [skillId]: !prev[skillId],
    }));
  };

  const handleSubmitReply = (reviewId: number) => {
    if (!replyText.trim()) return;
    const today = new Date().toISOString().split("T")[0];

    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? { ...r, replies: [...r.replies, { text: replyText, date: today }] }
          : r,
      ),
    );

    setReplyText("");
    setReplyingTo(null);
  };

  return (
    <div className={styles.container}>
      <div className={styles.skillPageHeader}>
        <div>
          <div className={styles.skillTitle}>我的 Skill</div>
          <div className={styles.skillDesc}>管理你创建的 Skill</div>
        </div>
        <Button type="primary" className={styles.createSkillBtn}  onClick={() => navigate("/creatorPlatform")}>
          + 创建新的 Skill
        </Button>
      </div>

      <div className={styles.scrollableContent}>
        <div className={styles.skillGrid}>
          {skillList.map((skill) => (
            <Card key={skill.id} className={styles.skillCard}>
              <div className={styles.cardTopRow}>
                <div className={styles.nameWithStatus}>
                  <span className={styles.skillName}>{skill.name}</span>
                  <Tag
                    color={
                      skill.status === "已上线"
                        ? "green"
                        : skill.status === "审核中"
                          ? "gold"
                          : "default"
                    }
                    className={styles.statusTag}
                  >
                    {skill.status}
                  </Tag>
                </div>
                <Dropdown
                  menu={{
                    items: [
                      { key: "1", label: "编辑" },
                      { key: "2", label: "删除" },
                    ],
                  }}
                >
                  <MoreOutlined className={styles.moreIcon} />
                </Dropdown>
              </div>

              <div className={styles.aiScore}>AI 评分 {skill.score}</div>

              <div className={styles.statsRow}>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>调用</span>
                  <span className={styles.skillValue}>{skill.calls}</span>
                  {skill.callsChange !== "-" && (
                    <span
                      className={`${styles.change} ${
                        skill.callsChange.startsWith("+")
                          ? styles.positive
                          : styles.negative
                      }`}
                    >
                      {skill.callsChange}
                    </span>
                  )}
                </div>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>收益</span>
                  <span className={styles.skillValue}>{skill.income}</span>
                  {skill.incomeChange !== "-" && (
                    <span
                      className={`${styles.change} ${
                        skill.incomeChange.startsWith("+")
                          ? styles.positive
                          : styles.negative
                      }`}
                    >
                      {skill.incomeChange}
                    </span>
                  )}
                </div>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>创建于</span>
                  <span className={styles.skillValue}>{skill.createDate}</span>
                </div>
              </div>

              <div className={styles.tagRow}>
                {skill.tags.map((tag) => (
                  <Tag key={tag} className={styles.skillTag}>
                    {tag}
                  </Tag>
                ))}
              </div>

              <div className={styles.dividert} />
              <div
                className={styles.competitorRow}
                onClick={() => toggleCompetitor(skill.id)}
              >
                <Text type="secondary">竞品对比</Text>
                {expandedCards[skill.id] ? (
                  <UpOutlined className={styles.downIcon} />
                ) : (
                  <DownOutlined className={styles.downIcon} />
                )}
              </div>

              {expandedCards[skill.id] && (
                <div className={styles.competitorTable}>
                  <Table
                    dataSource={competitorData}
                    columns={competitorColumns}
                    pagination={false}
                    rowKey="id"
                    className={styles.competitorTableInner}
                  />
                </div>
              )}
            </Card>
          ))}
        </div>
        <div className={styles.divider}>
          <span className={styles.sectionLabel}>REVIEWS</span>
        </div>
        <Card className={styles.reviewsCard}>
          <div className={styles.reviewsTitle}>用户评价</div>
          {reviews.map((review) => (
            <div key={review.id} className={styles.reviewItem}>
              {/* 1. 用户评论（头像+昵称+内容+日期） */}
              <div className={styles.reviewHeader}>
                <Avatar className={styles.reviewAvatar} size={40}>
                  {review.user[0]}
                </Avatar>

                <div className={styles.reviewInfo}>
                  <span className={styles.reviewer}>
                    {review.user} · {review.skill}
                  </span>
                  <p className={styles.reviewText}>{review.comment}</p>
                  <div className={styles.reviewDate}>{review.date}</div>
                </div>
              </div>

              {/* 2. 回复按钮（精准放在黄色圈住的位置：评论下方、回复块上方） */}
              <div
                className={styles.replyBtn}
                onClick={() => setReplyingTo(review.id)}
              >
                回复
              </div>

              {/* 3. 已回复内容 */}
              {review.replies.map((reply, idx) => (
                <div key={idx} className={styles.replyBlock}>
                  <div className={styles.replyHeader}>
                    <span className={styles.replyAuthor}>Me · 创作者</span>
                    <div className={styles.replyDate}>{reply.date}</div>
                  </div>
                  <p className={styles.replyText}>{reply.text}</p>
                </div>
              ))}

              {/* 4. 回复输入框 */}
              {replyingTo === review.id && (
                <div className={styles.replyInputWrap}>
                  <Input.TextArea
                    placeholder={`回复 ${review.user}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    autoSize={{ minRows: 2, maxRows: 5 }}
                    className={styles.replyInput}
                  />
                  <div className={styles.replyActions}>
                    <Button
                      className={styles.cancelBtn}
                      onClick={() => {
                        setReplyingTo(null);
                        setReplyText("");
                      }}
                    >
                      取消
                    </Button>
                    <Button
                      type="primary"
                      className={styles.sendBtn}
                      onClick={() => handleSubmitReply(review.id)}
                    >
                      发送
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export default CreatorMySkill;
