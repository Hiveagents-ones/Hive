import React, { useState, useEffect } from "react";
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
import { useLocation, useNavigate } from "react-router-dom";
import PersonalInfo from "./components/PersonalInfo/PersonalInfo";
import AccountBilling from "./components/AccountBilling/AccountBilling";
import Settings from "./components/Settings/Settings";
import HelpCenter from "./components/HelpCenter/HelpCenter";
import CreatorDataOverview from "./components/Creator/CreatorDataOverview";
import CreatorMySkill from "./components/Creator/CreatorMySkill";
import CreatorEarningsManagement from "./components/Creator/CreatorEarningsManagement";
import CreatorWelcomeModal from "./components/CreatorWelcomeModal/CreatorWelcomeModal";
import logoDay from "../../../../src/assets/logo-day.png";
import styles from "./ProfileCenter.module.css";

const { Content } = Layout;

const ProfileCenter: React.FC = () => {
  const [role, setRole] = useState<"user" | "creator">("user");
  const [activeKey, setActiveKey] = useState<string>("info");
  const location = useLocation();
  const navigate = useNavigate();
  const [hasAnySkill] = useState<boolean>(false);
  const [showCreatorModal, setShowCreatorModal] = useState(false);
  const activeTab = location.state?.activeTab;

  useEffect(() => {
    if (activeTab) {
      console.log("跳转定位到模块：", activeTab);

      const tabMap: Record<string, { role: "user" | "creator"; key: string }> =
        {
          personalInfo: { role: "user", key: "info" },
          accountBilling: { role: "user", key: "account" },
          settings: { role: "user", key: "settings" },
          helpCenter: { role: "user", key: "help" },
          creatorData: { role: "creator", key: "overview" },
          creatorSkill: { role: "creator", key: "skills" },
          creatorEarnings: { role: "creator", key: "earnings" },
        };

      const target = tabMap[activeTab];
      if (target) {
        setRole(target.role);
        setActiveKey(target.key);
      }

      navigate(".", { replace: true, state: {} });
    }
  }, [activeTab, navigate]);
  useEffect(() => {
    const creatorTabs = ["overview", "skills", "earnings"];
    if (role === "creator" && creatorTabs.includes(activeKey) && !hasAnySkill) {
      setShowCreatorModal(true);
    }
  }, [role, activeKey, hasAnySkill]);
  const handleTabChange = (key: string) => {
    setActiveKey(key);
  };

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
      <div className={styles.fixedHeader}>
        <div className={styles.onesLogo}>
          <img src={logoDay} alt="logo" />
          <span>ONES</span>
        </div>

        <div className={styles.roleHeader}>
          <div className={styles.roleTabs}>
            <span
              className={`${styles.role} ${role === "user" ? styles.active : ""}`}
              onClick={() => {
                setRole("user");
                setActiveKey("info");
              }}
            >
              用户
            </span>
            <span
              className={`${styles.role} ${role === "creator" ? styles.active : ""}`}
              onClick={() => {
                setRole("creator");
                setActiveKey("overview");
              }}
            >
              创作者
            </span>
          </div>
        </div>

        <div className={styles.tabHeader}>
          {role === "user" && (
            <Tabs
              items={userItems}
              activeKey={activeKey}
              onChange={handleTabChange}
              className={styles.tabs}
            />
          )}
          {role === "creator" && (
            <Tabs
              items={creatorItems}
              activeKey={activeKey}
              onChange={handleTabChange}
              className={styles.tabs}
            />
          )}
        </div>
      </div>

      <Content className={styles.content} />
      <CreatorWelcomeModal
        visible={showCreatorModal}
        onCancel={() => setShowCreatorModal(false)}
      />
    </Layout>
  );
};

export default ProfileCenter;
