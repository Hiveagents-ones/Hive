export interface DirTreeEntry {
  name: string;
  count: number;
  prefix: string;
}

/**
 * Build the first-level directory tree used by the artifacts sidebar.
 *
 * Aggregates artifacts by the segment before the first "/" in `file_path`.
 * Files with no "/" (root-level files) are counted only in the leading
 * "全部文件" entry, not as their own directory row. Directories keep the
 * order in which they were first encountered.
 *
 * @param artifacts List of artifacts (only `file_path` is read).
 * @returns Directory entries, starting with a synthetic "全部文件" row
 *   whose `count` is the total number of artifacts and `prefix` is "".
 */
export function buildDirTree(artifacts: { file_path: string }[]): DirTreeEntry[] {
  const order: string[] = [];
  const counts = new Map<string, number>();

  for (const artifact of artifacts) {
    const slashIndex = artifact.file_path.indexOf("/");
    if (slashIndex === -1) continue;
    const dir = artifact.file_path.slice(0, slashIndex);
    if (!counts.has(dir)) {
      counts.set(dir, 0);
      order.push(dir);
    }
    counts.set(dir, (counts.get(dir) ?? 0) + 1);
  }

  return [
    { name: "全部文件", count: artifacts.length, prefix: "" },
    ...order.map((dir) => ({ name: dir, count: counts.get(dir) ?? 0, prefix: dir })),
  ];
}
