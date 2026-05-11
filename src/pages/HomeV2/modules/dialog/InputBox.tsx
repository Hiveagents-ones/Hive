import { useRef, useEffect, useState } from "react";
import { Send, Loader2, Plus } from "lucide-react";
import { MagicCard } from "@/components/MagicCard/MagicCard";
import { RainbowButton } from "@/components/RainbowButton/RainbowButton";
import FileUpload from "@/components/FileUpload/FileUpload";
import type { UploadFile, UploadProps } from "antd";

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
}: InputBoxProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFileManagerOpen, setIsFileManagerOpen] = useState(false);

  useEffect(() => {
    if (textareaRef.current) textareaRef.current.style.height = "";
  }, [inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSendMessage?.();
    }
  };

  return (
    <>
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
            onChange={(e) => onInputChange?.(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <div className="input-card__actions">
            <button
              className="input-card__add-btn"
              type="button"
              title="文件管理器"
              onClick={() => setIsFileManagerOpen(true)}
            >
              <Plus size={20} />
            </button>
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
      {isFileManagerOpen && (
        <FileUpload onClose={() => setIsFileManagerOpen(false)} />
      )}
    </>
  );
}
