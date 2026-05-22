import React, { useState, useRef } from "react";
import { Card, Avatar, Input, Typography, message } from "antd";
import type { QuotaInfo } from "@/api";
import badgeFree from "../../../../../assets/history-img1.webp";
import badgePro from "../../../../../assets/history-img2.webp";
import badgeSupporter from "../../../../../assets/history-img3.webp";
import badgeMax from "../../../../../assets/history-img.webp";
import { EditOutlined, LoadingOutlined } from "@ant-design/icons";
import styles from "./PersonalInfo.module.css";

// 个人信息
const { Text } = Typography;

function formatRemaining(iso: string): string {
  const end = new Date(iso);
  const now = new Date();
  if (end.getFullYear() >= 9999) {
    return "永久有效";
  }
  const diffMs = end.getTime() - now.getTime();
  if (diffMs <= 0) return "已过期";
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const dateStr = end
    .toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
    .replace(/\//g, "-");
  return `剩 ${diffDays} 天（到期 ${dateStr}）`;
}

const PersonalInfo = () => {
  const [avatarSrc, setAvatarSrc] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [quotaInfo] = useState<QuotaInfo | null>(null);
  const emailReg = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const [messageApi] = message.useMessage();
  // 处理头像上传
  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 验证文件类型
    const isImage = file.type.startsWith("image/");
    if (!isImage) {
      message.error("只能上传图片文件！");
      return;
    }

    // 验证文件大小 (限制为5MB)
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      message.error("图片大小不能超过5MB！");
      return;
    }

    setLoading(true);

    // 创建文件读取器
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setAvatarSrc(result);
      setLoading(false);
      message.success("头像上传成功！");
    };
    reader.onerror = () => {
      setLoading(false);
      message.error("头像上传失败！");
    };
    reader.readAsDataURL(file);
  };

  const getDefaultAvatar = () => {
    return "https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png";
  };

  // 手机号：只允许数字，最多11位
  const handlePhoneInput = (e: React.FormEvent<HTMLInputElement>) => {
    const target = e.currentTarget;
    // 只保留数字，且最多11位
    target.value = target.value.replace(/\D/g, "").slice(0, 11);
  };

  // 邮箱：只允许字母、数字、@、.、-、_，禁止所有中文、表情和特殊符号
  const handleEmailInput = (e: React.FormEvent<HTMLInputElement>) => {
    const target = e.currentTarget;
    if (!emailReg.test(target.value.replace(/[^a-zA-Z0-9@.\-_]/g, ""))) {
      messageApi.warning("请输入正确的邮箱地址");
      return;
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.title}>个人信息</div>
      <Text type="secondary" className={styles.desc}>
        管理你的个人资料与联系方式
      </Text>

      <Card className={styles.card}>
        <div className={styles.header}>
          {/* 可点击的头像区域 */}
          <div className={styles.avatarContainer} onClick={handleAvatarClick}>
            <Avatar
              size={64}
              src={avatarSrc || getDefaultAvatar()}
              icon={loading ? <LoadingOutlined /> : null}
              className={styles.avatar}
            />
            <div className={styles.avatarOverlay}>
              <EditOutlined
                style={{
                  color: "var(--color-brand-primary-active)",
                  fontSize: "14px",
                }}
              />
            </div>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
          </div>

          <div className={styles.meta}>
            <div className={styles.name}>Meiko</div>
            <div className={styles.uidTime}>
              UID: 88392147 · 注册于 2024.03.15
            </div>
            <div className={styles.onesAi}>
              Ones 平台产品经理，专注于 AI 技能生态建设
            </div>
          </div>
          <div className={styles.badge}>
            {" "}
            <div
              className="tag-date"
              style={{
                backgroundImage: `url(${
                  quotaInfo?.supporterNumber
                    ? quotaInfo.tier === "free" ||
                      quotaInfo.tier === "supporter"
                      ? badgeSupporter
                      : quotaInfo.tier === "pro"
                        ? badgePro
                        : quotaInfo.tier === "max"
                          ? badgeMax
                          : badgeSupporter
                    : quotaInfo?.tier === "pro"
                      ? badgePro
                      : quotaInfo?.tier === "max"
                        ? badgeMax
                        : badgeFree
                })`,
              }}
            >
              {quotaInfo?.proExpiresAt || quotaInfo?.maxExpiresAt ? (
                <>
                  {quotaInfo.maxExpiresAt &&
                    new Date(quotaInfo.maxExpiresAt) > new Date() && (
                      <div className="time-text max-bucket">
                        Max 权益：{formatRemaining(quotaInfo.maxExpiresAt)}
                      </div>
                    )}
                  {quotaInfo.proExpiresAt &&
                    new Date(quotaInfo.proExpiresAt) > new Date() && (
                      <div className="time-text pro-bucket">
                        Pro 权益：{formatRemaining(quotaInfo.proExpiresAt)}
                      </div>
                    )}
                </>
              ) : (
                <div className="time-text free">当前为免费档</div>
              )}
              {quotaInfo?.supporterNumber && (
                <div className="bubble-text">
                  NO.{quotaInfo.supporterNumber}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={styles.formRow}>
          {/* 左侧：昵称、手机号、邮箱 */}
          <div className={styles.formLeft}>
            <div className={styles.item}>
              <Text className={styles.label}>昵称</Text>
              <Input defaultValue="MEIKO" className={styles.input} />
            </div>

            <div className={styles.item}>
              <Text className={styles.label}>手机号</Text>
              <Input
                defaultValue="18721750957"
                className={styles.input}
                onInput={handlePhoneInput}
                maxLength={11}
              />
            </div>

            <div className={styles.item}>
              <Text className={styles.label}>邮箱</Text>
              <Input
                defaultValue="p11820236@live.ac.uk"
                className={styles.input}
                onInput={handleEmailInput}
              />
            </div>
          </div>

          {/* 右侧：个人简介 */}
          <div className={styles.formRight}>
            <div className={styles.indResume}>
              <Text className={styles.label}>个人简介</Text>
              <Input.TextArea
                rows={10}
                className={styles.textarea}
                placeholder="简介会展示在你的个人主页上"
              />
            </div>
          </div>
        </div>
      </Card>

      <div className={styles.divider} />
    </div>
  );
};

export default PersonalInfo;
