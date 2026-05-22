import React, { useState } from "react";
import { Card, Input, Button, Typography } from "antd";
import {
  MessageOutlined,
  FileTextOutlined,
  DownOutlined,
} from "@ant-design/icons";
import styles from "./HelpCenter.module.css";

const { Text } = Typography;

// FAQ 数据
const faqList = [
  { id: 1, question: "如何充值账户余额？", answer: "充值说明内容..." },
  { id: 2, question: "Skill 调用失败怎么办？", answer: "失败排查说明..." },
  { id: 3, question: "如何申请成为创作者？", answer: "创作者申请说明..." },
  { id: 4, question: "发票申请多久能到账？", answer: "发票时效说明..." },
];

export const HelpCenter: React.FC = () => {
  const [activeId, setActiveId] = useState<number | null>(null);

  // 下载文件函数
  const handleDownload = (fileName: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 下载用户协议和隐私政策
  const handleDownloadFiles = () => {
    const userAgreement = `用户协议
================
1. 本协议是您与ONES平台之间关于使用ONES服务所订立的协议。
2. 使用本服务即表示您同意接受本协议的所有条款。
...`;
    const privacyPolicy = `隐私政策
================
1. 我们重视您的隐私，并致力于保护您的个人信息安全。
2. 本政策说明了我们如何收集、使用和保护您的信息。
...`;

    handleDownload("用户协议.txt", userAgreement);
    handleDownload("隐私政策.txt", privacyPolicy);
  };

  return (
    <div className={styles.helpWrap}>
      <header className={styles.pageHeader}>
        <div className={styles.helpTitle}>帮助中心</div>
        <div className={styles.helpDesc}>常见问题与平台规则</div>
        <div className={styles.divider}>
          <span className={styles.sectionLabel}>FAQ</span>
        </div>
      </header>

      <div className={styles.scrollableContent}>
        {/* FAQ 列表 */}
        <div className={styles.faqList}>
          {faqList.map((item) => (
            <div
              key={item.id}
              className={`${styles.faqItem} ${
                activeId === item.id ? styles.faqItemActive : ""
              }`}
              onClick={() => setActiveId(activeId === item.id ? null : item.id)}
            >
              <div className={styles.faqHeader}>
                <Text className={styles.faqQuestion}>{item.question}</Text>
                <DownOutlined
                  className={`${styles.faqArrow} ${
                    activeId === item.id ? styles.faqArrowActive : ""
                  }`}
                />
              </div>
              <div
                className={styles.faqAnswerWrapper}
                style={{
                  maxHeight: activeId === item.id ? "500px" : "0",
                  paddingTop: activeId === item.id ? "16px" : "0",
                }}
              >
                <div className={styles.faqAnswer}>{item.answer}</div>
              </div>
            </div>
          ))}
        </div>

        <div className={styles.divider}>
          <span className={styles.sectionLabel}>SUPPORT</span>
        </div>

        {/* 问题反馈 */}
        <Card className={styles.feedbackCard}>
          <Text strong className={styles.feedTit}>
            问题反馈
          </Text>
          <div className={styles.feedItem}>
            <Text type="secondary" className={styles.feedSub}>
              反馈类型
            </Text>
            <Input placeholder="开发票开错金额了" className={styles.feedInp} />
          </div>
          <div className={styles.feedItem}>
            <Text type="secondary" className={styles.feedSub}>
              详细描述
            </Text>
            <Input.TextArea
              rows={6}
              placeholder="开发票开错金额了开发票开错金额了开发票开错金额了开发票开错金额了"
              className={styles.feedText}
            />
          </div>
          <div className={styles.submitBtn}>
            <Button type="primary">提交反馈</Button>
          </div>
        </Card>

        {/* 服务入口 - 已优化为居中显示 */}
        <div className={styles.serviceRow}>
          <Card className={styles.serviceCard}>
            <div className={styles.serviceCardContent}>
              <div className={styles.serviceIconWrapper}>
                <MessageOutlined className={styles.serviceIcon} />
              </div>
              <Text className={styles.serTxt}>在线客服</Text>
              <Text type="secondary" className={styles.serDesc}>
                工作日 9:00-18:00
              </Text>
            </div>
          </Card>
          <Card
            className={styles.serviceCard}
            onClick={handleDownloadFiles}
            hoverable
          >
            <div className={styles.serviceCardContent}>
              <div className={styles.serviceIconWrapper}>
                <FileTextOutlined className={styles.serviceIcon} />
              </div>
              <Text className={styles.serTxt}>平台规则</Text>
              <Text type="secondary" className={styles.serDesc}>
                用户协议与隐私政策
              </Text>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default HelpCenter;
