import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  getExecutionArtifacts,
  getRoundPatch,
  type ExecutionArtifactListItem,
} from "@/api/execution";
import { getProjectTeam } from "@/api/project";
import type { TeamMember, MemberStatus } from "@/api/types";
import { useLifecycleStore } from "../../../store/lifecycleStore";
import { parsePatch, type PatchFile } from "./patchParser";
import SubpageChrome from "./SubpageChrome";
import styles from "./WorktreePage.module.css";

/** Status dot color, matching the real TeamMember.status values (no fake/placeholder colors). */
const STATUS_COLOR: Record<MemberStatus, string> = {
  Working: "#0da5aa",
  Complete: "#14c9c9",
  Error: "#e32019",
  Await: "#9cacc9",
};

/** Same visual treatment as FilesPage's ChangeBadge — new/modified pill, nothing for empty/deleted. */
function ChangeBadge({ changeType }: { changeType: ExecutionArtifactListItem["change_type"] }) {
  if (changeType === "added") {
    return <span className={`${styles.badge} ${styles.badgeAdded}`}>新增</span>;
  }
  if (changeType === "modified") {
    return <span className={`${styles.badge} ${styles.badgeModified}`}>修改</span>;
  }
  return null;
}

/** WorktreePage - git-diff style view of a round's changed files, with an agent roster sidebar. */
export default function WorktreePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { lifecycle } = useLifecycleStore();
  const [artifacts, setArtifacts] = useState<ExecutionArtifactListItem[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [patchFiles, setPatchFiles] = useState<PatchFile[]>([]);
  const [hasPatch, setHasPatch] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  useEffect(() => {
    if (!lifecycle && projectId) {
      void useLifecycleStore.load(projectId);
    }
  }, [lifecycle, projectId]);

  const roundId = lifecycle?.round?.id;
  const executing = lifecycle?.stage === "execute";
  const [live, setLive] = useState(false);

  const refresh = useCallback(() => {
    if (!roundId) return;
    void getExecutionArtifacts(roundId).then(setArtifacts);
    getRoundPatch(roundId)
      .then((res) => {
        setPatchFiles(parsePatch(res.patch));
        setHasPatch(true);
        setLive(res.live === true);
      })
      .catch(() => {
        setPatchFiles([]);
        setHasPatch(false);
        setLive(false);
      });
  }, [roundId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // While the round is executing, the container overwrites a live patch
  // snapshot roughly every 30s — poll to pick it up (and to flip from
  // live to final once the round completes).
  useEffect(() => {
    if (!executing) return;
    const timer = setInterval(refresh, 45_000);
    return () => clearInterval(timer);
  }, [executing, refresh]);

  useEffect(() => {
    if (!projectId) return;
    void getProjectTeam(Number(projectId)).then(setTeam);
  }, [projectId]);

  const sortedArtifacts = useMemo(
    () => [...artifacts].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    [artifacts],
  );

  const selectedPatch = useMemo(
    () => patchFiles.find((f) => f.file === selectedFile) ?? null,
    [patchFiles, selectedFile],
  );

  // Mid-round there are no ExecutionArtifact rows yet (they land at round
  // end) — fall back to a file list derived from the live patch itself.
  const patchDerivedRows = useMemo(() => {
    if (sortedArtifacts.length > 0) return [];
    return patchFiles.map((f) => {
      let additions = 0;
      let deletions = 0;
      for (const hunk of f.hunks) {
        for (const line of hunk.lines) {
          if (line.kind === "add") additions += 1;
          else if (line.kind === "del") deletions += 1;
        }
      }
      return { file: f.file, additions, deletions };
    });
  }, [sortedArtifacts, patchFiles]);

  return (
    <SubpageChrome
      title="工作树"
      right={live ? <span className={styles.liveBadge}>实时同步中</span> : undefined}
    >
      <div className={styles.layout}>
        <div className={styles.roster}>
          {team.map((member) => (
            <div key={member.id} className={styles.rosterItem}>
              <span className={styles.dot} style={{ background: STATUS_COLOR[member.status] }} />
              <span className={styles.rosterName}>{member.agent.name}</span>
            </div>
          ))}
          {team.length === 0 && <div className={styles.rosterEmpty}>暂无花名册数据</div>}
        </div>
        <div className={styles.main}>
          <div className={styles.fileList}>
            {sortedArtifacts.length === 0 && patchDerivedRows.length === 0 && (
              <div className={styles.empty}>
                {executing
                  ? "工作树实时同步中,首个快照约 1 分钟内出现"
                  : "暂无文件"}
              </div>
            )}
            {patchDerivedRows.map((row) => (
              <div
                key={row.file}
                role="button"
                tabIndex={0}
                data-testid="worktree-file-row"
                className={`${styles.fileRow} ${
                  selectedFile === row.file ? styles.fileRowActive : ""
                }`}
                onClick={() => setSelectedFile(row.file)}
              >
                <span className={styles.filePath}>{row.file}</span>
                {row.additions > 0 && <span className={styles.additions}>+{row.additions}</span>}
                {row.deletions > 0 && <span className={styles.deletions}>-{row.deletions}</span>}
              </div>
            ))}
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
                <ChangeBadge changeType={artifact.change_type} />
                {typeof artifact.additions === "number" && artifact.additions > 0 && (
                  <span className={styles.additions}>+{artifact.additions}</span>
                )}
                {typeof artifact.deletions === "number" && artifact.deletions > 0 && (
                  <span className={styles.deletions}>-{artifact.deletions}</span>
                )}
                {artifact.author_agent_name && (
                  <span className={styles.author}>{artifact.author_agent_name}</span>
                )}
              </div>
            ))}
          </div>
          <div className={styles.diffView}>
            {!hasPatch && (
              <div className={styles.noPatch}>
                {executing
                  ? "等待首个工作树快照,团队提交代码后自动出现"
                  : "该轮次无 diff 数据(旧版本执行)"}
              </div>
            )}
            {hasPatch && !selectedPatch && (
              <div className={styles.noPatch}>选择一个文件查看变更</div>
            )}
            {hasPatch && selectedPatch && selectedPatch.hunks.length === 0 && (
              <div className={styles.noPatch}>该文件无行级变更(重命名或二进制)</div>
            )}
            {hasPatch && selectedPatch && selectedPatch.hunks.length > 0 && (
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
