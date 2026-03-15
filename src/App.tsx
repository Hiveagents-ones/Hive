import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import {
  FilePreviewDialog,
  InteractiveGridPattern,
  HeaderDock,
} from "./components";
import {
  HomePage,
  TeamBuildingPage,
  MonitoringPage,
  OverviewHistory,
  StartUsingPage,
  CommunityPage,
  LoginPage,
  TeamFormTree,
  PricingPage,
} from "./pages";
import { ThemeInitializer } from "@/components/ThemeInitializer/ThemeInitializer";
import { TicketCreatePage } from "@/components/TicketCreatePage/TicketCreatePage";
import { OAuthCallbackPage } from "./pages/OAuthCallbackPage";
import { AppProvider, useAppContext } from "./contexts/AppContext";
import "./App.css";
import type { Message, Requirement, PreviewFile } from "./components";
import Delivery from "./pages/Delivery/Delivery";
import CommunityProject from "./pages/CommunityProject/CommunityProject";
import AgentWorkTree from "@/pages/Work/components/AgentWorkTree";
import WorkTree from "@/pages/Work/components/WorkTree";

// Admin pages (lazy loaded)
const AdminApp = lazy(() => import("@/pages/Admin/AdminApp"));
const AdminDashboard = lazy(() => import("@/pages/Admin/Dashboard/AdminDashboard"));
const UserList = lazy(() => import("@/pages/Admin/Users/UserList"));
const UserDetail = lazy(() => import("@/pages/Admin/Users/UserDetail"));
const ProjectList = lazy(() => import("@/pages/Admin/Projects/ProjectList"));
const ProjectDetail = lazy(() => import("@/pages/Admin/Projects/ProjectDetail"));
const OperationsPage = lazy(() => import("@/pages/Admin/Operations/OperationsPage"));
const ExecutionDetail = lazy(() => import("@/pages/Admin/Operations/ExecutionDetail"));
const FinancePage = lazy(() => import("@/pages/Admin/Finance/FinancePage"));
const AgentList = lazy(() => import("@/pages/Admin/Agents/AgentList"));
const TicketList = lazy(() => import("@/pages/Admin/Tickets/TicketList"));
const DEMO_FILE: PreviewFile = {
  name: "README.md",
  url: "data:text/plain;base64,IyBQcm9qZWN0IE92ZXJ2aWV3CgpUaGlzIGlzIGEgZGVtbyBtYXJrZG93biBmaWxlLgoKIyMgRmVhdHVyZXMKCi0gRmVhdHVyZSAxCi0gRmVhdHVyZSAyCi0gRmVhdHVyZSAz",
};

/**
 * AppContent - 包含路由的应用内容
 */
function AppContent() {
  const location = useLocation();
  const [showFilePreview, setShowFilePreview] = useState(false);
  const [showDock, setShowDock] = useState(true);
  const [isLogin, setIsLogin] = useState(false);
  const appRef = useRef<HTMLDivElement>(null);
  const { showLoginModal, setShowLoginModal } = useAppContext();
  const {} = (location.state || {}) as {
    messages?: Message[];
    requirements?: Requirement[];
  };

  const isAdminRoute = location.pathname.startsWith("/admin");

  useEffect(() => {
    const hiddenDock =
      location.pathname === "/" ||
      location.pathname === "/overviewHistory" ||
      location.pathname === "/teamFormTree" ||
      location.pathname === "/pricing" ||
      isAdminRoute;
      // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowDock(!hiddenDock);
    const login = location.pathname === "/login";
    setIsLogin(login);
  });

  // 登录成功后的处理函数
  const handleLoginSuccess = () => {
    // 登录成功后刷新当前页面
    window.location.reload();
  };

  //全局搜索
  return (
    <div ref={appRef} className="app">
      {!isAdminRoute && <TicketCreatePage />} {/* 反馈弹框 */}
      {!isAdminRoute && <ThemeInitializer />}
      {!isAdminRoute && (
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
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<StartUsingPage />} /> {/* 首页Ones */}
        <Route path="/team" element={<TeamBuildingPage />} />
        <Route path="/teamFormTree" element={<TeamFormTree />} />{" "}
        {/* 重构的团队组建页 */}
        {/* <Route path="/login1" element={<LoginPage />} /> */}
        {/* 登录页 */}
        <Route path="/monitoring" element={<MonitoringPage />} />
        <Route path="/monitoring/:projectId" element={<MonitoringPage />} />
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
        {/* Admin 管理后台 */}
        <Route path="/admin" element={<Suspense fallback={null}><AdminApp /></Suspense>}>
          <Route index element={<Suspense fallback={null}><AdminDashboard /></Suspense>} />
          <Route path="users" element={<Suspense fallback={null}><UserList /></Suspense>} />
          <Route path="users/:id" element={<Suspense fallback={null}><UserDetail /></Suspense>} />
          <Route path="projects" element={<Suspense fallback={null}><ProjectList /></Suspense>} />
          <Route path="projects/:id" element={<Suspense fallback={null}><ProjectDetail /></Suspense>} />
          <Route path="operations" element={<Suspense fallback={null}><OperationsPage /></Suspense>} />
          <Route path="executions/:id" element={<Suspense fallback={null}><ExecutionDetail /></Suspense>} />
          <Route path="finance" element={<Suspense fallback={null}><FinancePage /></Suspense>} />
          <Route path="agents" element={<Suspense fallback={null}><AgentList /></Suspense>} />
          <Route path="tickets" element={<Suspense fallback={null}><TicketList /></Suspense>} />
        </Route>
      </Routes>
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
      <AppProvider>
        <AppContent />
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
