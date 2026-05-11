import type { UploadFile, UploadProps } from "antd";
import { useUserProfile } from "@/hooks/useUserProfile";
import EmptyInputBox from "./EmptyInputBox";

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
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        paddingTop: "15vh",
      }}
    >
      <div
        className="welcome-message"
        style={{ position: "static", marginTop: 0, transform: "none" }}
      >
        <h1 className="welcome-message__greeting">
          {userInfo?.nickname ? `你好，${userInfo.nickname}` : "你好"}
        </h1>
        <p className="welcome-message__subtitle">今天需要我帮你做点什么吗？</p>
      </div>
      <div className="input-container">
        <div className="input-flex-container">
          <EmptyInputBox {...props} />
        </div>
      </div>
    </div>
  );
}
