import { lazy, Suspense, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useLifecycleStore } from "./store/lifecycleStore";
import { LifecycleBar } from "./LifecycleBar";

const ExecuteStage = lazy(() => import("./stages/execute/ExecuteStage"));

export default function ProjectShell() {
  const { projectId } = useParams<{ projectId: string }>();
  const { lifecycle, loading, error } = useLifecycleStore();

  useEffect(() => {
    if (projectId) void useLifecycleStore.load(projectId);
    return () => useLifecycleStore.reset();
  }, [projectId]);

  if (error && !loading) {
    return (
      <div style={{ padding: 80, color: "#676d8d" }}>
        <div>{error}</div>
        <button
          type="button"
          onClick={() => projectId && void useLifecycleStore.load(projectId)}
          style={{
            marginTop: 16, padding: "8px 20px", borderRadius: 6,
            border: "1px solid #0da5aa", color: "#0da5aa", background: "#fff",
            cursor: "pointer", fontSize: 14,
          }}
        >
          重试
        </button>
      </div>
    );
  }

  if (loading || !lifecycle) {
    return <div style={{ padding: 80, color: "#676d8d" }}>加载中…</div>;
  }

  return (
    <div style={{ minHeight: "100vh", background: "#fff" }}>
      <header
        style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "16px 40px", borderBottom: "1px solid #f0f0f4",
        }}
      >
        <span style={{ fontSize: 20, fontWeight: 500, color: "#212536" }}>ONES</span>
        <LifecycleBar stage={lifecycle.stage} />
        <span />
      </header>
      <Suspense fallback={<div style={{ padding: 80 }}>…</div>}>
        {lifecycle.stage === "execute" && lifecycle.round ? (
          <ExecuteStage roundId={lifecycle.round.id} projectId={lifecycle.projectId} />
        ) : lifecycle.stage === "accept" && lifecycle.round ? (
          <StagePlaceholder text="验收报告" to={`/desk/${lifecycle.round.id}`} />
        ) : lifecycle.stage === "deliver" ? (
          <StagePlaceholder text="查看交付" to={`/delivery?projectId=${lifecycle.projectId}`} />
        ) : (
          <StagePlaceholder text="回到对话继续澄清" to="/" />
        )}
      </Suspense>
    </div>
  );
}

function StagePlaceholder({ text, to }: { text: string; to: string }) {
  return (
    <div style={{ padding: 80 }}>
      <Link to={to} style={{ color: "#0da5aa", fontSize: 15 }}>
        {text} →
      </Link>
    </div>
  );
}
