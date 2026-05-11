import { useRef, useEffect, useState } from "react";
import { Plus, Send, Loader2 } from "lucide-react";
import type { UploadFile, UploadProps } from "antd";
import { MagicCard, RainbowButton } from "@/components";
import FileUpload from "@/components/FileUpload/FileUpload";
import { useUserProfile } from "@/hooks/useUserProfile";

interface DialogEmptyStateProps {
  inputValue?: string;
  onInputChange?: (value: string) => void;
  onSendMessage?: () => void;
  isSending?: boolean;
  isUploading?: boolean;
  fileList?: UploadFile[];
  onFileChange?: UploadProps["onChange"];
}

export function DialogEmptyState({
  inputValue,
  onInputChange,
  onSendMessage,
  isSending,
  isUploading,
  fileList,
}: DialogEmptyStateProps) {
  const userInfo = useUserProfile();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showFileUpload, setShowFileUpload] = useState(false);

  const adjust = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };
  useEffect(adjust, [inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSendMessage?.();
    }
  };

  const hasFiles = (fileList?.length ?? 0) > 0;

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
          <MagicCard
            className={`input-card input-card--expanded ${
              hasFiles ? "input-card--has-files" : ""
            }`}
            gradientSize={300}
            gradientColor="#37D4CF"
            gradientOpacity={0.15}
            gradientFrom="#14C9C9"
            gradientTo="#5EDFD6"
          >
            <div className="input-card__content">
              {hasFiles && (
                <>
                  <div className="file-list-container">
                    {fileList!.map((f) => (
                      <div
                        key={f.uid}
                        className={`file-card ${
                          f.status === "error" ? "error-card" : ""
                        }`}
                      >
                        <div className="file-item">
                          <div className="file-info">
                            <div className="file-name">{f.name}</div>
                            <div className="file-size">
                              {f.size
                                ? `${(f.size / 1024 / 1024).toFixed(2)} MB`
                                : ""}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="transverse-line" />
                </>
              )}

              <textarea
                ref={textareaRef}
                className="input-card__input"
                placeholder="请输入内容..."
                rows={1}
                value={inputValue ?? ""}
                onChange={(e) => onInputChange?.(e.target.value)}
                onKeyDown={handleKeyDown}
              />

              <div className="input-card__actions">
                <button
                  className="input-card__add-btn"
                  type="button"
                  onClick={() => setShowFileUpload(true)}
                  title="文件管理器"
                >
                  <Plus size={20} />
                </button>

                <div className="input-card__dots">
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
        </div>
      </div>
      {showFileUpload && (
        <FileUpload onClose={() => setShowFileUpload(false)} />
      )}
    </div>
  );
}
