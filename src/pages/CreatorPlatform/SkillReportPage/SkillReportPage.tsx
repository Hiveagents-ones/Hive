import { useEffect, useRef, useState } from "react";
import { Input, Button, Tag, Select, Card, Typography, Progress, message as antdMessage } from "antd";
import {
  ArrowLeftOutlined, ExclamationCircleOutlined, TagOutlined, LineChartOutlined,
  FileWordOutlined, ThunderboltOutlined, BarChartOutlined, PlayCircleOutlined,
  UsergroupDeleteOutlined, CheckCircleOutlined, HistoryOutlined,
} from "@ant-design/icons";
import { useNavigate, useSearchParams } from "react-router-dom";
import StepBar from "@/pages/CreatorPlatform/components/StepBar/StepBar";
import styles from "./SkillReportPage.module.css";
import {
  getSession, getTestReport, publishSession,
  type SkillCreatorSession, type TestReport,
} from "@/api/skillCreator";

const { Title, Text } = Typography;
const MAX_TAGS = 8;

const SkillReportPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session") || "";
  const [session, setSession] = useState<SkillCreatorSession | null>(null);
  const [report, setReport] = useState<TestReport | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingPrice, setIsEditingPrice] = useState(false);
  const [skillName, setSkillName] = useState("");
  const [price, setPrice] = useState(0);
  const [visibility, setVisibility] = useState<"public" | "private">("private");
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [publishing, setPublishing] = useState(false);
  const nameInputRef = useRef<any>(null);
  const priceInputRef = useRef<any>(null);

  useEffect(() => {
    if (!sessionId) {
      antdMessage.error("缺少 session 参数");
      navigate("/creatorPlatform");
      return;
    }
    (async () => {
      try {
        const [s, r] = await Promise.all([
          getSession(sessionId), getTestReport(sessionId).catch(() => null),
        ]);
        setSession(s);
        setSkillName((s.draftMetadata.name as string) || "");
        setReport(r);
        // 读初始 tags(从 draft_metadata 或为空)
        const dt = (s.draftMetadata.tags as string[] | undefined) || [];
        setTags(dt);
      } catch (err) {
        antdMessage.error(`加载报告失败: ${(err as Error).message}`);
      }
    })();
  }, [sessionId, navigate]);

  useEffect(() => {
    if (isEditingName && nameInputRef.current) nameInputRef.current.focus();
    if (isEditingPrice && priceInputRef.current) priceInputRef.current.focus();
  }, [isEditingName, isEditingPrice]);

  const handleAddTag = () => {
    const t = newTag.trim();
    if (t && !tags.includes(t) && tags.length < MAX_TAGS) {
      setTags([...tags, t]); setNewTag("");
    }
  };

  const handleRemoveTag = (tag: string) => setTags(tags.filter((t) => t !== tag));

  const handleConfirmPublish = async () => {
    if (!session) return;
    setPublishing(true);
    try {
      await publishSession(session.id, {
        version: "v1",
        isPublic: visibility === "public",
        priceCredits: price,
        tags,
      });
      antdMessage.success("已上架");
      navigate("/skillManagementPage");
    } catch (err) {
      antdMessage.error(`上架失败: ${(err as Error).message}`);
    } finally {
      setPublishing(false);
    }
  };

  const passRate = (report?.passRate as number | undefined) ?? 0;

  // 简化:核心内容产物的代码块仅从 draft_skill_md_body 截取前 500 字符。
  const codePreview = session?.draftSkillMdBody.slice(0, 500) || "";

  return (
    <div className={styles.skillReportPage}>
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <Button type="text" icon={<ArrowLeftOutlined />} className={styles.backBtn}
                  onClick={() => navigate(`/basicConfigurationAndCode?session=${session?.id}`)}>
            返回工作台
          </Button>
          <Text className={styles.pageTitle}>Skill 详情评估报告</Text>
          <Tag color="blue" className={styles.reviewTag}>
            <HistoryOutlined style={{ margin: "0 5px" }} /> 待审核 (Under Review)
          </Tag>
        </div>
      </header>

      {/* StepBar — activeStep=3 表示当前在"详情评估"步 */}
      <div className={styles.stepBarWrapper}>
        <StepBar activeStep={3} />
      </div>

      <div className={styles.pageContent}>
        <main className={styles.contentGrid}>
          {/* 基础信息 */}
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
                    <Input ref={nameInputRef} value={skillName}
                           onChange={(e) => setSkillName(e.target.value)}
                           onBlur={() => setIsEditingName(false)}
                           onPressEnter={() => setIsEditingName(false)}
                           className={styles.nameInput} />
                  ) : (
                    <div className={styles.editableBox} onClick={() => setIsEditingName(true)}>
                      <Text className={styles.value}>{skillName || "(未命名)"}</Text>
                    </div>
                  )}
                </div>
              </div>
              <div className={styles.infoItem}>
                <Text className={styles.label}>版本号 & 状态</Text>
                <Text className={styles.value}>v1 / <span>待审核</span></Text>
              </div>
            </div>
          </Card>

          {/* 定价 */}
          <Card className={`${styles.card} ${styles.cardPricing}`}>
            <Title level={4} className={styles.cardTitle}>
              <TagOutlined style={{ color: "#F0B100" }} />
              <span className={styles.iconFont}>定价策略</span>
            </Title>
            <div className={styles.pricingContent}>
              <div className={styles.editablePrice}>
                {isEditingPrice ? (
                  <Input ref={priceInputRef} type="number" min={0} value={price}
                         onChange={(e) => setPrice(Number(e.target.value) || 0)}
                         onBlur={() => setIsEditingPrice(false)}
                         onPressEnter={() => setIsEditingPrice(false)}
                         className={styles.priceInputDark} />
                ) : (
                  <div className={styles.editableRight} onClick={() => setIsEditingPrice(true)}>
                    <Text className={styles.priceValue}>{price}</Text>
                  </div>
                )}
                <Text className={styles.priceUnit}>积分 / 次调用</Text>
              </div>
            </div>
          </Card>

          {/* 权限 */}
          <Card className={`${styles.card} ${styles.cardPermission}`}>
            <Title level={4} className={styles.cardTitle}>
              <span style={{ color: "#C27AFF" }}>◉</span>
              <span className={styles.iconFont}> 权限控制</span>
            </Title>
            <div className={styles.permissionRow}>
              <Text className={styles.label}>创建者</Text>
              <div className={styles.value}>
                <UsergroupDeleteOutlined style={{ marginRight: 10 }} />当前用户
              </div>
            </div>
            <div className={styles.permissionRow}>
              <Text className={styles.label}>可见范围</Text>
              <Select value={visibility} onChange={(v) => setVisibility(v)}>
                <Select.Option value="public">公开</Select.Option>
                <Select.Option value="private">仅个人可见</Select.Option>
              </Select>
            </div>
          </Card>

          {/* 测试得分 */}
          <Card className={`${styles.card} ${styles.cardTest}`}>
            <Title level={4} className={styles.cardTitle}>
              <LineChartOutlined style={{ color: "#05DF72" }} />
              <span className={styles.iconFont}>3. 测试评估指标</span>
            </Title>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <Progress type="circle" percent={Math.round(passRate * 100)} size={100}
                        strokeColor="#13c2c2" trailColor="rgba(19,194,194,0.2)" strokeWidth={8} />
              <div style={{ marginTop: 10, color: "#8c8c8c", fontSize: 12 }}>LLM 综合评估得分</div>
            </div>
          </Card>

          {/* 代码片段 + 标签 */}
          <Card className={`${styles.card} ${styles.cardCode}`}>
            <Title level={4} className={styles.cardTitle}>
              <FileWordOutlined />
              <span className={styles.iconFont}>2. 核心内容产物</span>
            </Title>
            <div className={styles.codePreviewSection}>
              <div className={styles.codeBlockWrapper}>
                <div className={styles.codeLabelTitle}>SKILL.md 预览</div>
                <div className={styles.codeBlock}>
                  <pre className={styles.codeText}>{codePreview}</pre>
                </div>
              </div>
              <div className={styles.tagsSection}>
                <Text className={styles.sectionLabel}>分类标签 <span style={{ color: "#62748e", fontSize: 12 }}>最多 {MAX_TAGS} 个</span></Text>
                <div className={styles.tagGroup}>
                  {tags.map((tag) => (
                    <Tag key={tag} color="cyan" closable onClose={() => handleRemoveTag(tag)} style={{ margin: 4 }}>
                      {tag}
                    </Tag>
                  ))}
                  {tags.length < MAX_TAGS && (
                    <Input className={styles.tagInputContinuous} placeholder="+ 输入后回车"
                           value={newTag} onChange={(e) => setNewTag(e.target.value)}
                           onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddTag(); }}}
                           onBlur={handleAddTag} style={{ width: "auto", maxWidth: 110, margin: 4 }} />
                  )}
                </div>
              </div>
            </div>
          </Card>
        </main>

        {/* 波 2 数据卡 — 本期静态展示 */}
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
                已采纳"使用链式 map/filter 并结构赋值"的建议。代码圈复杂度从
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
          <Button type="primary" className={styles.publishBtn}
                  loading={publishing} onClick={handleConfirmPublish}>
            立刻上架skill
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SkillReportPage;
