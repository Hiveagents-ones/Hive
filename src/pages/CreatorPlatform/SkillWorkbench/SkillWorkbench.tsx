import { useState, useEffect, useRef } from "react";
import { Button, Tag, Drawer } from "antd";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftOutlined,
  UploadOutlined,
  SettingOutlined,
  TagOutlined,
  CheckOutlined,
  ThunderboltOutlined,
  DoubleLeftOutlined,
  DoubleRightOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import skillWorkbenchHeaderIcon from "@/assets/skillWorkbench_header_icon.png";
import skillWorkbenchSidebarTestIcon from "@/assets/skillWorkbench_sidebar_test_icon.png";
import skillWorkbenchCodeIcon from "@/assets/skillWorkbench_code_icon.png";
import skillWorkbenchSandboxBtnIcon from "@/assets/skillWorkbench_sandbox_btn_icon.png";
import skillWorkbenchSandboxLightBtnIcon from "@/assets/skillWorkbench_sandbox_light_btn_icon.png";
import skillWorkbenchDiffIcon from "@/assets/skillWorkbench_diff_icon.png";
import styles from "./SkillWorkbench.module.css";

const sidebarItems = [
  { id: 0, label: "基础配置与代码草稿", icon: <SettingOutlined /> },
  { id: 1, label: "市场定价建议", icon: <TagOutlined /> },
  { id: 2, label: "测试与发布", icon: skillWorkbenchSidebarTestIcon },
];

const mockCode = `async function processRequirement(input) {
  const parsed = await parseInput(input);
  const intent = await classifyIntent(parsed);
  return generateResponse(intent);
}

module.exports = { processRequirement };`;

type DiffFile = {
  name: string;
  originalScore: number;
  suggestedScore: number;
  originalCode: string;
  suggestedCode: string;
};

const diffFiles: DiffFile[] = [
  {
    name: "processRequirement.js",
    originalScore: 78,
    suggestedScore: 98,
    originalCode: `async function processRequirement(input) {
  const parsed = await parseInput(input);
  const intent = await classifyIntent(parsed);
  return generateResponse(intent);
}

module.exports = { processRequirement };`,
    suggestedCode: `async function processRequirement(input) {
  const parsed = await parseInput(input);
  const intent = await classifyIntent(parsed);
  return generateResponse(intent);
}

module.exports = { processRequirement };`,
  },
  {
    name: "classifyIntent.js",
    originalScore: 65,
    suggestedScore: 92,
    originalCode: `function classifyIntent(parsed) {
  if (parsed.type === "task") return "task";
  if (parsed.type === "question") return "question";
  return "unknown";
}`,
    suggestedCode: `function classifyIntent(parsed) {
  const intentMap = {
    task: "task",
    question: "question",
    bug: "bug_report",
  };
  return intentMap[parsed.type] || "unknown";
}`,
  },
  {
    name: "generateResponse.js",
    originalScore: 82,
    suggestedScore: 95,
    originalCode: `function generateResponse(intent) {
  let response = "";
  for (let i = 0; i < intent.length; i++) {
    response += intent[i];
  }
  return response;
}`,
    suggestedCode: `function generateResponse(intent) {
  return intent.split("").reverse().join("");
}`,
  },
];

const sandboxTestCases = {
  title: "$ start-test-pipeline --mode=mvp3-auto-iterate",
  cases: [
    {
      id: "case-1",
      title: "[阶段 5 (触发)]",
      description: "Django API 创建任务 TestRun",
    },
    {
      id: "case-2",
      title: "[Celery 队列]",
      description: "放入 skill-test 队列",
    },
    {
      id: "case-3",
      title: "[Celery Worker]",
      description: "从 OSS 拉取 manifest.yaml + SKILL.md",
    },
    {
      id: "case-4",
      title: "[Celery Worker]",
      description: "起测试 Agent 容器 (skill-test 镜像)",
    },
    {
      id: "case-5",
      title: "[Celery Worker]",
      description: "注入 skill，LLM 生成 4 个典型场景",
    },
    {
      id: "case-6",
      title: "[Celery Worker]",
      description: "跑场景，观察行为并实时采集日志",
      list: [
        {
          id: "case-6-1",
          title: "测试场景 1: [日志已采集]",
        },
        {
          id: "case-6-2",
          title: "测试场景 2: [日志已采集]",
        },
        {
          id: "case-6-3",
          title: "测试场景 3: [日志已采集]",
        },
        {
          id: "case-6-4",
          title: "测试场景 4: [日志已采集]",
        },
      ],
    },
    {
      id: "case-7",
      title: "[阶段 5 (评分)]",
      description: "调用评估 LLM 分析代码规范与逻辑",
      warning: "LLM 评分：场景 3 (异常脏数据) 未达标，未能正确抛出 halt 异常。",
    },
    {
      id: "case-8",
      title: "[阶段 6 (调优)]",
      description: "发现未达标：LLM 修改 prompt (自迭代)",
      list: [
        {
          id: "case-8-1",
          title: "1/3 轮：LLM 正在修改代码 prompt 与 hook...",
        },
        {
          id: "case-8-2",
          title: "第 1 轮自迭代后，重测通过！已交还给创作者流转下个阶段。",
        },
      ],
    },
    {
      id: "case-9",
      title: "[Celery Worker]",
      description: "将最新版写 TestRun 结果到 DB",
    },
    {
      id: "case-10",
      title: "[阶段 7 (流转)]",
      description: "推送 SSE 完成事件，唤起详情评估报告",
    },
    {
      id: "case-11",
      title: "[阶段 8 (审核)]",
      description: "人工审核 Skill 质量与安全性",
    },
    {
      id: "case-12",
      title: "[阶段 9 (打包)]",
      description: "打包 Skill 为可部署镜像",
      list: [
        {
          id: "case-12-1",
          title: "构建 Docker 镜像: skill-process-requirement:v1.2.0",
        },
        {
          id: "case-12-2",
          title: "镜像体积优化: 从 1.2GB 压缩至 340MB",
        },
      ],
    },
    {
      id: "case-13",
      title: "[阶段 10 (签名)]",
      description: "数字签名验证完整性",
    },
    {
      id: "case-14",
      title: "[阶段 11 (发布)]",
      description: "推送至 Skill 市场",
      list: [
        {
          id: "case-14-1",
          title: "上架 Skill 市场: 需求解析助手",
        },
        {
          id: "case-14-2",
          title: "生成分享链接与二维码",
        },
      ],
    },
    {
      id: "case-15",
      title: "[阶段 12 (监控)]",
      description: "接入运行监控与告警",
      warning: "监控告警：首次发布建议开启性能基线追踪，便于后续迭代优化。",
    },
  ],
};

const SkillWorkbench = () => {
  const isDarkMode = useDarkModeValue();
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState<number>(0);
  const [skillName, setSkillName] = useState<string>("需求解析助手");
  const [price, setPrice] = useState<number>(150);
  const [currentFileIndex, setCurrentFileIndex] = useState<number>(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [receivedCases, setReceivedCases] = useState<
    typeof sandboxTestCases.cases
  >([]);
  const [showComplete, setShowComplete] = useState(false);
  const [readyCaseIds, setReadyCaseIds] = useState<Set<string>>(new Set());
  const [readySubIds, setReadySubIds] = useState<Set<string>>(new Set());
  const [hasTested, setHasTested] = useState(false);
  const drawerBodyRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLDivElement>(null);
  const basicConfigRef = useRef<HTMLDivElement>(null);
  const marketPricingRef = useRef<HTMLDivElement>(null);
  const testAndReleaseRef = useRef<HTMLDivElement>(null);
  const isScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentFile = diffFiles[currentFileIndex];
  const showNav = diffFiles.length > 1;

  const onBackChat = () => navigate(-1);

  const handlePrevFile = () => {
    setCurrentFileIndex((i) => (i === 0 ? diffFiles.length - 1 : i - 1));
  };

  const handleNextFile = () => {
    setCurrentFileIndex((i) => (i === diffFiles.length - 1 ? 0 : i + 1));
  };

  const handleSidebarClick = (id: number) => {
    setActiveItem(id);
    const refMap: Record<number, React.RefObject<HTMLDivElement | null>> = {
      0: basicConfigRef,
      1: marketPricingRef,
      2: testAndReleaseRef,
    };
    const targetEl = refMap[id]?.current;
    const containerEl = mainContentRef.current;
    if (targetEl && containerEl) {
      isScrollingRef.current = true;
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      const targetRect = targetEl.getBoundingClientRect();
      const containerRect = containerEl.getBoundingClientRect();
      const scrollTop =
        containerEl.scrollTop + targetRect.top - containerRect.top;
      containerEl.scrollTo({ top: scrollTop, behavior: "smooth" });
      scrollTimeoutRef.current = setTimeout(() => {
        isScrollingRef.current = false;
      }, 500);
    }
  };

  useEffect(() => {
    if (drawerBodyRef.current) {
      drawerBodyRef.current.scrollTop = drawerBodyRef.current.scrollHeight;
    }
  }, [receivedCases, showComplete]);

  useEffect(() => {
    const el = mainContentRef.current;
    if (!el) return;

    const handleScroll = () => {
      if (isScrollingRef.current) return;
      const contentRect = el.getBoundingClientRect();
      const triggerLine = contentRect.top + contentRect.height / 3;

      const sections = [
        { ref: basicConfigRef, id: 0 },
        { ref: marketPricingRef, id: 1 },
        { ref: testAndReleaseRef, id: 2 },
      ];

      let activeId = 0;
      for (let i = sections.length - 1; i >= 0; i--) {
        const sectionEl = sections[i].ref.current;
        if (sectionEl) {
          const rect = sectionEl.getBoundingClientRect();
          if (rect.top <= triggerLine) {
            activeId = sections[i].id;
            break;
          }
        }
      }
      setActiveItem(activeId);
    };

    el.addEventListener("scroll", handleScroll);
    handleScroll();
    return () => el.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) {
      setReceivedCases([]);
      setShowComplete(false);
      setReadyCaseIds(new Set());
      setReadySubIds(new Set());
      return;
    }

    let index = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const scheduleNext = () => {
      if (index < sandboxTestCases.cases.length) {
        const currentCase = sandboxTestCases.cases[index];
        const isLast = index === sandboxTestCases.cases.length - 1;

        setReceivedCases((prev) => [...prev, currentCase]);

        let caseReadyDelay: number;
        if (currentCase.list && currentCase.list.length > 0) {
          caseReadyDelay = (currentCase.list.length + 1) * 200;
          currentCase.list.forEach((sub, i) => {
            const subTimer = setTimeout(
              () => {
                setReadySubIds((prev) => new Set(prev).add(sub.id));
              },
              (i + 1) * 200,
            );
            timers.push(subTimer);
          });
        } else {
          caseReadyDelay = 400;
        }

        const caseTimer = setTimeout(() => {
          setReadyCaseIds((prev) => new Set(prev).add(currentCase.id));
          if (isLast) {
            setShowComplete(true);
          }
        }, caseReadyDelay);
        timers.push(caseTimer);

        const nextTimer = setTimeout(() => {
          index++;
          scheduleNext();
        }, caseReadyDelay + 400);
        timers.push(nextTimer);
      }
    };

    scheduleNext();

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [drawerOpen]);

  return (
    <div className={styles.skillWorkbenchContainer}>
      <div className={styles.skillWorkbenchHeader}>
        <div className={styles.headerLeft}>
          <Button className={styles.backBtn} type="text" onClick={onBackChat}>
            <ArrowLeftOutlined className={styles.backIcon} />
            <span className={styles.backText}>返回对话</span>
          </Button>
          <div className={styles.headerDivider} />
          <div className={styles.headerTitleArea}>
            <img
              className={styles.headerTitleIcon}
              src={skillWorkbenchHeaderIcon}
            />
            <span className={styles.headerTitleText}>Skill 工作台</span>
            <span className={styles.headerTag}>草稿模式</span>
          </div>
        </div>
        <div className={styles.headerRight}>
          {hasTested ? (
            <div className={styles.headerRightTested}>
              <Tag className={styles.testPassTag}>
                <CheckOutlined />
                测试已通过
              </Tag>
              <Button className={styles.publishBtn}>
                <UploadOutlined />
                提交发布与分享
              </Button>
            </div>
          ) : (
            <Button className={styles.submitBtn}>
              <UploadOutlined className={styles.submitBtnIcon} />
              <span className={styles.submitBtnText}>需先完成测试方可提交</span>
            </Button>
          )}
        </div>
      </div>
      <div className={styles.content}>
        {/* sidebar  */}
        <div className={styles.sidebar}>
          <div className={styles.sidebarTitle}>工作台导航</div>
          <div className={styles.sidebarList}>
            {sidebarItems.map((item) => (
              <div
                key={item.id}
                className={`${styles.sidebarItem} ${
                  activeItem === item.id ? styles.sidebarItemActive : ""
                }`}
                onClick={() => handleSidebarClick(item.id)}
              >
                {typeof item.icon === "string" ? (
                  <img
                    className={styles.sidebarItemIcon}
                    src={item.icon}
                    alt=""
                  />
                ) : (
                  <span className={styles.sidebarItemIcon}>{item.icon}</span>
                )}
                <span className={styles.sidebarItemText}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
        {/* main content */}
        <div className={styles.mainContent} ref={mainContentRef}>
          <div className={styles.mainBody}>
            {/* 基础配置与代码草稿 */}
            <div className={styles.basicConfig} ref={basicConfigRef}>
              <div className={styles.mainHeader}>
                <div
                  className={`${styles.mainHeaderIcon} ${styles.basicConfigIcon}`}
                >
                  {sidebarItems[0].icon}
                </div>
                <div className={styles.mainHeaderText}>
                  {sidebarItems[0].label}
                </div>
              </div>
              <div className={styles.basicConfigContent}>
                <div className={styles.formGroup}>
                  <div className={styles.formLabel}>Skill 名称</div>
                  <input
                    className={styles.formInput}
                    type="text"
                    placeholder="请输入 Skill 名称"
                    value={skillName}
                    onChange={(e) => setSkillName(e.target.value)}
                  />
                </div>
                <div className={styles.formGroup}>
                  <div className={styles.formLabel}>适用 Agent 角色</div>
                  <input
                    className={`${styles.formInput} ${styles.formInputReadonly}`}
                    type="text"
                    readOnly
                    defaultValue="通用 Agent"
                  />
                </div>
                <div className={styles.formGroup}>
                  <div className={styles.formLabel}>核心描述</div>
                  <textarea
                    className={`${styles.formTextarea} ${styles.formInputReadonly}`}
                    readOnly
                    rows={4}
                    defaultValue="该 Skill 用于处理用户的自然语言输入，并将其转化为结构化的任务指令，供下游 Agent 执行。"
                  />
                </div>
                <div className={styles.formGroup}>
                  <div className={styles.formLabel}>
                    <img
                      className={styles.formLabelIcon}
                      src={skillWorkbenchCodeIcon}
                      alt=""
                    />
                    逻辑框架代码 (Node.js)
                  </div>
                  <pre className={styles.codeBlock}>
                    <code>{mockCode}</code>
                  </pre>
                </div>
              </div>
            </div>
            {/* 市场定价建议 */}
            <div className={styles.marketPricing} ref={marketPricingRef}>
              <div className={styles.mainHeader}>
                <div
                  className={`${styles.mainHeaderIcon} ${styles.marketPricingIcon}`}
                >
                  {sidebarItems[1].icon}
                </div>
                <div className={styles.mainHeaderText}>
                  {sidebarItems[1].label}
                </div>
                <Tag className={styles.marketPricingTag}>系统智能建议</Tag>
              </div>
              <div className={styles.marketPricingContent}>
                <div className={styles.marketPricingLeft}>
                  <div className={styles.currentPriceRow}>
                    <span className={styles.currentPriceLabel}>当前定价：</span>
                    <span className={styles.currentPriceValue}>¥{price}</span>
                  </div>
                  <div className={styles.currentPriceDesc}>
                    AI 综合评估了该 Skill
                    的代码复杂度、预期算力消耗以及应用场景广泛度。建议定价为{" "}
                    {price} 积分/次调用。您可以在测试完成后再做调整。
                  </div>
                </div>
                <div className={styles.marketPricingRight}>
                  <Button
                    className={styles.priceBtn}
                    onClick={() => setPrice((p) => Math.max(0, p - 1))}
                  >
                    -
                  </Button>
                  <input
                    className={styles.priceInput}
                    type="number"
                    value={price}
                    onChange={(e) =>
                      setPrice(Math.max(0, Number(e.target.value)))
                    }
                  />
                  <Button
                    className={styles.priceBtn}
                    onClick={() => setPrice((p) => p + 1)}
                  >
                    +
                  </Button>
                </div>
              </div>
              <Button
                className={styles.sandboxBtn}
                onClick={() => setDrawerOpen(true)}
              >
                <img
                  className={styles.sandboxBtnIcon}
                  src={
                    isDarkMode
                      ? skillWorkbenchSandboxBtnIcon
                      : skillWorkbenchSandboxLightBtnIcon
                  }
                  alt=""
                />
                <span>{hasTested ? "重新测试" : "启动 沙箱测试"}</span>
              </Button>
            </div>
            {/* 测试与发布 */}
            <div className={styles.testAndRelease} ref={testAndReleaseRef}>
              <div
                className={`${styles.mainHeader} ${!hasTested ? styles.mainHeaderInactive : ""}`}
              >
                <div
                  className={`${styles.mainHeaderIcon} ${styles.testAndReleaseIcon}`}
                >
                  <img
                    className={styles.testAndReleaseIconImg}
                    src={skillWorkbenchSidebarTestIcon}
                    alt=""
                  />
                </div>
                <div className={styles.mainHeaderText}>
                  {sidebarItems[2].label}
                </div>
                {hasTested ? (
                  <Tag className={styles.testAndReleaseTag}>
                    <CheckOutlined />
                    评估完成
                  </Tag>
                ) : (
                  <Tag className={styles.testPendingTag}>待执行测试</Tag>
                )}
              </div>
              {hasTested && (
                <>
                  <div className={styles.scoreCard}>
                    <div className={styles.scoreLeft}>
                      <div className={styles.scoreCircle}>
                        <div className={styles.scoreCircleInner}>
                          <span className={styles.scoreValue}>85</span>
                        </div>
                      </div>
                      <div className={styles.scoreText}>
                        <div className={styles.scoreTitle}>
                          LLM 代码评估得分
                        </div>
                        <div className={styles.scoreDesc}>
                          功能场景验证 4/4
                          全部通过！但代码逻辑仍有可优化空间以降低圈复杂度。
                        </div>
                      </div>
                    </div>
                    <Button className={styles.optimizeBtn}>
                      <ThunderboltOutlined />
                      <span>一键采纳优化代码</span>
                    </Button>
                  </div>
                  <div className={styles.diffWrapper}>
                    {showNav && (
                      <Button
                        className={styles.diffNavBtn}
                        onClick={handlePrevFile}
                      >
                        <DoubleLeftOutlined />
                      </Button>
                    )}
                    <div className={styles.diffCard}>
                      <div className={styles.diffHeader}>
                        <div className={styles.diffHeaderLeft}>
                          <img
                            className={styles.diffHeaderIcon}
                            src={skillWorkbenchDiffIcon}
                            alt=""
                          />
                          <span className={styles.diffHeaderTitle}>
                            优化对比视图 (Diff)
                          </span>
                        </div>
                        <span className={styles.diffHeaderFile}>
                          {currentFile.name}
                        </span>
                      </div>
                      <div className={styles.diffBody}>
                        <div className={styles.diffSide}>
                          <div
                            className={`${styles.diffSideHeader} ${styles.diffSideHeaderOriginal}`}
                          >
                            <span>
                              原始逻辑 (得分: {currentFile.originalScore})
                            </span>
                          </div>
                          <pre
                            className={`${styles.diffCode} ${styles.diffCodeOriginal}`}
                          >
                            <code>{currentFile.originalCode}</code>
                          </pre>
                        </div>
                        <div className={styles.diffSide}>
                          <div
                            className={`${styles.diffSideHeader} ${styles.diffSideHeaderSuggested}`}
                          >
                            <span>
                              AI 建议逻辑 (得分: {currentFile.suggestedScore})
                            </span>
                          </div>
                          <pre
                            className={`${styles.diffCode} ${styles.diffCodeSuggested}`}
                          >
                            <code>{currentFile.suggestedCode}</code>
                          </pre>
                        </div>
                      </div>
                    </div>
                    {showNav && (
                      <Button
                        className={styles.diffNavBtn}
                        onClick={handleNextFile}
                      >
                        <DoubleRightOutlined />
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <Drawer
        placement="right"
        onClose={() => setDrawerOpen(false)}
        open={drawerOpen}
        width={520}
        closable={false}
        mask={true}
        className={styles.sandboxDrawer}
        styles={{
          content: {
            background: "var(--v-skill-workbench-sandbox-drawer-bg-color)",
          },
          body: { padding: 0 },
        }}
      >
        <div className={styles.sandboxDrawerInner}>
          <div className={styles.sandboxDrawerHeader}>
            <div className={styles.sandboxDrawerTitleArea}>
              <img
                className={styles.sandboxDrawerIcon}
                src={skillWorkbenchSidebarTestIcon}
                alt=""
              />
              <span className={styles.sandboxDrawerTitle}>
                测试沙箱引擎 (自迭代版)
              </span>
            </div>
            <Button
              className={styles.sandboxDrawerCloseBtn}
              onClick={() => setDrawerOpen(false)}
              type="text"
            >
              <CloseOutlined />
            </Button>
          </div>
          <div className={styles.sandboxDrawerBody} ref={drawerBodyRef}>
            <div className={styles.sandboxDrawerCmd}>
              {sandboxTestCases.title}
            </div>
            <div className={styles.sandboxCaseList}>
              {receivedCases.map((c) => (
                <div key={c.id} className={styles.sandboxCaseItem}>
                  <div className={styles.sandboxCaseMain}>
                    {readyCaseIds.has(c.id) ? (
                      <CheckCircleOutlined
                        className={styles.sandboxCaseCheckIcon}
                      />
                    ) : (
                      <LoadingOutlined
                        className={styles.sandboxCaseLoadingIcon}
                      />
                    )}
                    <div className={styles.sandboxCaseContent}>
                      <div className={styles.sandboxCaseTitle}>{c.title}</div>
                      {c.description && (
                        <div className={styles.sandboxCaseDesc}>
                          {c.description}
                        </div>
                      )}
                      {c.warning && (
                        <div className={styles.sandboxCaseWarning}>
                          {c.warning}
                        </div>
                      )}
                    </div>
                  </div>
                  {c.list && (
                    <div className={styles.sandboxCaseSubList}>
                      {c.list.map((sub) => (
                        <div key={sub.id} className={styles.sandboxCaseSubItem}>
                          {readySubIds.has(sub.id) ? (
                            <CheckCircleOutlined
                              className={styles.sandboxCaseSubCheckIcon}
                            />
                          ) : (
                            <LoadingOutlined
                              className={styles.sandboxCaseSubLoadingIcon}
                            />
                          )}
                          <span className={styles.sandboxCaseSubTitle}>
                            {sub.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {showComplete && (
              <div className={styles.sandboxCompleteCard}>
                <CheckCircleOutlined className={styles.sandboxCompleteIcon} />
                <div className={styles.sandboxCompleteTitle}>
                  测试与自迭代完毕
                </div>
                <div className={styles.sandboxCompleteDesc}>
                  已完成阶段 5 与 6，准备进入阶段 7 预览发布
                </div>
                <Button
                  className={styles.sandboxCompleteBtn}
                  onClick={() => {
                    setHasTested(true);
                    setDrawerOpen(false);
                  }}
                >
                  前往查看详情评估报告
                </Button>
              </div>
            )}
          </div>
        </div>
      </Drawer>
    </div>
  );
};

export default SkillWorkbench;
