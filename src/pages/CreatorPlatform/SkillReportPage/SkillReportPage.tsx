import React, { useState, useRef, useEffect } from "react";
import { Input, Button, Tag, Select, Card, Typography, Progress } from "antd";
import {
  ArrowLeftOutlined,
  ExclamationCircleOutlined,
  TagOutlined,
  LineChartOutlined,
  FileWordOutlined,
  ThunderboltOutlined,
  BarChartOutlined,
  PlayCircleOutlined,
  UsergroupDeleteOutlined,
  CheckCircleOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import StepBar from "@/pages/CreatorPlatform/components/StepBar/StepBar";
import styles from "./SkillReportPage.module.css";

const { Title, Text } = Typography;

const SkillReportPage: React.FC = () => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingPrice, setIsEditingPrice] = useState(false);
  const [skillName, setSkillName] = useState(
    "高级数据处理节点 (DataProcessor Pro)",
  );
  const [price, setPrice] = useState(150);
  const navigate = useNavigate();

  const nameInputRef = useRef<any>(null);
  const priceInputRef = useRef<any>(null);

  useEffect(() => {
    if (isEditingName && nameInputRef.current) nameInputRef.current.focus();
    if (isEditingPrice && priceInputRef.current) priceInputRef.current.focus();
  }, [isEditingName, isEditingPrice]);

  const handleConfirmPublish = () => navigate("/skillManagementPage");

  const [selectedFile, setSelectedFile] = useState("core_logic.py");
  const fileContents: Record<string, string> = {
    "core_logic.py": `function processData(inputData) {
  // AI建议优化：使用链式 map/filter 并结构赋值
  return inputData
    .filter(({ active, value }) => active && value > 100)
    .map(({ id, value }) => ({
      id,
      normalized: value / 100,
      status: 'high'
    }));
}`,
    "helper.py": `def helper_process(data):
    """数据清洗辅助函数"""
    cleaned = []
    for item in data:
        if item["value"] > 100:
            cleaned.append({
                "id": item["id"],
                "normalized": item["value"] / 100,
                "status": "high"
            })
    return cleaned`,
  };

  const [tags, setTags] = useState([
    "#自动化",
    "#数据清洗",
    "#NodeJS",
    "#python",
  ]);
  const [newTag, setNewTag] = useState("");
  const maxTags = 8;

  const handleAddTag = () => {
    const t = newTag.trim();
    if (t && !tags.includes(t) && tags.length < maxTags) {
      setTags([...tags, t]);
      setNewTag("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  return (
    <div className={styles.skillReportPage}>
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            className={styles.backBtn}
            onClick={() => navigate("/skillWorkbench")}
          >
            返回工作台
          </Button>
          <Text className={styles.pageTitle}>Skill 详情评估报告</Text>
          <Tag color="blue" className={styles.reviewTag}>
            <HistoryOutlined style={{ margin: "0 5px" }} /> 待审核 (Under
            Review)
          </Tag>
        </div>
      </header>

      {/* 👇 修复点：把 StepBar 从 flex 布局中移出来，改为绝对定位 */}
      <div className={styles.stepBarWrapper}>
        <StepBar activeStep={3} />
      </div>

      {/* 右侧内容（不受影响，正常显示） */}
      <div className={styles.pageContent}>
        <main className={styles.contentGrid}>
          <Card className={`${styles.card} ${styles.cardBaseInfo}`}>
            <Title level={4} className={styles.cardTitle}>
              <ExclamationCircleOutlined className={styles.icon} />
              <span className={styles.iconFont}>1. 基础信息</span>
            </Title>
            <div className={styles.infoRow}>
              <div className={styles.infoItem}>
                <Text className={styles.label}>名称</Text>
                <div className={styles.editableField}>
                  {isEditingName ? (
                    <Input
                      ref={nameInputRef}
                      value={skillName}
                      onChange={(e) => setSkillName(e.target.value)}
                      onBlur={() => setIsEditingName(false)}
                      onPressEnter={() => setIsEditingName(false)}
                      className={styles.nameInput}
                    />
                  ) : (
                    <div
                      className={styles.editableBox}
                      onClick={() => setIsEditingName(true)}
                    >
                      <Text className={styles.value}>{skillName}</Text>
                    </div>
                  )}
                </div>
              </div>
              <div className={styles.infoItem}>
                <Text className={styles.label}>版本号 & 状态</Text>
                <Text className={styles.value}>
                  v1.0.0 / <span>待审核</span>
                </Text>
              </div>
            </div>
            <div className={`${styles.infoRow} ${styles.fullWidth}`}>
              <Text className={styles.label}>描述</Text>
              <div className={`${styles.value} ${styles.descriptionText}`}>
                解析并清洗传入的数据，自动提取核心字段并转换为标准化的 JSON
                结构供下游 Agent 使用。
              </div>
            </div>
            <div className={styles.infoRow}>
              <div className={styles.infoItem}>
                <Text className={styles.label}>适用 Agent 类型</Text>
                <div className={styles.value}>数据分析师, 研发工程师</div>
              </div>
              <div className={styles.infoItem}>
                <Text className={styles.label}>创建 / 更新时间</Text>
                <Text className={styles.value}>2026-04-27 14:30:00</Text>
              </div>
            </div>
          </Card>

          <Card className={`${styles.card} ${styles.cardPricing}`}>
            <Title level={4} className={styles.cardTitle}>
              <TagOutlined style={{ color: "#F0B100" }} />
              <span className={styles.iconFont}>定价策略</span>
            </Title>
            <div className={styles.pricingContent}>
              <div className={styles.editablePrice}>
                {isEditingPrice ? (
                  <Input
                    ref={priceInputRef}
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val >= 0 || e.target.value === "") setPrice(val);
                    }}
                    onBlur={() => setIsEditingPrice(false)}
                    onPressEnter={() => setIsEditingPrice(false)}
                    className={styles.priceInputDark}
                  />
                ) : (
                  <div
                    className={styles.editableRight}
                    onClick={() => setIsEditingPrice(true)}
                  >
                    <Text className={styles.priceValue}>{price}</Text>
                  </div>
                )}
                <Text className={styles.priceUnit}>积分 / 次调用</Text>
              </div>
              <Text className={styles.reviewStatus}>
                审批状态：<span>待财务审批</span>
              </Text>
            </div>
          </Card>

          <Card className={`${styles.card} ${styles.cardPermission}`}>
            <Title level={4} className={styles.cardTitle}>
              <span style={{ color: "#C27AFF" }}>◉</span>
              <span className={styles.iconFont}> 权限控制</span>
            </Title>
            <div className={styles.permissionRow}>
              <Text className={styles.label}>创建者</Text>
              <div className={styles.value}>
                <UsergroupDeleteOutlined style={{ marginRight: 10 }} />
                当前用户
              </div>
            </div>
            <div className={styles.permissionRow}>
              <Text className={styles.label}>可见范围</Text>
              <Select
                defaultValue="公开"
                classNames={{
                  popup: {
                    root: "skill-report-select-dropdown",
                  },
                }}
              >
                <Select.Option value="public">公开</Select.Option>
                <Select.Option value="private">仅个人可见</Select.Option>
                <Select.Option value="team">指定团队可见</Select.Option>
              </Select>
            </div>
          </Card>

          <Card className={`${styles.card} ${styles.cardTest}`}>
            <Title level={4} className={styles.cardTitle}>
              <LineChartOutlined style={{ color: "#05DF72" }} />
              <span className={styles.iconFont}>3. 测试评估指标</span>
            </Title>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <Progress
                type="circle"
                percent={85}
                size={100}
                strokeColor="#13c2c2"
                trailColor="rgba(19, 194, 194, 0.2)"
                strokeWidth={8}
                format={() => (
                  <span style={{ fontSize: 28, color: "#13c2c2" }}>85</span>
                )}
              />
              <div
                style={{
                  marginTop: 10,
                  color: "#8c8c8c",
                  fontSize: 12,
                  borderBottom: "1px solid var(--color-nav-item-bg-active)",
                  paddingBottom: 10,
                }}
              >
                LLM 综合评估得分
              </div>
            </div>
            <div className={styles.testDetails}>
              <div className={styles.detailItem}>
                <Text className={styles.label}>测试场景</Text>
                <Text className={styles.value}>4 场景 × 3 次运行</Text>
              </div>
              <div className={styles.detailItem}>
                <Text className={styles.label}>平均耗时</Text>
                <Text className={styles.value}>124 ms</Text>
              </div>
              <div className={styles.detailItem}>
                <Text className={styles.label}>成功率</Text>
                <Text className={`${styles.value} ${styles.success}`}>
                  100%
                </Text>
              </div>
              <div className={styles.detailItem}>
                <Text className={styles.label}>稳定性</Text>
                <Text className={`${styles.value} ${styles.stability}`}>
                  极高 (A+)
                </Text>
              </div>
            </div>
          </Card>

          <Card className={`${styles.card} ${styles.cardCode}`}>
            <Title level={4} className={styles.cardTitle}>
              <span className={styles.icon}>
                <FileWordOutlined />
              </span>
              <span className={styles.iconFont}>2. 核心内容产物</span>
            </Title>
            <div className={styles.codePreviewSection}>
              <div className={styles.codeBlockWrapper}>
                <div className={styles.codeLabelTitle}>
                  SKILL 代码片段 (预览)
                </div>
                <div className={styles.codeBlock}>
                  <pre className={styles.codeText}>
                    {fileContents[selectedFile]}
                  </pre>
                </div>
              </div>
              <div className={styles.tagsSection}>
                <Text className={styles.sectionLabel}>关联素材与依赖</Text>
                <div className={styles.fileList}>
                  {["core_logic.py", "helper.py"].map((file) => (
                    <div
                      key={file}
                      className={`${styles.fileItem} ${selectedFile === file ? styles.active : ""}`}
                      onClick={() => setSelectedFile(file)}
                    >
                      {file}
                    </div>
                  ))}
                </div>
                <Text className={styles.sectionLabel}>
                  分类标签{" "}
                  <span style={{ color: "#62748e", fontSize: 12 }}>
                    最多8个
                  </span>
                </Text>
                <div className={styles.tagGroup}>
                  {tags.map((tag) => (
                    <Tag
                      key={tag}
                      color="cyan"
                      closable
                      onClose={() => handleRemoveTag(tag)}
                      style={{ margin: 4 }}
                    >
                      {tag}
                    </Tag>
                  ))}
                  {tags.length < maxTags && (
                    <Input
                      className={styles.tagInputContinuous}
                      placeholder="+ 输入后回车"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={handleKeyDown}
                      onBlur={handleAddTag}
                      autoFocus
                      style={{ width: "auto", maxWidth: 110, margin: 4 }}
                    />
                  )}
                </div>
              </div>
            </div>
          </Card>
        </main>

        <div className={styles.bottomRow}>
          <Card className={`${styles.card} ${styles.cardOptimization}`}>
            <Title level={4} className={styles.cardTitle}>
              <ThunderboltOutlined style={{ color: "#FDC700" }} />
              <span className={styles.iconFont}>4. 优化建议历史</span>
            </Title>
            <div className={styles.suggestionItem}>
              <div className={styles.suggestionTitle}>
                <CheckCircleOutlined style={{ marginRight: 8 }} />
                AI 代码重构采纳记录
              </div>
              <div className={styles.suggestionDesc}>
                已采纳“使用链式 map/filter 并结构赋值”的建议。代码圈复杂度从
                O(n) 嵌套降低至扁平流式处理。
              </div>
            </div>
            <div className={styles.suggestionFooter}>
              <Text className={styles.improvement}>{"</>"} 1 次结构调整</Text>
              <Text className={styles.improvement}>
                <PlayCircleOutlined style={{ marginRight: 10 }} />
                运行效能提升 15%
              </Text>
            </div>
          </Card>

          <Card className={`${styles.card} ${styles.cardMarket}`}>
            <Title level={4} className={styles.cardTitle}>
              <BarChartOutlined style={{ color: "#51A2FF" }} />
              <span className={styles.iconFont}>6. 市场运营数据</span>
            </Title>
            <div className={styles.marketGrid}>
              <div className={styles.marketItem}>
                <Text className={styles.label}>累计调用次数</Text>
                <div className={styles.value}>0</div>
              </div>
              <div className={styles.marketItem}>
                <Text className={styles.label}>调用成功率</Text>
                <div className={styles.value}>--</div>
              </div>
              <div className={styles.marketItem}>
                <Text className={styles.label}>用户评分</Text>
                <div className={styles.value}>☆ 暂无评价</div>
              </div>
              <div className={styles.marketItem}>
                <Text className={styles.label}>累计收入 (积分)</Text>
                <div className={styles.income}>0</div>
              </div>
            </div>
          </Card>
        </div>
        {/* 固定在底部的按钮 */}
        <div className={styles.fixedPublishButton}>
          <Button
            type="primary"
            className={styles.publishBtn}
            onClick={handleConfirmPublish}
          >
            立刻上架skill
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SkillReportPage;
