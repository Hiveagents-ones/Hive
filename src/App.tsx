import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { App as AntdApp } from "antd";
import { LoginPage, StartUsingPage, PricingPage } from "./pages";
import { ThemeInitializer } from "@/components/ThemeInitializer/ThemeInitializer";
import { OAuthCallbackPage } from "./pages/OAuthCallbackPage";
import { AppProvider, useAppContext } from "./contexts/AppContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./App.css";
import { RoundMetrics } from "./pages/RoundMetrics";
import CreatorPlatform from "@/pages/CreatorPlatform/CreatorPlatform";
import SkillReportPage from "@/pages/CreatorPlatform/SkillReportPage/SkillReportPage"; //Skill 详情评估报告
import SkillManagementPage from "@/pages/CreatorPlatform/SkillManagementPage/SkillManagementPage"; // Skills (工作台)
// 基础配置与代码
import BasicConfigurationAndCode from "@/pages/CreatorPlatform/BasicConfigurationAndCode/BasicConfigurationAndCode";
import SkillTest from "@/pages/CreatorPlatform/Test/Test";
import ProfileCenter from "@/pages/PersonalCenter/ProfileCenter/ProfileCenter"; //个人中心
import ProjectShell from "./pages/ProjectShell/ProjectShell";
import AppChrome from "./layout/AppChrome";
import HomePage from "./pages/Home/HomePage";
import ProjectsPage from "./pages/Projects/ProjectsPage";
import ExplorePage from "./pages/Explore/ExplorePage";
import ProjectAuthGuard from "./routes/ProjectAuthGuard";

const WorktreePage = lazy(
  () => import("./pages/ProjectShell/stages/execute/subpages/WorktreePage"),
);
const ReplayPage = lazy(
  () => import("./pages/ProjectShell/stages/execute/subpages/ReplayPage"),
);
const FilesPage = lazy(
  () => import("./pages/ProjectShell/stages/execute/subpages/FilesPage"),
);

/**
 * AppContent - 包含路由的应用内容
 */
function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showLoginModal, setShowLoginModal } = useAppContext();

  // 登录成功后的处理函数
  const handleLoginSuccess = (isNewUser: boolean) => {
    if (location.pathname.startsWith("/project/")) {
      setShowLoginModal(false);
      return;
    }
    if (isNewUser) {
      navigate("/", { state: { is_new_user: true } });
      setShowLoginModal(false);
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="app">
      <ThemeInitializer />
      <ErrorBoundary>
        <Routes>
          <Route
            path="/"
            element={
              <AppChrome>
                <HomePage />
              </AppChrome>
            }
          />
          <Route path="/login" element={<StartUsingPage />} /> {/* 首页Ones */}
          <Route
            path="/admin/rounds/:roundId/metrics"
            element={<RoundMetrics />}
          />
          <Route
            path="/pricing"
            element={
              <AppChrome>
                <PricingPage />
              </AppChrome>
            }
          />
          {/* OAuth 回调 */}
          <Route
            path="/oauth/callback/:provider"
            element={<OAuthCallbackPage />}
          />
          {/* 创作者平台 */}
          <Route
            path="/creatorPlatform"
            element={
              <AppChrome>
                <CreatorPlatform />
              </AppChrome>
            }
          />
          <Route
            path="/skillReportPage"
            element={
              <AppChrome>
                <SkillReportPage />
              </AppChrome>
            }
          />
          <Route
            path="/skillManagementPage"
            element={
              <AppChrome>
                <SkillManagementPage />
              </AppChrome>
            }
          />
          <Route
            path="/basicConfigurationAndCode"
            element={
              <AppChrome>
                <BasicConfigurationAndCode />
              </AppChrome>
            }
          />
          <Route
            path="/skillTest"
            element={
              <AppChrome>
                <SkillTest />
              </AppChrome>
            }
          />
          <Route
            path="/profileCenter"
            element={
              <AppChrome>
                <ProfileCenter />
              </AppChrome>
            }
          />
          <Route
            path="/project/:projectId"
            element={
              <ProjectAuthGuard>
                <ProjectShell />
              </ProjectAuthGuard>
            }
          />
          <Route
            path="/project/:projectId/worktree"
            element={
              <ProjectAuthGuard>
                <Suspense fallback={<div />}>
                  <WorktreePage />
                </Suspense>
              </ProjectAuthGuard>
            }
          />
          <Route
            path="/project/:projectId/replay"
            element={
              <ProjectAuthGuard>
                <Suspense fallback={<div />}>
                  <ReplayPage />
                </Suspense>
              </ProjectAuthGuard>
            }
          />
          <Route
            path="/project/:projectId/files"
            element={
              <ProjectAuthGuard>
                <Suspense fallback={<div />}>
                  <FilesPage />
                </Suspense>
              </ProjectAuthGuard>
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
      {/* Login Modal - 401 时自动弹出 */}
      {showLoginModal && (
        <LoginPage
          open={showLoginModal}
          onClose={() => setShowLoginModal(false)}
          onLoginSuccess={handleLoginSuccess}
          dismissible={!location.pathname.startsWith("/project/")}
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
