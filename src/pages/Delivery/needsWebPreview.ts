import type { ProjectListItem, Project } from "@/api";

/**
 * Mirror of backend `execution._preview_guard.project_needs_web_preview`.
 *
 * Returns false only when the project is *known* to be a non-web
 * deliverable (pure document, or static-only script). All other cases —
 * including missing fields (~57% of historical projects) — return true,
 * so latent web projects whose AA failed to classify them are not
 * mis-rejected.
 */
export function projectNeedsWebPreview(
  project: Pick<ProjectListItem | Project, "artifactType" | "deploymentTopology"> | null | undefined,
): boolean {
  if (!project) return true;
  const at = (project.artifactType || "").trim();
  const topo = (project.deploymentTopology || "").trim();
  if (at === "document") return false;
  if (at === "code" && topo === "static") return false;
  return true;
}
