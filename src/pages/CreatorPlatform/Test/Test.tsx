import { useState } from "react";
import { Button, Tag } from "antd";
import {
  CheckOutlined,
  ThunderboltOutlined,
  DoubleLeftOutlined,
  DoubleRightOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import ConfirmButton from "@/pages/CreatorPlatform/components/ConfirmButton/ConfirmButton";
import SkillHeader from "@/pages/CreatorPlatform/components/SkillHeader/SkillHeader";
import StepBar from "@/pages/CreatorPlatform/components/StepBar/StepBar";
import Loading from "@/pages/CreatorPlatform/Loading/Loading";
import skillWorkbenchSidebarTestIcon from "@/assets/skillWorkbench_sidebar_test_icon.png";
import skillWorkbenchDiffIcon from "@/assets/skillWorkbench_diff_icon.png";
import styles from "./Test.module.css";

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

const Test = () => {
  const navigate = useNavigate();
  const [currentFileIndex, setCurrentFileIndex] = useState<number>(0);
  const [hasOptimized, setHasOptimized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const currentFile = diffFiles[currentFileIndex];
  const showNav = diffFiles.length > 1;

  if (isLoading) {
    return (
      <Loading
        title={hasOptimized ? "测试中" : "正在提交预览与发布"}
        onComplete={() => {
          navigate("/skillReportPage");
        }}
      />
    );
  }

  const handlePrevFile = () => {
    setCurrentFileIndex((i) => (i === 0 ? diffFiles.length - 1 : i - 1));
  };

  const handleNextFile = () => {
    setCurrentFileIndex((i) => (i === diffFiles.length - 1 ? 0 : i + 1));
  };

  return (
    <div className={styles.pageContainer}>
      <SkillHeader />
      <div className={styles.pageLayout}>
        <StepBar activeStep={2} />
        <div className={styles.pageContent}>
          <div className={styles.container}>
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
              <div className={styles.mainHeaderText}>测试结果</div>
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
              <div className={styles.optimizeActions}>
                {hasOptimized ? (
                  <Tag className={styles.appliedTag}>
                    <CheckOutlined />
                    已应用最优逻辑
                  </Tag>
                ) : (
                  <Button
                    className={styles.optimizeBtn}
                    onClick={() => setHasOptimized(true)}
                  >
                    <ThunderboltOutlined />
                    <span>一键采纳优化代码</span>
                  </Button>
                )}
                {!hasOptimized && (
                  <span className={styles.manualEdit}>手动修改代码</span>
                )}
              </div>
            </div>

            <div className={styles.diffWrapper}>
              {showNav && (
                <Button className={styles.diffNavBtn} onClick={handlePrevFile}>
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
                      <span>原始逻辑 (得分: {currentFile.originalScore})</span>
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
                <Button className={styles.diffNavBtn} onClick={handleNextFile}>
                  <DoubleRightOutlined />
                </Button>
              )}
            </div>
            <div className={styles.confirmBtn}>
              <ConfirmButton
                className={styles.testBtn}
                text={hasOptimized ? "重新测试" : "不采纳优化代码，直接发布"}
                onClick={() => {
                  setIsLoading(true);
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Test;
