import { lazy, Suspense, useEffect, useState } from "react";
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
  // User re-opened clarify from a delivered project to iterate further; cleared
  // automatically once a new round fires (stage flips back to "execute").
  const [forceClarify, setForceClarify] = useState(false);
  const [seenStage, setSeenStage] = useState(lifecycle?.stage);

  useEffect(() => {
    if (projectId) void useLifecycleStore.load(projectId);
    return () => useLifecycleStore.reset();
  }, [projectId]);

  // Render-phase reset (React's documented alternative to a reset effect):
  // when a new round fires and the stage flips back to "execute", drop the
  // forced-clarify override so ExecuteStage takes over.
  if (lifecycle && lifecycle.stage !== seenStage) {
    setSeenStage(lifecycle.stage);
    if (lifecycle.stage === "execute" && forceClarify) setForceClarify(false);
  }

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

  const onContinue =
    lifecycle.conversationId != null ? () => setForceClarify(true) : null;

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.logo}>ONES</span>
        <LifecycleBar
          stage={
            forceClarify && lifecycle.conversationId != null
              ? "clarify"
              : lifecycle.stage
          }
        />
        <span className={styles.avatar} />
      </header>
      <Suspense fallback={<div className={styles.suspenseFallback}>…</div>}>
        {forceClarify && lifecycle.conversationId != null ? (
          <ClarifyStage
            projectId={lifecycle.projectId}
            conversationId={lifecycle.conversationId}
          />
        ) : lifecycle.stage === "execute" && lifecycle.round ? (
          <ExecuteStage
            roundId={lifecycle.round.id}
            projectId={lifecycle.projectId}
            etaSeconds={lifecycle.etaSeconds ?? null}
            roundNumber={lifecycle.round.roundNumber}
          />
        ) : lifecycle.stage === "accept" && lifecycle.round ? (
          <DeliverStage
            roundId={lifecycle.round.id}
            projectId={lifecycle.projectId}
            mode="accept"
            previewUrl={lifecycle.previewUrl}
            artifactType={lifecycle.artifactType}
            onContinue={onContinue}
          />
        ) : lifecycle.stage === "deliver" && lifecycle.round ? (
          <DeliverStage
            roundId={lifecycle.round.id}
            projectId={lifecycle.projectId}
            mode="deliver"
            previewUrl={lifecycle.previewUrl}
            artifactType={lifecycle.artifactType}
            onContinue={onContinue}
          />
        ) : lifecycle.stage === "deliver" ? (
          <DeliverFallback previewUrl={lifecycle.previewUrl} onContinue={onContinue} />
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

function DeliverFallback({
  previewUrl,
  onContinue,
}: {
  previewUrl: string | null;
  onContinue?: (() => void) | null;
}) {
  return (
    <div className={styles.placeholder}>
      <div>项目已交付</div>
      {previewUrl && (
        <a href={previewUrl} target="_blank" rel="noopener noreferrer">
          访问成品 ↗
        </a>
      )}
      {onContinue && (
        <button type="button" onClick={onContinue} className={styles.continueBtn}>
          继续迭代
        </button>
      )}
    </div>
  );
}
