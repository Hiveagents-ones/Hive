import { useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getLatestExecutionRound } from "@/api/execution";

/**
 * Resolves ``/workSpace/project/:projectId`` to the project's latest
 * execution round, then ``replace``s the URL with ``/workSpace/:roundId``.
 *
 * Used by entry points that only know the project id (history list,
 * sidebar) — keeps the canonical workspace URL roundId-keyed so refresh
 * and bookmarking work.
 */
const WorkSpaceProjectResolver = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!projectId) return;
    (async () => {
      try {
        const round = await getLatestExecutionRound(Number(projectId));
        if (round) {
          navigate(`/workSpace/${round.id}`, { replace: true });
        } else {
          navigate("/", { replace: true });
        }
      } catch (err) {
        console.error("[WorkSpaceProjectResolver] resolve failed", err);
        navigate("/", { replace: true });
      }
    })();
  }, [projectId, navigate]);

  return (
    <div style={{ padding: 40, textAlign: "center", color: "#666" }}>
      正在定位项目最新执行...
    </div>
  );
};

export default WorkSpaceProjectResolver;
