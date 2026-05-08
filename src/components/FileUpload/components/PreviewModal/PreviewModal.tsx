// src/components/PreviewModal/PreviewModal.tsx
import { Modal, Spin, Empty } from "antd";
import ReactMarkdown from "react-markdown";
import { useState, useEffect } from "react";
import type { FileItemProps } from "@/type/fileUpload";
import type { DesignState } from "@/api/design";
import DesignStreamViewer from "@/components/DesignStreamViewer/DesignStreamViewer";
import styles from "./PreviewModal.module.css";

type PreviewType = "image" | "pdf" | "code" | "text" | "markdown" | "design" | "none";

interface PreviewModalProps {
  visible: boolean;
  onClose: () => void;
  file: FileItemProps | null;
}

// 根据文件名判断预览类型
const getPreviewType = (fileName: string): PreviewType => {
  const ext = fileName.split(".").pop()?.toLowerCase();

  // 设计原型
  if (["epgz", "pen"].includes(ext || "")) return "design";
  // 图片
  if (
    ["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico"].includes(
      ext || "",
    )
  ) {
    return "image";
  }
  // PDF
  if (ext === "pdf") return "pdf";
  // Markdown
  if (ext === "md") return "markdown";
  // 代码文件
  if (
    [
      "js",
      "ts",
      "tsx",
      "jsx",
      "py",
      "css",
      "scss",
      "less",
      "json",
      "html",
      "xml",
      "yaml",
      "yml",
      "sh",
      "bash",
      "sql",
      "java",
      "cpp",
      "c",
      "go",
      "rs",
    ].includes(ext || "")
  ) {
    return "code";
  }
  // 文本文件
  if (["txt", "log", "csv", "ini", "cfg", "conf"].includes(ext || "")) {
    return "text";
  }
  return "none";
};

// 从包装格式中提取内容
const extractContent = (content: string): string => {
  // 尝试匹配 Python dict 格式
  const pythonResultMatch = content.match(
    /['"]result['"]\s*:\s*['"]([\s\S]*)['"]\s*\}/,
  );
  if (pythonResultMatch) {
    return pythonResultMatch[1]
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }

  // 尝试 JSON 格式
  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed.result === "string") {
      return parsed.result;
    }
    if (parsed && typeof parsed.content === "string") {
      return parsed.content;
    }
  } catch {
    // 不是 JSON，返回原内容
  }

  return content;
};

// 通过 fetch 获取文件内容（使用文件的 URL）
const fetchFileContent = async (url: string): Promise<string> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return await response.text();
};

const PreviewModal: React.FC<PreviewModalProps> = ({
  visible,
  onClose,
  file,
}) => {
  const [previewType, setPreviewType] = useState<PreviewType>("none");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewContent, setPreviewContent] = useState<string | null>(null);
  const [designState, setDesignState] = useState<DesignState | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !file) {
      setPreviewUrl(null);
      setPreviewContent(null);
      setDesignState(null);
      setPreviewType("none");
      return;
    }

    const loadPreview = async () => {
      setLoading(true);
      const type = getPreviewType(file.name);
      setPreviewType(type);

      try {
        // 设计原型：通过 session ID 获取设计状态
        if (type === "design") {
          try {
            const { getDesignState } = await import("@/api/design");
            const sessionId = String(file.id);
            const result = await getDesignState(sessionId);
            setDesignState(result.state);
          } catch (err) {
            console.error("获取设计状态失败:", err);
            setDesignState(null);
          }
          setPreviewUrl(null);
          setPreviewContent(null);
        }
        // 图片和 PDF：直接使用 URL
        else if (type === "image" || type === "pdf") {
          setPreviewUrl(file.url || null);
          setPreviewContent(null);
        }
        // 代码、文本、Markdown：通过 fetch 获取文件内容
        else if (type === "code" || type === "text" || type === "markdown") {
          if (file.url) {
            try {
              const content = await fetchFileContent(file.url);
              setPreviewContent(extractContent(content));
              setPreviewUrl(null);
            } catch (err) {
              console.error("获取文件内容失败:", err);
              // 回退到 URL 预览（如 PDF 查看器）
              setPreviewUrl(file.url);
              setPreviewContent(null);
            }
          } else {
            setPreviewContent(null);
            setPreviewUrl(null);
          }
        }
        // 不支持预览的类型
        else {
          setPreviewUrl(null);
          setPreviewContent(null);
        }
      } catch (error) {
        console.error("预览加载失败:", error);
        setPreviewUrl(null);
        setPreviewContent(null);
      } finally {
        setLoading(false);
      }
    };

    loadPreview();
  }, [visible, file]);

  const renderPreviewContent = () => {
    if (loading) {
      return (
        <div className={styles.previewLoading}>
          <Spin tip="加载中..." />
        </div>
      );
    }

    if (!file) {
      return (
        <div className={styles.previewEmpty}>
          <Empty description="请选择文件" />
        </div>
      );
    }

    // 设计原型预览
    if (previewType === "design" && designState) {
      return (
        <div style={{ width: "100%", height: "100%" }}>
          <DesignStreamViewer
            staticState={designState}
            showControls
            showPageNav
          />
        </div>
      );
    }

    // 图片预览
    if (previewType === "image" && previewUrl) {
      return (
        <div className={styles.imagePreview}>
          <img
            src={previewUrl}
            alt={file.name}
            className={styles.previewImage}
          />
        </div>
      );
    }

    // PDF 预览
    if (previewType === "pdf" && previewUrl) {
      return (
        <div className={styles.pdfPreview}>
          <iframe
            src={`${previewUrl}#toolbar=0`}
            title={file.name}
            className={styles.previewIframe}
          />
        </div>
      );
    }

    // Markdown 预览
    if (previewType === "markdown" && previewContent) {
      return (
        <div className={styles.markdownPreview}>
          <ReactMarkdown>{previewContent}</ReactMarkdown>
        </div>
      );
    }

    // 代码预览
    if ((previewType === "code" || previewType === "text") && previewContent) {
      return (
        <div className={styles.codePreview}>
          <pre className={styles.codeContent}>
            <code>{previewContent}</code>
          </pre>
        </div>
      );
    }

    // 不支持预览
    return (
      <div className={styles.previewEmpty}>
        <Empty
          description={
            <span>
              无法预览此文件类型
              <br />
              <span className={styles.fileNameHint}>{file.name}</span>
            </span>
          }
        />
        {file.url && (
          <a
            href={file.url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.downloadLink}
          >
            下载文件
          </a>
        )}
      </div>
    );
  };

  return (
    <Modal
      open={visible}
      onCancel={onClose}
      footer={null}
      width="70vw"
      centered
      className={styles.previewModal}
      title={
        <div className={styles.modalTitle}>
          <span className={styles.modalTitleText}>
            {file?.name || "文件预览"}
          </span>
          <span className={styles.modalTitleType}>
            {previewType !== "none" && previewType.toUpperCase()}
          </span>
        </div>
      }
      styles={{
        body: {
          padding: 0,
          height: "70vh",
          overflow: "hidden",
        },
      }}
    >
      <div className={styles.previewContainer}>{renderPreviewContent()}</div>
    </Modal>
  );
};

export default PreviewModal;
