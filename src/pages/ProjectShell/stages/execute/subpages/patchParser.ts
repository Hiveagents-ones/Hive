export type PatchLineKind = "add" | "del" | "ctx";

export interface PatchLine {
  kind: PatchLineKind;
  text: string;
}

export interface PatchHunk {
  header: string;
  lines: PatchLine[];
}

export interface PatchFile {
  file: string;
  hunks: PatchHunk[];
}

/**
 * Parse a unified git diff (multi-file, multi-hunk) into structured file/hunk/line records.
 *
 * Recognizes `diff --git`, `---`/`+++`, and `@@` hunk headers. Any parsing failure
 * (unexpected input, exception) results in an empty array rather than a throw, so
 * callers can render a graceful "no diff data" fallback.
 *
 * Files that appear in the patch but carry no `@@` hunks (pure renames, mode
 * changes, or binary-only diffs) are still returned, with an empty `hunks`
 * array — callers should render a "no line-level changes" message for these
 * rather than silently omitting the file from the list.
 *
 * Args:
 *     patch (`string`):
 *         The raw unified diff text.
 *
 * Returns:
 *     `PatchFile[]`:
 *         Parsed files with their hunks and classified lines. Empty array on failure.
 */
export function parsePatch(patch: string): PatchFile[] {
  try {
    if (!patch || typeof patch !== "string") return [];

    const lines = patch.split("\n");
    const files: PatchFile[] = [];
    let currentFile: PatchFile | null = null;
    let currentHunk: PatchHunk | null = null;

    for (const line of lines) {
      if (line.startsWith("diff --git")) {
        const match = line.match(/diff --git a\/(.+?) b\/(.+)$/);
        const filePath = match ? match[2] : line.replace(/^diff --git /, "");
        currentFile = { file: filePath, hunks: [] };
        currentHunk = null;
        files.push(currentFile);
        continue;
      }

      if (line.startsWith("--- ") || line.startsWith("+++ ")) {
        // File path headers; the definitive file name comes from `diff --git`
        // when present, otherwise fall back to the `+++`/`---` path.
        if (!currentFile) {
          const raw = line.slice(4).trim();
          const cleaned = raw.replace(/^[ab]\//, "");
          if (cleaned && cleaned !== "/dev/null") {
            currentFile = { file: cleaned, hunks: [] };
            files.push(currentFile);
          }
        }
        continue;
      }

      if (line.startsWith("@@")) {
        if (!currentFile) {
          currentFile = { file: "(unknown)", hunks: [] };
          files.push(currentFile);
        }
        currentHunk = { header: line, lines: [] };
        currentFile.hunks.push(currentHunk);
        continue;
      }

      if (!currentHunk) continue;

      if (line.startsWith("+")) {
        currentHunk.lines.push({ kind: "add", text: line.slice(1) });
      } else if (line.startsWith("-")) {
        currentHunk.lines.push({ kind: "del", text: line.slice(1) });
      } else if (line.startsWith(" ")) {
        currentHunk.lines.push({ kind: "ctx", text: line.slice(1) });
      } else if (line.startsWith("\\")) {
        // "\ No newline at end of file" - ignore
        continue;
      }
      // Any other line (including trailing blank lines from a final
      // newline) is ignored rather than treated as diff content.
    }

    // Keep files with no hunks (rename/binary-only diff blocks) instead of
    // silently dropping them — see doc comment above.
    return files;
  } catch {
    return [];
  }
}
