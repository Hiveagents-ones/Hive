import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  Switch,
  Button,
  Select,
  Typography,
  Modal,
  Form,
  Input,
  Skeleton,
  message,
} from "antd";
import type { FormInstance } from "antd/es/form";
import { animateThemeSwitch } from "@/components/AnimatedThemeToggler/AnimatedThemeToggler";
import styles from "./Settings.module.css";

const { Text } = Typography;

const LANG_MAP: Record<string, string> = {
  zh: "简体中文",
  en: "English",
  ru: "Русский",
};

// 全局切换主题
const applyTheme = (theme: "light" | "dark" | "system") => {
  const root = document.documentElement;
  root.classList.remove("theme-light", "theme-dark");
  if (theme === "system") {
    // 跟随系统
    const isSystemDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    root.classList.add(isSystemDark ? "theme-dark" : "theme-light");
  } else {
    root.classList.add(`theme-${theme}`);
  }
  localStorage.setItem("app-theme", theme);
};

export const Settings: React.FC = () => {
  const [lang, setLang] = useState("zh");
  const [theme, setTheme] = useState<"light" | "dark" | "system">(() => {
    return (localStorage.getItem("app-theme") as any) || "light";
  });
  const [pwdModalVisible, setPwdModalVisible] = useState(false);
  const pwdFormRef = useRef<FormInstance>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const currentLangText = LANG_MAP[lang] || "简体中文";

  // 切换主题
  const handleThemeChange = async (
    newTheme: "light" | "dark" | "system",
    e?: React.MouseEvent<HTMLDivElement>,
  ) => {
    if (newTheme === "system") {
      applyTheme("system");
      setTheme("system");
      return;
    }

    let centerX = window.innerWidth / 2;
    let centerY = window.innerHeight / 2;
    if (e?.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;
    }

    await animateThemeSwitch(
      () => {
        applyTheme(newTheme);
        setTheme(newTheme);
      },
      centerX,
      centerY,
    );
  };

  return (
    <div className={styles.setWrap}>
      <header className={styles.pageHeader}>
        <div className={styles.setTitle}>设置</div>
        <div className={styles.setDesc}>管理账号安全与偏好</div>
        <div className={styles.divider}>
          <span className={styles.sectionLabel}>ACCOUNT SECURITY</span>
        </div>
      </header>

      <div className={styles.scrollableContent}>
        {/* 账号安全 */}
        <div className={styles.accountSecurityCard}>
          <div className={styles.sectionTitle}>账号安全</div>

          <div className={styles.securityItem}>
            <div>
              <div className={styles.itemTit}>修改密码</div>
              <div className={styles.itemSub}>上次修改：2025-01-15</div>
            </div>
            <Button
              className={styles.itemBtn}
              onClick={() => setPwdModalVisible(true)}
            >
              修改
            </Button>
          </div>

          <div className={styles.securityItem}>
            <div>
              <div className={styles.itemTit}>登录设备管理</div>
              <div className={styles.itemSub}>当前 3 台设备在线</div>
            </div>
            <Button className={styles.itemBtn}>管理</Button>
          </div>

          <div className={styles.securityItem}>
            <div>
              <div className={styles.itemTit}>双重认证</div>
              <div className={styles.itemSubd}>
                <span className={styles.statusDot} /> 已开启
              </div>
            </div>
            <Button className={styles.itemBtn}>配置</Button>
          </div>
        </div>

        <div className={styles.divider}>
          <span className={styles.sectionLabel}>PRIVACY</span>
        </div>

        {/* 隐私设置 */}
        <Card className={styles.setCard}>
          <div className={styles.sectionTitle}>隐私设置</div>
          <div className={styles.setItem}>
            <div>
              <Text className={styles.itemTit}>个人主页公开</Text>
              <div className={styles.itemDetail}>
                允许其他用户查看你的个人资料
              </div>
            </div>
            <Switch defaultChecked />
          </div>
          <div className={styles.setItem}>
            <div>
              <Text className={styles.itemTit}>使用记录可见</Text>
              <div className={styles.itemDetail}>
                允许其他用户查看你的 Skill 使用记录
              </div>
            </div>
            <Switch />
          </div>
        </Card>

        <div className={styles.divider}>
          <span className={styles.sectionLabel}>NOTIFICATIONS</span>
        </div>

        {/* 通知偏好 */}
        <Card className={styles.setCard}>
          <div className={styles.sectionTitle}>通知偏好</div>
          <div className={styles.setItem}>
            <div>
              <Text className={styles.itemTit}>系统通知</Text>
              <div className={styles.itemDetail}>
                接收平台维护、功能更新等重要通知
              </div>
            </div>
            <Switch defaultChecked />
          </div>
          <div className={styles.setItem}>
            <div>
              <Text className={styles.itemTit}>Skill 动态</Text>
              <div className={styles.itemDetail}>
                收藏的 Skill 更新、作者回复等动态
              </div>
            </div>
            <Switch defaultChecked />
          </div>
          <div className={styles.setItem}>
            <div>
              <Text className={styles.itemTit}>邮件推送</Text>
              <div className={styles.itemDetail}>开通通知到我指定邮箱</div>
            </div>
            <Switch />
          </div>
        </Card>

        <div className={styles.divider}>
          <span className={styles.sectionLabel}>PREFERENCES</span>
        </div>

        {/* 偏好设置 */}
        <Card className={styles.setCard}>
          <div className={styles.sectionTitle}>偏好设置</div>
          <div className={styles.setItem}>
            <div>
              <Text className={styles.itemTit}>语言</Text>
              <div className={styles.itemDetail}>当前：{currentLangText}</div>
            </div>
            <Select
              value={lang}
              onChange={setLang}
              style={{ width: 130 }}
              className={styles.langSelect}
            >
              <Select.Option value="zh">简体中文</Select.Option>
              <Select.Option value="en">English</Select.Option>
              <Select.Option value="ru">Русский</Select.Option>
            </Select>
          </div>

          {/* 主题卡片选择器 */}
          <div className={styles.themeSection}>
            <Text className={styles.itemTit}>主题</Text>
            <div className={styles.themeCards}>
              {/* 浅色主题 */}
              <div
                className={`${styles.themeCard} ${theme === "light" ? styles.themeCardActive : ""}`}
                onClick={(e) => handleThemeChange("light", e)}
              >
                <div className={styles.themePreview}>
                  <div className={styles.themePreviewLightBg}>
                    <Skeleton
                      paragraph={{ rows: 3, width: ["40%", "80%", "60%"] }}
                      title={false}
                      active
                    />
                  </div>
                </div>
                <span className={styles.themeLabel}>浅色</span>
              </div>

              {/* 黑暗主题 */}
              <div
                className={`${styles.themeCard} ${theme === "dark" ? styles.themeCardActive : ""}`}
                onClick={(e) => handleThemeChange("dark", e)}
              >
                <div className={styles.themePreview}>
                  <div className={styles.themePreviewDarkBg}>
                    <Skeleton
                      paragraph={{ rows: 3, width: ["40%", "80%", "60%"] }}
                      title={false}
                      active
                    />
                  </div>
                </div>
                <span className={styles.themeLabel}>黑暗</span>
              </div>

              {/* 系统主题 */}
              <div
                className={`${styles.themeCard} ${theme === "system" ? styles.themeCardActive : ""}`}
                onClick={(e) => handleThemeChange("system", e)}
              >
                <div className={styles.themePreview}>
                  <div className={styles.themePreviewSystemLeft}>
                    <Skeleton
                      paragraph={{ rows: 3, width: ["40%", "80%", "60%"] }}
                      title={false}
                      active
                    />
                  </div>
                  <div className={styles.themePreviewSystemRight}>
                    <Skeleton
                      paragraph={{ rows: 3, width: ["40%", "80%", "60%"] }}
                      title={false}
                      active
                    />
                  </div>
                </div>
                <span className={styles.themeLabel}>系统</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Modal
        title="修改密码"
        open={pwdModalVisible}
        onCancel={() => setPwdModalVisible(false)}
        footer={null}
        className={styles.pwdModal}
      >
        <Form layout="vertical" ref={pwdFormRef}>
          <Form.Item
            label="当前密码"
            name="oldPassword"
            rules={[{ required: true, message: "请输入当前密码" }]}
          >
            <Input.Password placeholder="请输入当前密码" />
          </Form.Item>
          <Form.Item
            label="新密码"
            name="newPassword"
            rules={[{ required: true, message: "请输入新密码" }]}
          >
            <Input.Password placeholder="请输入新密码" />
          </Form.Item>
          <Form.Item
            label="确认新密码"
            name="confirmPassword"
            rules={[
              { required: true, message: "请再次输入新密码" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("两次输入的密码不一致"));
                },
              }),
            ]}
          >
            <Input.Password placeholder="请再次输入新密码" />
          </Form.Item>
          <div style={{ textAlign: "right" }}>
            <Button
              onClick={() => setPwdModalVisible(false)}
              style={{ marginRight: 8 }}
            >
              取消
            </Button>
            <Button
              type="primary"
              onClick={() => {
                pwdFormRef.current
                  ?.validateFields()
                  .then(() => {
                    message.success("密码修改成功");
                    setPwdModalVisible(false);
                    pwdFormRef.current?.resetFields();
                  })
                  .catch(() => {
                    // 校验失败，不执行提交
                  });
              }}
            >
              确认修改
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default Settings;
