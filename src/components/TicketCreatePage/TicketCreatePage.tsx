import React, { useState } from "react";
import { Button, Modal, Form, Input, message } from "antd";
import { QuestionOutlined } from "@ant-design/icons";
import html2canvas from "html2canvas";
import { createTicket, confirmTicketUpload } from "../../api/ticket";
import { uploadToS3 } from "../../api/file";
import "./TicketCreatePage.css";

export const TicketCreatePage: React.FC = () => {
  // 控制弹框显示
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  //提交加载状态（防止重复点击）
  const [submitting, setSubmitting] = useState(false);
  // 记录页面进入时间（计算操作时长）
  const pageEnterTime = useState<number>(Date.now())[0];

  // 打开弹框
  const handleOpenModal = () => {
    setModalVisible(true);
  };

  // 关闭弹框
  const handleCloseModal = () => {
    setModalVisible(false);
    form.resetFields(); // 关闭时重置表单
    setSubmitting(false); // 重置加载状态
  };

  // 截图并转为 WebP Blob
  const captureScreenshotBlob = async (): Promise<Blob | null> => {
    try {
      // 截图前临时隐藏工单弹框（避免截图包含弹框）
      setModalVisible(false);
      await new Promise(resolve => setTimeout(resolve, 100)); // 等待弹框隐藏

      // 截取整个页面内容
      const canvas = await html2canvas(document.body, {
        useCORS: true, // 允许跨域图片截图
        scale: window.devicePixelRatio, // 适配高清屏幕
        logging: false, // 关闭日志
      });

      // 将 Canvas 转为 WebP Blob（quality 0.8，体积远小于 PNG）
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (b: Blob | null) => resolve(b),
          "image/webp",
          0.8
        );
      });

      // 恢复弹框显示
      setModalVisible(true);
      return blob;
    } catch (error) {
      console.error("截图失败：", error);
      message.warning("截图失败，工单仍可提交");
      setModalVisible(true);
      return null;
    }
  };

  // 提交工单（截图 → 创建工单 → 上传 S3 → 确认）
  const handleSubmit = async () => {
    if (submitting) return; // 防止重复提交
    form
      .validateFields()
      .then(async (values) => {
        setSubmitting(true); // 开启加载状态

        try {
          // 1. 截图 → WebP Blob
          const screenshotBlob = await captureScreenshotBlob();
          if (!screenshotBlob) {
            message.error("截图失败，请稍后重试");
            setSubmitting(false);
            return;
          }

          // 2. 收集环境信息作为 metadata
          const metadata = {
            operateDuration: Date.now() - pageEnterTime,
            pageUrl: window.location.href,
            deviceInfo: {
              browser: navigator.userAgent,
              screenSize: `${window.screen.width}x${window.screen.height}`,
              os: navigator.platform,
            },
          };

          // 3. 创建工单 → 获取 presigned URL
          const { ticketId, uploadUrl } = await createTicket({
            description: values.description || "",
            filename: `screenshot_${Date.now()}.webp`,
            contentType: "image/webp",
            metadata,
          });

          // 4. 上传截图到 S3
          await uploadToS3(uploadUrl, screenshotBlob, "image/webp");

          // 5. 确认上传完成
          await confirmTicketUpload(ticketId);

          message.success("工单提交成功！");
          handleCloseModal(); // 提交成功后关闭弹框
        } catch (error) {
          console.error("提交工单失败：", error);
          message.error("工单提交失败，请稍后重试");
        } finally {
          setSubmitting(false); // 关闭加载状态
        }
      })
      .catch((info) => {
        console.log("表单验证失败:", info);
        message.warning("请填写问题描述后提交！"); // 验证失败提示
      });
  };

  // 定义作为标题的 div 节点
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
      {/* 右上角问号按钮 */}
      <Button
        type="text"
        icon={
          <QuestionOutlined style={{ fontSize: "40px", color: "red" }} />
        }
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
          <div style={{ textAlign: "center" }}>
            {" "}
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
                padding:'20px 30px'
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
            <Input.TextArea placeholder="请输入您遇到的问题..." rows={10} className="ticket-textarea"/>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default TicketCreatePage;
