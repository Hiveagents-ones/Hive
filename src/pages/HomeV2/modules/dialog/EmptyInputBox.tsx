import { useRef, useEffect } from "react";
import { Send, Loader2, Plus } from "lucide-react";
import { Upload, message as antMessage } from "antd";
import { MagicCard } from "@/components/MagicCard/MagicCard";
import { RainbowButton } from "@/components/RainbowButton/RainbowButton";
import type { UploadFile, UploadProps } from "antd";
import { MAX_FILE_SIZE } from "@/api/file";

interface EmptyInputBoxProps {
  inputValue?: string;
  onInputChange?: (value: string) => void;
  onSendMessage?: () => void;
  isSending?: boolean;
  isUploading?: boolean;
  fileList?: UploadFile[];
  onFileChange?: UploadProps["onChange"];
}

export default function EmptyInputBox({
  inputValue,
  onInputChange,
  onSendMessage,
  isSending,
  isUploading,
  fileList,
  onFileChange,
}: EmptyInputBoxProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  };

  useEffect(() => {
    adjustHeight();
  }, [inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSendMessage?.();
    }
  };

  return (
    <MagicCard
      className="input-card input-card--expanded"
      gradientSize={300}
      gradientColor="#37D4CF"
      gradientOpacity={0.15}
      gradientFrom="#14C9C9"
      gradientTo="#5EDFD6"
    >
      <div className="input-card__content">
        <textarea
          ref={textareaRef}
          className="input-card__input"
          placeholder="请输入内容..."
          rows={1}
          value={inputValue || ""}
          onChange={(e) => {
            onInputChange?.(e.target.value);
            adjustHeight();
          }}
          onKeyDown={handleKeyDown}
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
