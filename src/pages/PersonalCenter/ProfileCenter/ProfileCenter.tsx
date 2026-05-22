import React, { useState } from "react";
import { Layout, Tabs } from "antd";
import {
  UserOutlined,
  CreditCardOutlined,
  SettingOutlined,
  QuestionCircleOutlined,
  BarChartOutlined,
  AppstoreOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import PersonalInfo from "./components/PersonalInfo/PersonalInfo";
import AccountBilling from "./components/AccountBilling/AccountBilling";
import Settings from "./components/Settings/Settings";
import HelpCenter from "./components/HelpCenter/HelpCenter";
import CreatorDataOverview from "./components/Creator/CreatorDataOverview";
import CreatorMySkill from "./components/Creator/CreatorMySkill";
import CreatorEarningsManagement from "./components/Creator/CreatorEarningsManagement";

import logoDay from "../../../../src/assets/logo-day.png";
import styles from "./ProfileCenter.module.css";

const { Content } = Layout;

const ProfileCenter: React.FC = () => {
  const [role, setRole] = useState<"user" | "creator">("user");

  const userItems = [
    {
      key: "info",
      label: (
        <>
          <UserOutlined style={{ marginRight: 6 }} />
          个人信息
        </>
      ),
      children: <PersonalInfo />,
    },
    {
      key: "account",
      label: (
        <>
          <CreditCardOutlined style={{ marginRight: 6 }} />
          账户与账单
        </>
      ),
      children: <AccountBilling />,
    },
    {
      key: "settings",
      label: (
        <>
          <SettingOutlined style={{ marginRight: 6 }} />
          设置
        </>
      ),
      children: <Settings />,
    },
    {
      key: "help",
      label: (
        <>
          <QuestionCircleOutlined style={{ marginRight: 6 }} />
          帮助中心
        </>
      ),
      children: <HelpCenter />,
    },
  ];

  const creatorItems = [
    {
      key: "overview",
      label: (
        <>
          <BarChartOutlined style={{ marginRight: 6 }} />
          数据概览
        </>
      ),
      children: <CreatorDataOverview />,
    },
    {
      key: "skills",
      label: (
        <>
          <AppstoreOutlined style={{ marginRight: 6 }} />
          我的 Skill
        </>
      ),
      children: <CreatorMySkill />,
    },
    {
      key: "earnings",
      label: (
        <>
          <WalletOutlined style={{ marginRight: 6 }} />
          收益管理
        </>
      ),
      children: <CreatorEarningsManagement />,
    },
  ];

  return (
    <Layout className={styles.layout}>
      {/* 顶部所有内容固定 */}
      <div className={styles.fixedHeader}>
        {/* Logo */}
        <div className={styles.onesLogo}>
          <img src={logoDay} alt="logo" />
          <span>ONES</span>
        </div>

        {/* 角色切换 */}
        <div className={styles.roleHeader}>
          <div className={styles.roleTabs}>
            <span
              className={`${styles.role} ${role === "user" ? styles.active : ""}`}
              onClick={() => setRole("user")}
            >
              用户
            </span>
            <span
              className={`${styles.role} ${role === "creator" ? styles.active : ""}`}
              onClick={() => setRole("creator")}
            >
              创作者
            </span>
          </div>
        </div>

        {/* Tab 导航 */}
        <div className={styles.tabHeader}>
          {role === "user" && (
            <Tabs
              items={userItems}
              defaultActiveKey="info"
              className={styles.tabs}
            />
          )}
          {role === "creator" && (
            <Tabs
              items={creatorItems}
              defaultActiveKey="overview"
              className={styles.tabs}
            />
          )}
        </div>
      </div>

      {/* 内容区域（只有这里是可滚动的） */}
      <Content className={styles.content} />
    </Layout>
  );
};

export default ProfileCenter;
