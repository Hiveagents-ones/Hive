import { useState, useRef, useEffect } from "react";
import { Send, Loader2 } from "lucide-react";
import { Upload, message as antMessage } from "antd";
import { RainbowButton } from "@/components/RainbowButton/RainbowButton";
import type { UploadFile, UploadProps } from "antd";
import { MAX_FILE_SIZE } from "@/api/file";
import { PaperClipOutlined } from "@ant-design/icons";
import "./input-box.css";
interface InputBoxProps {
  inputValue?: string;
  onInputChange?: (value: string) => void;
  onSendMessage?: () => void;
  isSending?: boolean;
  isUploading?: boolean;
  fileList?: UploadFile[];
  onFileChange?: UploadProps["onChange"];
}

export default function InputBox({
  inputValue,
  onInputChange,
  onSendMessage,
  isSending,
  isUploading,
  fileList,
  onFileChange,
}: InputBoxProps) {
  const [inputHeight, setInputHeight] = useState(20);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onInputChange?.(e.target.value);
    adjustTextareaHeight();
  };

  const adjustTextareaHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      const newHeight = Math.min(textareaRef.current.scrollHeight, 120);
      textareaRef.current.style.height = `${newHeight}px`;
      setInputHeight(newHeight);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSendMessage?.();
    }
  };

  useEffect(() => {
    adjustTextareaHeight();
  }, [inputValue]);

  return (
    <div className="requirements-layout__input">
      <div style={{ display: "flex", gap: "8px" }}>
        <Upload
          accept="image/*,.pdf,.doc,.docx,.txt,.md"
          beforeUpload={(file) => {
            if (file.size > MAX_FILE_SIZE) {
              antMessage.error(
                `文件过大（${(file.size / 1024 / 1024).toFixed(0)}MB），最大支持 2GB`,
              );
              return Upload.LIST_IGNORE;
            }
            return false;
          }}
          fileList={fileList}
          onChange={onFileChange}
          showUploadList={false}
          multiple
        >
          <button
            // className="requirements-layout__action-btn"
            type="button"
          >
            <PaperClipOutlined
              style={{
                color: "var(--color-brand-primary-hover)",
                fontSize: "18px",
              }}
            />
          </button>
        </Upload>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "12px ",
          borderRadius: "12px",
          background: "rgba(255, 255, 255, 0.05)",
          border: "1px solid var(--color-border-default)",
          width: "100%",
        }}
      >
        <textarea
          ref={textareaRef}
          className="requirements-layout__input-textarea"
          value={inputValue || ""}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="输入您的调整意见..."
          rows={1}
          style={{
            height: `${inputHeight}px`,
            minHeight: "20px",
            maxHeight: "120px",
            resize: "none",
            overflow: "hidden",
          }}
        />

        <RainbowButton
          className="requirements-layout__submit-btn"
          onClick={onSendMessage}
          disabled={isSending || isUploading || !inputValue?.trim()}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "8px 16px",
            borderRadius: "8px",
            minWidth: "80px",
          }}
        >
          {isSending || isUploading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Send size={16} />
          )}
        </RainbowButton>
      </div>
    </div>
  );
}
