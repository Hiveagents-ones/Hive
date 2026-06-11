import { useEffect, useState } from "react";
import { FileOutlined, SettingOutlined } from "@ant-design/icons";
import { Tree, message as antdMessage } from "antd";
import type { TreeDataNode } from "antd";
import { useNavigate, useSearchParams } from "react-router-dom";
import ConfirmButton from "@/pages/CreatorPlatform/components/ConfirmButton/ConfirmButton";
import SkillHeader from "@/pages/CreatorPlatform/components/SkillHeader/SkillHeader";
import StepBar from "@/pages/CreatorPlatform/components/StepBar/StepBar";
import Loading from "@/pages/CreatorPlatform/Loading/Loading";
import styles from "./BasicConfigurationAndCode.module.css";
import { getSession, enqueuePreview, type SkillCreatorSession } from "@/api/skillCreator";

const { DirectoryTree } = Tree;

const BasicConfigurationAndCode = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session") || "";
  const [session, setSession] = useState<SkillCreatorSession | null>(null);
  const [skillName, setSkillName] = useState("");
  const [coreDescription, setCoreDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [previewChannel, setPreviewChannel] = useState("");
  const [previewToken, setPreviewToken] = useState("");

  useEffect(() => {
    if (!sessionId) {
      antdMessage.error("缺少 session 参数");
      navigate("/creatorPlatform");
      return;
    }
    (async () => {
      try {
        const s = await getSession(sessionId);
        setSession(s);
        setSkillName((s.draftMetadata.name as string) || "");
        setCoreDescription((s.draftMetadata.description_short as string) || s.draftSkillMdBody.slice(0, 200));
      } catch (err) {
        antdMessage.error(`无法加载会话: ${(err as Error).message}`);
      }
    })();
  }, [sessionId, navigate]);

  const treeData: TreeDataNode[] = session
    ? session.materials.map((m) => ({
        title: m.filename, key: m.ossKey, icon: <FileOutlined />,
      }))
    : [];

  const handleStartTest = async () => {
    if (!session) return;
    try {
      const r = await enqueuePreview(session.id, "create");
      setPreviewChannel(r.centrifugoChannel);
      setPreviewToken(r.centrifugoToken);
      setIsLoading(true);
    } catch (err) {
      antdMessage.error(`触发测试失败: ${(err as Error).message}`);
    }
  };

  if (isLoading) {
    return (
      <Loading
        title="测试中"
        channel={previewChannel}
        token={previewToken}
        onComplete={() => navigate(`/skillReportPage?session=${session?.id}`)}
      />
    );
  }

  return (
    <div className={styles.pageContainer}>
      <SkillHeader />
      <div className={styles.pageLayout}>
        <StepBar activeStep={1} />
        <div className={styles.pageContent}>
          <div className={styles.basicConfig}>
            <div className={styles.mainHeader}>
              <div className={`${styles.mainHeaderIcon} ${styles.basicConfigIcon}`}>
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
                  type="text" readOnly
                  value={(session?.draftMetadata.for_templates as string[] | undefined)?.join(", ") || "通用 Agent"}
                />
              </div>
              <div className={styles.formGroup}>
                <div className={styles.formLabel}>核心描述</div>
                <textarea
                  className={`${styles.formTextarea} ${styles.formInputReadonly}`}
                  readOnly rows={4} value={coreDescription}
                />
              </div>
              <div className={styles.formGroup}>
                <div className={styles.formLabel}>文件列表</div>
                <div className={styles.fileTree}>
                  {treeData.length > 0
                    ? <DirectoryTree treeData={treeData} selectable={false} defaultExpandAll showLine />
                    : <div style={{ color: "#888", padding: "16px" }}>未上传任何材料</div>
                  }
                </div>
              </div>
              <div className={styles.confirmBtn}>
                <ConfirmButton className={styles.testBtn} text="进行测试" onClick={handleStartTest} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BasicConfigurationAndCode;
