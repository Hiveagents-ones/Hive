import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { Avatar, Button, message as antdMessage } from "antd";
import { FileOutlined, UserOutlined } from "@ant-design/icons";
import { Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { RainbowButton } from "@/components/RainbowButton/RainbowButton";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import logoNight from "@/assets/logo-night.png";
import logoDay from "@/assets/logo-day.png";
import creatorPlatformMySkillsBtnIcon from "@/assets/creatorPlatform_my_skills_btn_icon.png";
import creatorPlatformMySkillsLightBtnIcon from "@/assets/creatorPlatform_my_skills_light_btn_icon.png";
import creatorPlatformRobotAvatar from "@/assets/creatorPlatform_robot_icon.png";
import roundTableBodySidebarIcon from "@/assets/roundTable_bodySidebar_icon.png";
import roundTableBodySidebarLightIcon from "@/assets/roundTable_light_bodySidebar_icon.png";
import creatorPlatformUploadIcon from "@/assets/creatorPlatform_upload_icon.png";
import Loading from "./Loading/Loading";
import styles from "./CreatorPlatform.module.css";
import {
  createSession,
  listInProgress,
  submitTurn,
  presignedUploadMaterial,
  confirmUploadMaterial,
  type SkillCreatorSession,
} from "@/api/skillCreator";

const robotQuestions = [
  "你想让 Agent 学会什么？",
  "用在什么场景？",
  "哪种 Agent 应该有这个能力？",
];

const SESSION_STORAGE_KEY = "skillCreator.sessionId";
const MIME_MAP: Record<string, string> = {
  py: "text/x-python",
  js: "text/javascript",
  md: "text/markdown",
  txt: "text/plain",
};

type ChatMessage = { id: string; role: "user" | "bot"; text: string };

const CreatorPlatform = () => {
  const isDarkMode = useDarkModeValue();
  const navigate = useNavigate();
  const [session, setSession] = useState<SkillCreatorSession | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Bootstrap: reuse latest in_progress session or create a new one
  useEffect(() => {
    (async () => {
      try {
        let s = await listInProgress();
        if (!s) s = await createSession();
        sessionStorage.setItem(SESSION_STORAGE_KEY, s.id);
        setSession(s);
        // Replay history into local message list
        setMessages(
          s.history
            .filter((h) => h.role === "user" || h.role === "assistant")
            .map((h, i) => ({
              id: `${s!.id}-${i}`,
              role: h.role === "user" ? "user" : "bot",
              text: h.content,
            })),
        );
      } catch (err) {
        antdMessage.error(`无法初始化会话: ${(err as Error).message}`);
      }
    })();
  }, []);

  const handleSend = async () => {
    const text = inputValue.trim();
    if (!text || !session || isSending) return;
    setMessages((p) => [...p, { id: `${Date.now()}-u`, role: "user", text }]);
    setInputValue("");
    setIsSending(true);
    try {
      const r = await submitTurn(session.id, text);
      setMessages((p) => [
        ...p,
        { id: `${Date.now()}-b`, role: "bot", text: r.assistantMessage },
      ]);
      // 状态可能已转 draft_ready，自动跳到基础配置页
      if (r.status === "draft_ready") {
        navigate(`/basicConfigurationAndCode?session=${session.id}`);
      }
    } catch (err) {
      antdMessage.error(`发送失败: ${(err as Error).message}`);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const uploadOne = async (file: File) => {
    if (!session) throw new Error("会话未就绪");
    const ext = file.name.split(".").pop()?.toLowerCase() || "txt";
    const mime = MIME_MAP[ext] || "text/plain";
    const { uploadUrl, ossKey } = await presignedUploadMaterial(session.id, {
      filename: file.name,
      sizeBytes: file.size,
      mimeType: mime,
    });
    const putResp = await fetch(uploadUrl, { method: "PUT", body: file });
    if (!putResp.ok) throw new Error(`OSS PUT failed: ${putResp.status}`);
    const materials = await confirmUploadMaterial(session.id, {
      filename: file.name,
      ossKey,
      sizeBytes: file.size,
      mimeType: mime,
    });
    setSession((s) => (s ? { ...s, materials } : s));
  };

  const appendFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    for (const file of Array.from(fileList)) {
      try {
        await uploadOne(file);
      } catch (err) {
        antdMessage.error(`上传 ${file.name} 失败: ${(err as Error).message}`);
      }
    }
  };

  const handleClickUpload = () => fileInputRef.current?.click();

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    appendFiles(e.target.files);
    e.target.value = "";
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => e.preventDefault();

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    appendFiles(e.dataTransfer.files);
  };

  const handleGenerate = () => {
    if (!session) return;
    setIsLoading(true);
  };

  if (isLoading) {
    return (
      <Loading
        onComplete={() =>
          session &&
          navigate(`/basicConfigurationAndCode?session=${session.id}`)
        }
      />
    );
  }

  return (
    <div className={styles.creatorPlatformcontainer}>
      <div className={styles.header}>
        <div className={styles.logoBody}>
          <img className={styles.logo} src={isDarkMode ? logoNight : logoDay} />
          <span className={styles.logoText}>创作者平台</span>
        </div>
        <Button
          className={styles.mySkillsBtn}
          onClick={() => navigate("/skillManagementPage")}
        >
          <img
            className={styles.mySkillsBtnIcon}
            src={
              isDarkMode
                ? creatorPlatformMySkillsBtnIcon
                : creatorPlatformMySkillsLightBtnIcon
            }
          />
          <span className={styles.mySkillsBtnText}>我的 Skills (数据总览)</span>
        </Button>
      </div>
      <div className={styles.content}>
        {/* chat — data source swapped to API */}
        <div className={styles.chat}>
          <div className={styles.chatMessages}>
            <div className={styles.messageRowBot}>
              <Avatar
                className={styles.chatAvatar}
                shape="square"
                size={32}
                src={creatorPlatformRobotAvatar}
              />
              <div className={styles.botBubble}>
                <p className={styles.botBubbleLine}>
                  你好，创作者！进入
                  <span className={styles.highlight}>创作者平台</span>。
                </p>
                <p className={styles.botBubbleLine}>
                  我是您的 ONES Skill 助手，为了帮您快速生成精准的 Skill
                  草稿，我们需要明确以下几个关键问题：
                </p>
                <ul className={styles.botList}>
                  {robotQuestions.map((t) => (
                    <li key={t} className={styles.botListItem}>
                      <img
                        className={styles.botListIcon}
                        src={
                          isDarkMode
                            ? roundTableBodySidebarIcon
                            : roundTableBodySidebarLightIcon
                        }
                      />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <div className={styles.botBubbleDivider} />
              </div>
            </div>
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className={styles.messageRowUser}>
                  <div className={styles.userBubble}>{m.text}</div>
                  <Avatar
                    className={styles.chatAvatar}
                    shape="square"
                    size={32}
                    icon={<UserOutlined />}
                  />
                </div>
              ) : (
                <div key={m.id} className={styles.messageRowBot}>
                  <Avatar
                    className={styles.chatAvatar}
                    shape="square"
                    size={32}
                    src={creatorPlatformRobotAvatar}
                  />
                  <div className={styles.botBubble}>{m.text}</div>
                </div>
              ),
            )}
          </div>
          <div className={styles.chatInputBar}>
            <input
              className={styles.chatInput}
              placeholder="描述您的 Skill 需求..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <RainbowButton
              className={styles.chatSendBtn}
              onClick={handleSend}
              disabled={!inputValue.trim() || isSending}
            >
              send <Send size={16} />
            </RainbowButton>
          </div>
        </div>
        {/* upload file — using session.materials */}
        <div className={styles.uploadFile}>
          <div
            className={styles.uploadArea}
            onClick={handleClickUpload}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <div className={styles.uploadHint}>
              <img
                className={styles.uploadHintIcon}
                src={creatorPlatformUploadIcon}
              />
              <div className={styles.uploadHintTitle}>拖拽补充材料至此处</div>
              <div className={styles.uploadHintDesc}>
                支持 .py, .js, .md (可选)
              </div>
            </div>
            {session && session.materials.length > 0 ? (
              <div className={styles.uploadedList}>
                <div className={styles.uploadedTitle}>
                  已上传 ({session.materials.length})
                </div>
                <div className={styles.uploadedItems}>
                  {session.materials.map((f) => (
                    <div key={f.ossKey} className={styles.uploadedItem}>
                      <FileOutlined className={styles.uploadedItemIcon} />
                      <span className={styles.uploadedItemName}>
                        {f.filename}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className={styles.uploadSpacer} />
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".py,.js,.md"
              className={styles.uploadInput}
              onChange={handleFileChange}
            />
          </div>
          <Button
            className={styles.generateBtn}
            onClick={handleGenerate}
            disabled={!session}
          >
            生成草稿
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CreatorPlatform;
