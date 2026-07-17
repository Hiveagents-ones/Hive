import { useState, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FilePreviewDialog,
  InteractiveGridPattern,
  HeaderDock,
} from "./components";
import {
  OverviewHistory,
  StartUsingPage,
  CommunityPage,
  LoginPage,
  PricingPage,
} from "./pages";
import { ThemeInitializer } from "@/components/ThemeInitializer/ThemeInitializer";
import { TicketCreatePage } from "@/components/TicketCreatePage/TicketCreatePage";
import { OAuthCallbackPage } from "./pages/OAuthCallbackPage";
import { HomeV2 } from "./pages/HomeV2";
import { AppProvider, useAppContext } from "./contexts/AppContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./App.css";
import type { PreviewFile } from "./components";
import Delivery from "./pages/Delivery/Delivery";
import Desk from "@/pages/Desk/Desk"; // 办公桌:按轮次归档 Manager 验收报告
import CommunityProject from "./pages/CommunityProject/CommunityProject";
import { RoundMetrics } from "./pages/RoundMetrics";
import AgentWorkTree from "@/pages/Work/components/AgentWorkTree";
import WorkTree from "@/pages/Work/components/WorkTree";
import CreatorPlatform from "@/pages/CreatorPlatform/CreatorPlatform";
import SkillReportPage from "@/pages/CreatorPlatform/SkillReportPage/SkillReportPage"; //Skill 详情评估报告
import SkillManagementPage from "@/pages/CreatorPlatform/SkillManagementPage/SkillManagementPage"; // Skills (工作台)
// 基础配置与代码
import BasicConfigurationAndCode from "@/pages/CreatorPlatform/BasicConfigurationAndCode/BasicConfigurationAndCode";
import SkillTest from "@/pages/CreatorPlatform/Test/Test";
import WorkSpace from "@/pages/WorkSpace/WorkSpace";
import WorkSpaceProjectResolver from "@/pages/WorkSpace/WorkSpaceProjectResolver";
import ProfileCenter from "@/pages/PersonalCenter/ProfileCenter/ProfileCenter"; //个人中心
import RoundTableMeeting from "@/pages/RoundTableMeeting/RoundTableMeeting"; // 多智能体协作圆桌(SSE 接收 skill_proposal_ready)
import ProjectShell from "./pages/ProjectShell/ProjectShell";
import AppChrome from "./layout/AppChrome";
import HomePage from "./pages/Home/HomePage";
import ProjectsPage from "./pages/Projects/ProjectsPage";
import ExplorePage from "./pages/Explore/ExplorePage";

const DEMO_FILE: PreviewFile = {
  name: "README.md",
  url: "data:text/plain;base64,IyBQcm9qZWN0IE92ZXJ2aWV3CgpUaGlzIGlzIGEgZGVtbyBtYXJrZG93biBmaWxlLgoKIyMgRmVhdHVyZXMKCi0gRmVhdHVyZSAxCi0gRmVhdHVyZSAyCi0gRmVhdHVyZSAz",
};

/**
 * AppContent - 包含路由的应用内容
 */
function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showFilePreview, setShowFilePreview] = useState(false);
  const [showDock, setShowDock] = useState(true);
  const [isLogin, setIsLogin] = useState(false);
  const appRef = useRef<HTMLDivElement>(null);
  const { showLoginModal, setShowLoginModal } = useAppContext();
  // location.state used by child routes via useLocation()
  void location.state;

  const isNewShellRoute =
    location.pathname.startsWith("/project/") ||
    location.pathname.startsWith("/home-next") ||
    location.pathname.startsWith("/projects") ||
    location.pathname.startsWith("/explore");

  useEffect(() => {
    const hiddenDock =
      location.pathname === "/" ||
      location.pathname === "/v2" ||
      location.pathname === "/overviewHistory" ||
      location.pathname === "/pricing" ||
      isNewShellRoute;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowDock(!hiddenDock);
    const login = location.pathname === "/login";
    setIsLogin(login);
  }, [location.pathname, isNewShellRoute]);

  // 登录成功后的处理函数
  const handleLoginSuccess = (isNewUser: boolean) => {
    if (isNewUser) {
      navigate("/", { state: { is_new_user: true } });
      setShowLoginModal(false);
    } else {
      window.location.reload();
    }
  };

  //全局搜索
  return (
    <div ref={appRef} className="app">
      {!isNewShellRoute && <TicketCreatePage />} {/* 反馈弹框 */}
      <ThemeInitializer />
      {!isNewShellRoute && (
        <InteractiveGridPattern
          width={40}
          height={40}
          squares={[50, 30]}
          className="app__grid "
        />
      )}
      {/* 头部dock */}
      {/* {!showDock && !isLogin && <HeaderSearch />} */}
      {/* Dock - Header隐藏后显示，配置与MonitoringPage一致 */}
      {showDock && !isLogin && <HeaderDock dragContainer={appRef} />}
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<HomeV2 />} />
          <Route path="/v2" element={<HomeV2 />} />{" "}
          {/* alias for legacy links */}
          {/* /legacy → HomePage (V1) intentionally omitted; V1 was deleted in P-F */}
          <Route path="/login" element={<StartUsingPage />} /> {/* 首页Ones */}
          {/* <Route path="/login1" element={<LoginPage />} /> */}
          {/* 登录页 */}
          {/* V1 /monitoring routes removed — superseded by V2 /workSpace */}
          <Route
            path="/admin/rounds/:roundId/metrics"
            element={<RoundMetrics />}
          />
          <Route path="/overviewHistory" element={<OverviewHistory />} />
          {/* 交付页面 */}
          <Route path="/delivery" element={<Delivery />} />
          {/* 社区页面 */}
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/communityProject" element={<CommunityProject />} />
          <Route path="/workTree" element={<AgentWorkTree />} />
          <Route path="/work" element={<WorkTree />} />
          <Route path="/pricing" element={<PricingPage />} />
          {/* OAuth 回调 */}
          <Route
            path="/oauth/callback/:provider"
            element={<OAuthCallbackPage />}
          />
          {/* 创作者平台 */}
          <Route path="/creatorPlatform" element={<CreatorPlatform />} />
          <Route path="/skillReportPage" element={<SkillReportPage />} />
          <Route
            path="/skillManagementPage"
            element={<SkillManagementPage />}
          />
          <Route
            path="/basicConfigurationAndCode"
            element={<BasicConfigurationAndCode />}
          />
          <Route path="/skillTest" element={<SkillTest />} />
          <Route path="/workSpace" element={<WorkSpace />} />
          <Route path="/workSpace/:roundId" element={<WorkSpace />} />
          <Route
            path="/workSpace/project/:projectId"
            element={<WorkSpaceProjectResolver />}
          />
          <Route path="/profileCenter" element={<ProfileCenter />} />
          {/* 圆桌协作页(SSE 接收 skill_proposal_ready → 弹 CapabilityPurchaseModal) */}
          <Route path="/round/:roundId" element={<RoundTableMeeting />} />
          {/* 办公桌:每一轮共识/执行后的验收报告归档(Manager 出具,按轮次) */}
          <Route path="/desk/:roundId" element={<Desk />} />
          <Route path="/project/:projectId" element={<ProjectShell />} />
          <Route
            path="/home-next"
            element={
              <AppChrome>
                <HomePage />
              </AppChrome>
            }
          />
          <Route
            path="/projects"
            element={
              <AppChrome>
                <ProjectsPage />
              </AppChrome>
            }
          />
          <Route
            path="/explore"
            element={
              <AppChrome>
                <ExplorePage />
              </AppChrome>
            }
          />
        </Routes>
      </ErrorBoundary>
      {/* File Preview Dialog */}
      <FilePreviewDialog
        open={showFilePreview}
        onClose={() => setShowFilePreview(false)}
        file={DEMO_FILE}
      />
      {/* Login Modal - 401 时自动弹出 */}
      {showLoginModal && (
        <LoginPage
          open={showLoginModal}
          onClose={() => setShowLoginModal(false)}
          onLoginSuccess={handleLoginSuccess}
        />
      )}
    </div>
  );
}

/**
 * App - 应用入口，提供路由
 */
function App() {
  return (
    <BrowserRouter>
      <AntdApp>
        <AppProvider>
          <AppContent />
        </AppProvider>
      </AntdApp>
    </BrowserRouter>
  );
}

export default App;
