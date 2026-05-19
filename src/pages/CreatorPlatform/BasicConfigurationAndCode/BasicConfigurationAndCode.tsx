import { useState } from "react";
import { FileOutlined, SettingOutlined } from "@ant-design/icons";
import { Tree } from "antd";
import type { TreeDataNode } from "antd";
import { useNavigate } from "react-router-dom";
import ConfirmButton from "@/pages/CreatorPlatform/components/ConfirmButton/ConfirmButton";
import SkillHeader from "@/pages/CreatorPlatform/components/SkillHeader/SkillHeader";
import StepBar from "@/pages/CreatorPlatform/components/StepBar/StepBar";
import Loading from "@/pages/CreatorPlatform/Loading/Loading";
import styles from "./BasicConfigurationAndCode.module.css";

const { DirectoryTree } = Tree;

const treeData: TreeDataNode[] = [
  {
    title: "src",
    key: "src",
    children: [
      { title: "index.js", key: "src/index.js", icon: <FileOutlined /> },
      { title: "utils.js", key: "src/utils.js", icon: <FileOutlined /> },
      {
        title: "helpers",
        key: "src/helpers",
        children: [
          { title: "format.js", key: "src/helpers/format.js", icon: <FileOutlined /> },
          { title: "validate.js", key: "src/helpers/validate.js", icon: <FileOutlined /> },
        ],
      },
    ],
  },
  {
    title: "manifest.yaml",
    key: "manifest.yaml",
    icon: <FileOutlined />,
  },
  {
    title: "README.md",
    key: "README.md",
    icon: <FileOutlined />,
  },
  {
    title: "package.json",
    key: "package.json",
    icon: <FileOutlined />,
  },
];

const BasicConfigurationAndCode = () => {
  const navigate = useNavigate();
  const [skillName, setSkillName] = useState("需求解析助手");
  const [isLoading, setIsLoading] = useState(false);

  if (isLoading) {
    return <Loading title="测试中" onComplete={() => navigate("/skillTest")} />;
  }

  return (
    <div className={styles.pageContainer}>
      <SkillHeader />
      <div className={styles.pageLayout}>
        <StepBar activeStep={1} />
        <div className={styles.pageContent}>
          <div className={styles.basicConfig}>
            <div className={styles.mainHeader}>
              <div
                className={`${styles.mainHeaderIcon} ${styles.basicConfigIcon}`}
              >
                <SettingOutlined />
              </div>
              <div className={styles.mainHeaderText}>基础配置与代码草稿</div>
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
                <div className={styles.formLabel}>文件列表</div>
                <div className={styles.fileTree}>
                  <DirectoryTree
                    treeData={treeData}
                    selectable={false}
                    defaultExpandAll
                    showLine
                  />
                </div>
              </div>
              <div className={styles.confirmBtn}>
                <ConfirmButton
                  className={styles.testBtn}
                  text="进行测试"
                  onClick={() => setIsLoading(true)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BasicConfigurationAndCode;
