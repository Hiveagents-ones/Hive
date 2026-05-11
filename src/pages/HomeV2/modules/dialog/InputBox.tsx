import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Plus } from "lucide-react";
import { Upload, message as antMessage } from "antd";
import { MagicCard } from "@/components/MagicCard";
import { RainbowButton } from "@/components/RainbowButton/RainbowButton";
import type { UploadFile, UploadProps } from "antd";
import { MAX_FILE_SIZE } from "@/api/file";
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
    <MagicCard className="input-card input-card--expanded">
      <div className="input-card__content">
        <textarea
          ref={textareaRef}
          className="input-card__input"
          value={inputValue || ""}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="请输入内容..."
          rows={1}
          style={{
            height: `${inputHeight}px`,
          }}
        />
        <div className="input-card__actions">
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
              className="input-card__add-btn"
              type="button"
              title="上传文件"
            >
              <Plus size={20} />
            </button>
          </Upload>
          <div className="input-card__dots" aria-hidden="true">
            <span className="dot" />
            <span className="dot" />
            <span className="dot" />
          </div>
          <RainbowButton
            className="input-card__submit-btn"
            onClick={onSendMessage}
            disabled={isSending || isUploading || !inputValue?.trim()}
          >
            {isSending || isUploading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                send
                <Send size={16} />
              </>
            )}
          </RainbowButton>
        </div>
      </div>
    </MagicCard>
  );
}
