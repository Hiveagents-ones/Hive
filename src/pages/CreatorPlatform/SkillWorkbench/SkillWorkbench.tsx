import { useState } from "react";
import { Button, Tag } from "antd";
import {
  ArrowLeftOutlined,
  UploadOutlined,
  SettingOutlined,
  TagOutlined,
  CheckOutlined,
  ThunderboltOutlined,
  DoubleLeftOutlined,
  DoubleRightOutlined,
} from "@ant-design/icons";
import skillWorkbenchHeaderIcon from "@/assets/skillWorkbench_header_icon.png";
import skillWorkbenchSidebarTestIcon from "@/assets/skillWorkbench_sidebar_test_icon.png";
import skillWorkbenchCodeIcon from "@/assets/skillWorkbench_code_icon.png";
import skillWorkbenchSandboxBtnIcon from "@/assets/skillWorkbench_sandbox_btn_icon.png";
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

const SkillWorkbench = () => {
  const [activeItem, setActiveItem] = useState<number>(0);
  const [skillName, setSkillName] = useState<string>("需求解析助手");
  const [price, setPrice] = useState<number>(150);
  const [currentFileIndex, setCurrentFileIndex] = useState<number>(0);

  const currentFile = diffFiles[currentFileIndex];
  const showNav = diffFiles.length > 1;

  const handlePrevFile = () => {
    setCurrentFileIndex((i) => (i === 0 ? diffFiles.length - 1 : i - 1));
  };

  const handleNextFile = () => {
    setCurrentFileIndex((i) =>
      i === diffFiles.length - 1 ? 0 : i + 1,
    );
  };

  return (
    <div className={styles.skillWorkbenchContainer}>
      <div className={styles.skillWorkbenchHeader}>
        <div className={styles.headerLeft}>
          <Button className={styles.backBtn} type="text">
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
          <Button className={styles.submitBtn}>
            <UploadOutlined className={styles.submitBtnIcon} />
            <span className={styles.submitBtnText}>需先完成测试方可提交</span>
          </Button>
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
                onClick={() => setActiveItem(item.id)}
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
        <div className={styles.mainContent}>
          <div className={styles.mainBody}>
            {/* 基础配置与代码草稿 */}
            <div className={styles.basicConfig}>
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
            <div className={styles.marketPricing}>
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
              <Button className={styles.sandboxBtn}>
                <img
                  className={styles.sandboxBtnIcon}
                  src={skillWorkbenchSandboxBtnIcon}
                  alt=""
                />
                <span>启动 沙箱测试</span>
              </Button>
            </div>
            {/* 测试与发布 */}
            <div className={styles.testAndRelease}>
              <div className={styles.mainHeader}>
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
                <Tag className={styles.testAndReleaseTag}>
                  <CheckOutlined />
                  评估完成
                </Tag>
              </div>
              <div className={styles.scoreCard}>
                <div className={styles.scoreLeft}>
                  <div className={styles.scoreCircle}>
                    <div className={styles.scoreCircleInner}>
                      <span className={styles.scoreValue}>85</span>
                    </div>
                  </div>
                  <div className={styles.scoreText}>
                    <div className={styles.scoreTitle}>LLM 代码评估得分</div>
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkillWorkbench;
