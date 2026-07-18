import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  getExecutionArtifacts,
  getAgentDecisions,
  getRoundPatch,
  type ExecutionArtifact,
  type AgentSelectionDecision,
} from "@/api/execution";
import { useLifecycleStore } from "../../../store/lifecycleStore";
import { parsePatch, type PatchFile } from "./patchParser";
import SubpageChrome from "./SubpageChrome";
import styles from "./WorktreePage.module.css";

/** WorktreePage - git-diff style view of a round's changed files, with an agent roster sidebar. */
export default function WorktreePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { lifecycle } = useLifecycleStore();
  const [artifacts, setArtifacts] = useState<ExecutionArtifact[]>([]);
  const [agents, setAgents] = useState<AgentSelectionDecision[]>([]);
  const [patchFiles, setPatchFiles] = useState<PatchFile[]>([]);
  const [hasPatch, setHasPatch] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  useEffect(() => {
    if (!lifecycle && projectId) {
      void useLifecycleStore.load(projectId);
    }
  }, [lifecycle, projectId]);

  const roundId = lifecycle?.round?.id;

  useEffect(() => {
    if (!roundId) return;
    void getExecutionArtifacts(roundId).then(setArtifacts);
    void getAgentDecisions(roundId).then(setAgents);
    getRoundPatch(roundId)
      .then((res) => {
        setPatchFiles(parsePatch(res.patch));
        setHasPatch(true);
      })
      .catch(() => {
        setPatchFiles([]);
        setHasPatch(false);
      });
  }, [roundId]);

  const sortedArtifacts = useMemo(
    () => [...artifacts].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    [artifacts],
  );

  const selectedPatch = useMemo(
    () => patchFiles.find((f) => f.file === selectedFile) ?? null,
    [patchFiles, selectedFile],
  );

  return (
    <SubpageChrome title="工作树">
      <div className={styles.layout}>
        <div className={styles.roster}>
          {agents.map((agent) => (
            <div key={agent.id} className={styles.rosterItem}>
              <span className={styles.dot} />
              <span className={styles.rosterName}>{agent.agentName}</span>
            </div>
          ))}
          {agents.length === 0 && <div className={styles.rosterEmpty}>暂无花名册数据</div>}
        </div>
        <div className={styles.main}>
          <div className={styles.fileList}>
            {sortedArtifacts.length === 0 && <div className={styles.empty}>暂无文件</div>}
            {sortedArtifacts.map((artifact) => (
              <div
                key={artifact.id}
                role="button"
                tabIndex={0}
                data-testid="worktree-file-row"
                className={`${styles.fileRow} ${
                  selectedFile === artifact.file_path ? styles.fileRowActive : ""
                }`}
                onClick={() => setSelectedFile(artifact.file_path)}
              >
                <span className={styles.filePath}>{artifact.file_path}</span>
                {typeof artifact.additions === "number" && artifact.additions > 0 && (
                  <span className={styles.additions}>+{artifact.additions}</span>
                )}
                {typeof artifact.deletions === "number" && artifact.deletions > 0 && (
                  <span className={styles.deletions}>-{artifact.deletions}</span>
                )}
                {artifact.generated_by_agent_name && (
                  <span className={styles.author}>{artifact.generated_by_agent_name}</span>
                )}
              </div>
            ))}
          </div>
          <div className={styles.diffView}>
            {!hasPatch && (
              <div className={styles.noPatch}>该轮次无 diff 数据(旧版本执行)</div>
            )}
            {hasPatch && !selectedPatch && (
              <div className={styles.noPatch}>选择一个文件查看变更</div>
            )}
            {hasPatch && selectedPatch && (
              <div className={styles.diffScroll}>
                {selectedPatch.hunks.map((hunk, hunkIdx) => (
                  <div key={`${hunk.header}-${hunkIdx}`} className={styles.hunk}>
                    <div className={styles.hunkHeader}>{hunk.header}</div>
                    {hunk.lines.map((line, lineIdx) => (
                      <div
                        key={lineIdx}
                        className={`${styles.diffLine} ${
                          line.kind === "add"
                            ? styles.lineAdd
                            : line.kind === "del"
                              ? styles.lineDel
                              : ""
                        }`}
                      >
                        {line.kind === "add" ? "+" : line.kind === "del" ? "-" : " "}
                        {line.text}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </SubpageChrome>
  );
}
