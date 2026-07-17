import { lazy, Suspense, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useLifecycleStore } from "./store/lifecycleStore";
import { LifecycleBar } from "./LifecycleBar";
import styles from "./ProjectShell.module.css";

const ExecuteStage = lazy(() => import("./stages/execute/ExecuteStage"));
const ClarifyStage = lazy(() => import("./stages/clarify/ClarifyStage"));
const DeliverStage = lazy(() => import("./stages/deliver/DeliverStage"));

export default function ProjectShell() {
  const { projectId } = useParams<{ projectId: string }>();
  const { lifecycle, loading, error } = useLifecycleStore();

  useEffect(() => {
    if (projectId) void useLifecycleStore.load(projectId);
    return () => useLifecycleStore.reset();
  }, [projectId]);

  if (error && !loading) {
    return (
      <div className={styles.error}>
        <div>{error}</div>
        <button
          type="button"
          onClick={() => projectId && void useLifecycleStore.load(projectId)}
          className={styles.retryBtn}
        >
          重试
        </button>
      </div>
    );
  }

  if (loading || !lifecycle) {
    return <div className={styles.loading}>加载中…</div>;
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.logo}>ONES</span>
        <LifecycleBar stage={lifecycle.stage} />
        <span className={styles.avatar} />
      </header>
      <Suspense fallback={<div className={styles.suspenseFallback}>…</div>}>
        {lifecycle.stage === "execute" && lifecycle.round ? (
          <ExecuteStage
            roundId={lifecycle.round.id}
            projectId={lifecycle.projectId}
            etaSeconds={lifecycle.etaSeconds ?? null}
          />
        ) : lifecycle.stage === "accept" && lifecycle.round ? (
          <DeliverStage
            roundId={lifecycle.round.id}
            projectId={lifecycle.projectId}
            mode="accept"
            previewUrl={lifecycle.previewUrl}
          />
        ) : lifecycle.stage === "deliver" && lifecycle.round ? (
          <DeliverStage
            roundId={lifecycle.round.id}
            projectId={lifecycle.projectId}
            mode="deliver"
            previewUrl={lifecycle.previewUrl}
          />
        ) : lifecycle.stage === "deliver" ? (
          <DeliverFallback previewUrl={lifecycle.previewUrl} />
        ) : lifecycle.stage === "clarify" && lifecycle.conversationId != null ? (
          <ClarifyStage
            projectId={lifecycle.projectId}
            conversationId={lifecycle.conversationId}
          />
        ) : (
          <StagePlaceholder text="回到对话继续澄清" to="/" />
        )}
      </Suspense>
    </div>
  );
}

function StagePlaceholder({ text, to }: { text: string; to: string }) {
  return (
    <div className={styles.placeholder}>
      <Link to={to}>
        {text} →
      </Link>
    </div>
  );
}

function DeliverFallback({ previewUrl }: { previewUrl: string | null }) {
  return (
    <div className={styles.placeholder}>
      <div>项目已交付</div>
      {previewUrl && (
        <a href={previewUrl} target="_blank" rel="noopener noreferrer">
          访问成品 ↗
        </a>
      )}
    </div>
  );
}
