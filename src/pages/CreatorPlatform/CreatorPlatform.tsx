import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { Avatar, Button } from "antd";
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
// roundTable_light_bodySidebar_icon
import roundTableBodySidebarLightIcon from "@/assets/roundTable_light_bodySidebar_icon.png";
import creatorPlatformUploadIcon from "@/assets/creatorPlatform_upload_icon.png";
import Loading from "./Loading/Loading";
import styles from "./CreatorPlatform.module.css";

const robotQuestions = [
  "你想让 Agent 学会什么？",
  "用在什么场景？",
  "哪种 Agent 应该有这个能力？",
];

type ChatMessage = {
  id: string;
  role: "user" | "bot";
  text: string;
};

type UploadedFile = {
  id: string;
  name: string;
};

const CreatorPlatform = () => {
  const isDarkMode = useDarkModeValue();
  const navigate = useNavigate();
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSend = () => {
    const text = inputValue.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${prev.length}`, role: "user", text },
    ]);
    setInputValue("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const appendFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const next: UploadedFile[] = Array.from(fileList).map((f, i) => ({
      id: `${Date.now()}-${i}-${f.name}`,
      name: f.name,
    }));
    setUploadedFiles((prev) => [...prev, ...next]);
  };

  const handleClickUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    appendFiles(e.target.files);
    e.target.value = "";
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    appendFiles(e.dataTransfer.files);
  };

  const handleGenerate = () => {
    setIsLoading(true);
  };

  const onToSkillsList = () => {
    navigate("/skillManagementPage");
  };

  if (isLoading) {
    return (
      <Loading onComplete={() => navigate("/basicConfigurationAndCode")} />
    );
  }

  return (
    <div className={styles.creatorPlatformcontainer}>
      <div className={styles.header}>
        <div className={styles.logoBody}>
          <img className={styles.logo} src={isDarkMode ? logoNight : logoDay} />
          <span className={styles.logoText}>创作者平台</span>
        </div>
        <Button className={styles.mySkillsBtn} onClick={onToSkillsList}>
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
        {/* chat  */}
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
                  {robotQuestions.map((text) => (
                    <li key={text} className={styles.botListItem}>
                      <img
                        className={styles.botListIcon}
                        src={
                          isDarkMode
                            ? roundTableBodySidebarIcon
                            : roundTableBodySidebarLightIcon
                        }
                      />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
                <div className={styles.botBubbleDivider} />
              </div>
            </div>
            {messages.map((msg) =>
              msg.role === "user" ? (
                <div key={msg.id} className={styles.messageRowUser}>
                  <div className={styles.userBubble}>{msg.text}</div>
                  <Avatar
                    className={styles.chatAvatar}
                    shape="square"
                    size={32}
                    icon={<UserOutlined />}
                  />
                </div>
              ) : (
                <div key={msg.id} className={styles.messageRowBot}>
                  <Avatar
                    className={styles.chatAvatar}
                    shape="square"
                    size={32}
                    src={creatorPlatformRobotAvatar}
                  />
                  <div className={styles.botBubble}>{msg.text}</div>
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
              disabled={!inputValue.trim()}
            >
              send
              <Send size={16} />
            </RainbowButton>
          </div>
        </div>
        {/* upload file */}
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
            {uploadedFiles.length > 0 ? (
              <div className={styles.uploadedList}>
                <div className={styles.uploadedTitle}>
                  已上传 ({uploadedFiles.length})
                </div>
                <div className={styles.uploadedItems}>
                  {uploadedFiles.map((file) => (
                    <div key={file.id} className={styles.uploadedItem}>
                      <FileOutlined className={styles.uploadedItemIcon} />
                      <span className={styles.uploadedItemName}>
                        {file.name}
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
          <Button className={styles.generateBtn} onClick={handleGenerate}>
            生成草稿
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CreatorPlatform;
