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
        position: "relative",
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        overflow: "hidden",
      }}
    >
      <div
        className="welcome-message"
        style={{
          textAlign: "center",
          padding: "15vh 24px 24px",
          boxSizing: "border-box",
        }}
      >
        <h1 className="welcome-message__greeting">
          {userInfo?.nickname ? `你好，${userInfo.nickname}` : "你好"}
        </h1>
        <p className="welcome-message__subtitle">今天需要我帮你做点什么呢？</p>
      </div>
      <div
        className="input-container"
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          bottom: 24,
        }}
      >
        <InputBox {...props} />
      </div>
    </div>
  );
}
