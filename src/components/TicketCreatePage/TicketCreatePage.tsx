import React, { useState } from "react";
import { Button, Modal, Form, Input, message } from "antd"; 
import { QuestionOutlined } from "@ant-design/icons";
import html2canvas from "html2canvas"; 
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

  // 新增：屏幕截图函数（返回Base64格式截图，失败返回null）
  const captureScreenshot = async (): Promise<string | null> => {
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

      // 将Canvas转为Base64格式（PNG，压缩质量0.8）
      const screenshotBase64 = canvas.toDataURL("image/png", 0.8);
      
      // 恢复弹框显示
      setModalVisible(true);
      return screenshotBase64;
    } catch (error) {
      console.error("截图失败：", error);
      message.warning("截图失败，工单仍可提交");
      // setModalVisible(true); // 恢复弹框
      return null;
    }
  };

  // 新增：封装用户诉求数据（含截图、表单、环境信息）
  const captureUserDemand = async (formValues: any) => {
    // 1. 自动截取屏幕
    const screenshot = await captureScreenshot();
    
    // 2. 显式诉求：用户输入的内容
    const explicitDemand = {
      description: formValues.description, // 用户输入的问题描述
      submitTime: new Date().toISOString(), // 提交时间
      screenshot: screenshot, // 截图Base64数据（可为null）
    };

    // 3. 隐式诉求：操作行为和环境信息
    const implicitDemand = {
      operateDuration: Date.now() - pageEnterTime, // 页面操作时长（ms）
      pageUrl: window.location.href, // 当前页面URL
      deviceInfo: {
        browser: navigator.userAgent, // 浏览器信息
        screenSize: `${window.screen.width}x${window.screen.height}`, // 屏幕尺寸
        os: navigator.platform, // 操作系统
      },
    };

    //  打包完整诉求数据
    return {
      ticketType: "user_feedback",
      explicit: explicitDemand,
      implicit: implicitDemand,
    };
  };

  // 提交工单（捕捉诉求+截图+发送后端）
  const handleSubmit = async () => { // 改为async函数
    if (submitting) return; // 防止重复提交
    form
      .validateFields()
      .then(async (values) => { 
        setSubmitting(true); // 开启加载状态
        console.log("提交工单:", values);

        // 捕捉用户诉求+自动截图
        const userDemand = await captureUserDemand(values);
        console.log("打包的诉求数据：", userDemand);

        //  发送数据到后端（替换为你的真实接口地址）
        try {
          const response = await fetch("/api/submit-ticket", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              // 添加认证信息（如token）
              // "Authorization": `Bearer ${localStorage.getItem("token")}`
            },
            body: JSON.stringify(userDemand),
          });

          if (!response.ok) throw new Error(`请求失败：${response.status}`);
          const result = await response.json();
          console.log("后端响应：", result);
          message.success("工单提交成功！");
          handleCloseModal(); // 提交成功后关闭弹框
        } catch (error) {
          console.error("提交到后端失败：", error);
          message.error("工单提交失败，请稍后重试");
          // 可选：本地缓存数据（防止丢失）
          localStorage.setItem(`ticket_draft_${Date.now()}`, JSON.stringify(userDemand));
        } finally {
          setSubmitting(false); // 关闭加载状态
        }
      })
      .catch((info) => {
        console.log("表单验证失败:", info);
        message.warning("请填写问题描述后提交！"); // 验证失败提示
      });
      form.resetFields(); // 关闭时重置表单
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
          // <QuestionCircleOutlined style={{ color: "red", fontSize: "24px" }} />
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
            // rules={[{ required: true, message: "请输入您遇到的问题" }]} 
          >
            <Input.TextArea placeholder="请输入您遇到的问题..." rows={10} className="ticket-textarea"/>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default TicketCreatePage;