import type { UploadFile, UploadProps } from "antd";
import { useUserProfile } from "@/hooks/useUserProfile";
import InputBox from "./InputBox";

interface DialogEmptyStateProps {
  inputValue?: string;
  onInputChange?: (value: string) => void;
  onSendMessage?: () => void;
  isSending?: boolean;
  isUploading?: boolean;
  fileList?: UploadFile[];
  onFileChange?: UploadProps["onChange"];
}

export function DialogEmptyState(props: DialogEmptyStateProps) {
  const userInfo = useUserProfile();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        gap: 32,
        padding: "15vh 24px 24px",
        boxSizing: "border-box",
      }}
    >
      <div
        className="welcome-message"
        style={{ textAlign: "center", position: "static", transform: "none" }}
      >
        <h1 className="welcome-message__greeting">
          {userInfo?.nickname ? `你好，${userInfo.nickname}` : "你好"}
        </h1>
        <p className="welcome-message__subtitle">今天需要我帮你做点什么呢？</p>
      </div>
      <div style={{ width: "100%", maxWidth: 720 }}>
        <InputBox {...props} />
      </div>
    </div>
  );
}
