import React, { useState, useEffect, useRef } from "react";
import { Button, Modal, Form, Input, message } from "antd";
import { QuestionOutlined } from "@ant-design/icons";
import { toBlob } from "html-to-image";
import JSZip from "jszip";
import { useAppContext } from "@/contexts/AppContext";
import { createTicket, confirmTicketUpload } from "../../api/ticket";
import { uploadToS3 } from "../../api/file";
import "./TicketCreatePage.css";

interface ConsoleEntry {
  level: string;
  message: string;
  timestamp: string;
}

export const TicketCreatePage: React.FC = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const { handleApiError } = useAppContext();
  const pageEnterTime = useState<number>(Date.now())[0];
  const consoleLogs = useRef<ConsoleEntry[]>([]);

  // 拦截 console 输出，收集日志
  useEffect(() => {
    const originals = {
      log: console.log,
      warn: console.warn,
      error: console.error,
    };

    const capture =
      (level: string, original: (...args: unknown[]) => void) =>
      (...args: unknown[]) => {
        try {
          // 安全转换，遇到循环引用/DOM元素不会崩溃
          const safeMessage = args
            .map((a) => {
              // 过滤 DOM 元素
              if (a instanceof HTMLElement) {
                return "[DOM Element]";
              }
              try {
                // 对象安全转 JSON
                return typeof a === "object" && a !== null
                  ? JSON.stringify(a)
                  : String(a);
              } catch (err) {
                // 无法序列化 → 返回安全文本
                return "[Circular Object]";
              }
            })
            .join(" ");
          consoleLogs.current.push({
            level,
            message: safeMessage,
            timestamp: new Date().toISOString(),
          });

          // 只保留最近 200 条
          if (consoleLogs.current.length > 200) {
            consoleLogs.current = consoleLogs.current.slice(-200);
          }
        } catch (err) {}
        setTimeout(() => {
          original.apply(console, args);
        }, 0);
      };

    console.log = capture("log", originals.log);
    console.warn = capture("warn", originals.warn);
    console.error = capture("error", originals.error);

    return () => {
      console.log = originals.log;
      console.warn = originals.warn;
      console.error = originals.error;
    };
  }, []);

  const handleOpenModal = () => {
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    form.resetFields();
    setSubmitting(false);
  };

  // 截图并转为 WebP Blob
  const captureScreenshotBlob = async (): Promise<Blob | null> => {
    try {
      setModalVisible(false);
      await new Promise((resolve) => setTimeout(resolve, 100));

      const blob = await toBlob(document.body, {
        type: "image/webp",
        quality: 0.8,
        pixelRatio: window.devicePixelRatio,
        fetchRequestInit: { mode: "cors" },
      });

      setModalVisible(true);
      return blob ?? null;
    } catch (error) {
      console.error("截图失败：", error);
      message.warning("截图失败，工单仍可提交");
      setModalVisible(true);
      return null;
    }
  };

  // 收集环境信息
  const collectMetadata = (description: string) => ({
    description,
    submittedAt: new Date().toISOString(),
    operateDuration: Date.now() - pageEnterTime,
    pageUrl: window.location.href,
    deviceInfo: {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      screenSize: `${window.screen.width}x${window.screen.height}`,
      viewportSize: `${window.innerWidth}x${window.innerHeight}`,
      devicePixelRatio: window.devicePixelRatio,
      colorDepth: window.screen.colorDepth,
    },
    performance: {
      memory: (
        performance as {
          memory?: { usedJSHeapSize: number; totalJSHeapSize: number };
        }
      ).memory
        ? {
            usedJSHeapSize: (
              performance as unknown as { memory: { usedJSHeapSize: number } }
            ).memory.usedJSHeapSize,
            totalJSHeapSize: (
              performance as unknown as { memory: { totalJSHeapSize: number } }
            ).memory.totalJSHeapSize,
          }
        : null,
      timing: performance.getEntriesByType("navigation")[0]
        ? {
            domContentLoaded: Math.round(
              (
                performance.getEntriesByType(
                  "navigation",
                )[0] as PerformanceNavigationTiming
              ).domContentLoadedEventEnd,
            ),
            loadComplete: Math.round(
              (
                performance.getEntriesByType(
                  "navigation",
                )[0] as PerformanceNavigationTiming
              ).loadEventEnd,
            ),
          }
        : null,
    },
  });

  // 打包所有信息为 zip
  const buildReportZip = async (
    description: string,
    screenshotBlob: Blob | null,
  ): Promise<Blob> => {
    const zip = new JSZip();

    // 1. 截图
    if (screenshotBlob) {
      zip.file("screenshot.webp", screenshotBlob);
    }

    // 2. 环境信息
    const metadata = collectMetadata(description);
    zip.file("metadata.json", JSON.stringify(metadata, null, 2));

    // 3. 控制台日志
    const logs = consoleLogs.current.slice();
    zip.file(
      "console.log",
      logs
        .map((e) => `[${e.timestamp}] [${e.level.toUpperCase()}] ${e.message}`)
        .join("\n"),
    );

    // 4. 页面 DOM 快照（精简版，保留可见文本结构）
    const htmlSnapshot = document.documentElement.outerHTML;
    zip.file("page.html", htmlSnapshot);

    return await zip.generateAsync({
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
  };

  const handleSubmit = async () => {
    if (submitting) return;
    form
      .validateFields()
      .then(async (values) => {
        setSubmitting(true);

        try {
          // 1. 截图
          const screenshotBlob = await captureScreenshotBlob();

          // 2. 打包为 zip（即使截图失败也继续，打包日志和环境信息）
          const zipBlob = await buildReportZip(
            values.description || "",
            screenshotBlob,
          );

          // 3. 创建工单 → 获取 presigned URL
          const { ticketId, uploadUrl } = await createTicket({
            description: values.description || "",
            filename: `report_${Date.now()}.zip`,
            contentType: "application/zip",
            metadata: collectMetadata(values.description || ""),
          });

          // 4. 上传 zip 到 OSS
          await uploadToS3(uploadUrl, zipBlob, "application/zip");

          // 5. 确认上传完成
          await confirmTicketUpload(ticketId);

          message.success("工单提交成功！");
          handleCloseModal();
        } catch (error) {
          console.error("提交工单失败：", error);
          handleApiError(error);
        } finally {
          setSubmitting(false);
        }
      })
      .catch((info) => {
        console.log("表单验证失败:", info);
        message.warning("请填写问题描述后提交！");
      });
  };

  const customTitle = (
    <div
      style={{
        width: "100%",
        textAlign: "center",
        color: "#000000",
        fontSize: "20px",
      }}
    >
      <span>新建工单</span>
    </div>
  );

  return (
    <>
      <Button
        type="text"
        icon={<QuestionOutlined style={{ fontSize: "40px", color: "red" }} />}
        onClick={handleOpenModal}
        style={{
          height: "75px",
          width: "75px",
          borderRadius: "50px",
          position: "fixed",
          top: "200px",
          right: "20px",
          textAlign: "center",
          boxShadow: "0 5px 8px 2px rgba(0, 0, 0, 0.08)",
          zIndex: 999,
          padding: 0,
          border: "none",
          background: "transparent",
        }}
      />

      <Modal
        title={customTitle}
        open={modalVisible}
        onCancel={handleCloseModal}
        footer={[
          <div key="footer" style={{ textAlign: "center" }}>
            <Button
              key="submit"
              type="primary"
              onClick={handleSubmit}
              loading={submitting}
              style={{
                background: "#E8E8E8",
                borderRadius: "50px",
                color: "#060606",
                fontSize: "16px",
                padding: "20px 30px",
              }}
            >
              提交
            </Button>
            <div
              style={{ fontSize: "11px", color: "#898686", marginTop: "20px" }}
            >
              为了更好的解决您的疑问，我们将会收集页面相关信息（含截图），信息将会严格保密，多谢您的理解！
            </div>
          </div>,
        ]}
        style={{
          position: "fixed",
          right: "40px",
          margin: 0,
          top: "300px",
          transform: "translate(0, 0)",
          maxWidth: "500px",
          width: "100%",
        }}
        mask={false}
        maskClosable={false}
      >
        <Form form={form} layout="vertical" style={{ fontSize: "20px" }}>
          <Form.Item
            name="description"
            label="描述："
            colon={true}
            style={{
              fontSize: "20px",
            }}
          >
            <Input.TextArea
              placeholder="请输入您遇到的问题..."
              rows={10}
              className="ticket-textarea"
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default TicketCreatePage;
