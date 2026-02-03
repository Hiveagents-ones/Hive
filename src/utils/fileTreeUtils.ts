/**
 * File Tree Utilities
 *
 * Shared functions for converting API data to antd TreeDataNode format.
 * Used by both Work.tsx (Monitoring page) and Delivery.tsx.
 */

import type { TreeDataNode } from "antd";
import type {
  Folder,
  File as ApiFile,
  ArtifactFolder,
  ArtifactFile,
} from "@/api/types";
import type { ExecutionArtifact, ArtifactEvent } from "@/api/execution";

/**
 * Convert API file tree to antd TreeDataNode format
 *
 * @param folders - Folder list from fileApi.getFileTree
 * @param rootFiles - Root-level files
 * @param artifactFolders - Optional artifact folders (from ExecutionArtifact)
 * @param artifactFiles - Optional artifact files (from ExecutionArtifact)
 * @returns TreeDataNode array for antd DirectoryTree
 */
export function convertToTreeData(
  folders: Folder[],
  rootFiles: ApiFile[],
  artifactFolders?: ArtifactFolder[],
  artifactFiles?: ArtifactFile[]
): TreeDataNode[] {
  const result: TreeDataNode[] = [];

  // Process folders (from File/Folder model)
  folders.forEach((folder) => {
    const folderNode: TreeDataNode = {
      title: folder.name,
      key: `folder-${folder.id}`,
      children: [],
    };

    // Add child folders recursively
    if (folder.children && folder.children.length > 0) {
      const childNodes = convertToTreeData(folder.children, []);
      folderNode.children = [...(folderNode.children || []), ...childNodes];
    }

    // Add files inside folder
    if (folder.files && folder.files.length > 0) {
      folder.files.forEach((file) => {
        (folderNode.children as TreeDataNode[]).push({
          title: file.name,
          key: `file-${file.id}`,
          isLeaf: true,
        });
      });
    }

    result.push(folderNode);
  });

  // Add root-level files (from File model)
  rootFiles.forEach((file) => {
    result.push({
      title: file.name,
      key: `file-${file.id}`,
      isLeaf: true,
    });
  });

  // Process artifact folders (from ExecutionArtifact)
  if (artifactFolders && artifactFolders.length > 0) {
    artifactFolders.forEach((folder) => {
      const folderNode: TreeDataNode = {
        title: folder.name,
        key: `artifact-folder-${folder.name}`,
        children: folder.files.map((file) => ({
          title: file.name,
          key: `artifact-${file.id}`,
          isLeaf: true,
        })),
      };
      result.push(folderNode);
    });
  }

  // Add artifact root-level files (from ExecutionArtifact)
  if (artifactFiles && artifactFiles.length > 0) {
    artifactFiles.forEach((file) => {
      result.push({
        title: file.name,
        key: `artifact-${file.id}`,
        isLeaf: true,
      });
    });
  }

  return result;
}

/**
 * Convert ExecutionArtifact array to nested tree structure
 *
 * Uses Map-based structure for correct nested folder handling.
 *
 * @param artifacts - ExecutionArtifact array from getExecutionArtifacts API
 * @returns TreeDataNode array for antd DirectoryTree
 */
export function convertArtifactsToTreeData(
  artifacts: ExecutionArtifact[]
): TreeDataNode[] {
  // Use Map to build nested folder structure
  interface FolderNode {
    name: string;
    children: Map<string, FolderNode>;
    files: ExecutionArtifact[];
  }

  const root: FolderNode = {
    name: "",
    children: new Map(),
    files: [],
  };

  // Traverse all files and build nested structure
  artifacts.forEach((artifact) => {
    const pathParts = artifact.file_path.split("/").filter(Boolean);
    if (pathParts.length === 0) return;

    if (pathParts.length === 1) {
      // Root-level file
      root.files.push(artifact);
    } else {
      // Has directory structure, recursively create folders
      let currentFolder = root;
      const folderParts = pathParts.slice(0, -1); // All parts except the last one (file name)

      folderParts.forEach((folderName) => {
        if (!currentFolder.children.has(folderName)) {
          currentFolder.children.set(folderName, {
            name: folderName,
            children: new Map(),
            files: [],
          });
        }
        currentFolder = currentFolder.children.get(folderName)!;
      });

      // Add file to the deepest folder
      currentFolder.files.push(artifact);
    }
  });

  // Recursively convert to TreeDataNode format
  function folderToTreeNode(
    folder: FolderNode,
    parentPath: string
  ): TreeDataNode[] {
    const result: TreeDataNode[] = [];
    const currentPath = parentPath
      ? `${parentPath}/${folder.name}`
      : folder.name;

    // First add child folders
    folder.children.forEach((childFolder, folderName) => {
      const childPath = currentPath ? `${currentPath}/${folderName}` : folderName;
      const childNodes = folderToTreeNode(childFolder, currentPath);

      // If child folder has content, create folder node
      if (childNodes.length > 0 || childFolder.files.length > 0) {
        const folderNode: TreeDataNode = {
          title: folderName,
          key: `folder-${childPath}`,
          children: [
            ...childNodes,
            ...childFolder.files.map((file) => ({
              title: file.file_name,
              key: `artifact-${file.id}`,
              isLeaf: true,
            })),
          ],
        };
        result.push(folderNode);
      }
    });

    return result;
  }

  // Convert from root node
  const treeData: TreeDataNode[] = [];

  // Add root-level folders
  root.children.forEach((childFolder, folderName) => {
    const childNodes = folderToTreeNode(childFolder, "");
    const folderFiles = childFolder.files.map((file) => ({
      title: file.file_name,
      key: `artifact-${file.id}`,
      isLeaf: true,
    }));

    if (childNodes.length > 0 || folderFiles.length > 0) {
      treeData.push({
        title: folderName,
        key: `folder-${folderName}`,
        children: [...childNodes, ...folderFiles],
      });
    }
  });

  // Add root-level files
  root.files.forEach((artifact) => {
    treeData.push({
      title: artifact.file_name,
      key: `artifact-${artifact.id}`,
      isLeaf: true,
    });
  });

  return treeData;
}

/**
 * Get thumbnail URL for an ExecutionArtifact
 *
 * @param artifact - ExecutionArtifact object
 * @returns Thumbnail URL (image URL for images, SVG data URL for other file types)
 */
export function getArtifactThumbnail(artifact: ExecutionArtifact): string {
  const ext = artifact.file_name.split(".").pop()?.toLowerCase() || "";

  // Image files: if has download_url, use it as preview
  const imageExtensions = ["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico"];
  if (imageExtensions.includes(ext) && artifact.download_url) {
    return artifact.download_url;
  }

  // Other file types use SVG data URL icons
  return getFileTypeIcon(ext);
}

/**
 * Get thumbnail URL for SSE ArtifactEvent (real-time streaming files)
 *
 * @param fileName - File name from ArtifactEvent
 * @returns SVG data URL for the file type icon
 */
export function getSseArtifactThumbnail(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  return getFileTypeIcon(ext);
}

/**
 * Convert SSE ArtifactEvent array to tree structure
 *
 * @param artifacts - ArtifactEvent array from SSE stream
 * @returns TreeDataNode array for antd DirectoryTree
 */
export function convertSseArtifactsToTreeData(
  artifacts: ArtifactEvent[]
): TreeDataNode[] {
  // Use Map to build nested folder structure
  interface FolderNode {
    name: string;
    children: Map<string, FolderNode>;
    files: ArtifactEvent[];
  }

  const root: FolderNode = {
    name: "",
    children: new Map(),
    files: [],
  };

  // Traverse all files and build nested structure
  artifacts.forEach((artifact) => {
    const pathParts = artifact.filePath.split("/").filter(Boolean);
    if (pathParts.length === 0) return;

    if (pathParts.length === 1) {
      // Root-level file
      root.files.push(artifact);
    } else {
      // Has directory structure
      let currentFolder = root;
      const folderParts = pathParts.slice(0, -1);

      folderParts.forEach((folderName) => {
        if (!currentFolder.children.has(folderName)) {
          currentFolder.children.set(folderName, {
            name: folderName,
            children: new Map(),
            files: [],
          });
        }
        currentFolder = currentFolder.children.get(folderName)!;
      });

      currentFolder.files.push(artifact);
    }
  });

  // Recursively convert to TreeDataNode format
  function folderToTreeNode(
    folder: FolderNode,
    parentPath: string
  ): TreeDataNode[] {
    const result: TreeDataNode[] = [];
    const currentPath = parentPath
      ? `${parentPath}/${folder.name}`
      : folder.name;

    folder.children.forEach((childFolder, folderName) => {
      const childPath = currentPath ? `${currentPath}/${folderName}` : folderName;
      const childNodes = folderToTreeNode(childFolder, currentPath);

      if (childNodes.length > 0 || childFolder.files.length > 0) {
        const folderNode: TreeDataNode = {
          title: folderName,
          key: `sse-folder-${childPath}`,
          children: [
            ...childNodes,
            ...childFolder.files.map((file, index) => ({
              title: `${file.fileName} (by ${file.generatedBy})`,
              key: `sse-file-${childPath}-${index}`,
              isLeaf: true,
            })),
          ],
        };
        result.push(folderNode);
      }
    });

    return result;
  }

  const treeData: TreeDataNode[] = [];

  // Add root-level folders
  root.children.forEach((childFolder, folderName) => {
    const childNodes = folderToTreeNode(childFolder, "");
    const folderFiles = childFolder.files.map((file, index) => ({
      title: `${file.fileName} (by ${file.generatedBy})`,
      key: `sse-file-${folderName}-${index}`,
      isLeaf: true,
    }));

    if (childNodes.length > 0 || folderFiles.length > 0) {
      treeData.push({
        title: folderName,
        key: `sse-folder-${folderName}`,
        children: [...childNodes, ...folderFiles],
      });
    }
  });

  // Add root-level files
  root.files.forEach((artifact, index) => {
    treeData.push({
      title: `${artifact.fileName} (by ${artifact.generatedBy})`,
      key: `sse-file-root-${index}`,
      isLeaf: true,
    });
  });

  return treeData;
}

/**
 * Get SVG data URL icon for file extension
 *
 * @param ext - File extension (lowercase, without dot)
 * @returns SVG data URL
 */
function getFileTypeIcon(ext: string): string {
  const fileTypeIcons: Record<string, string> = {
    // Code files - blue code icons
    py: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%233776ab'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='white' text-anchor='middle'%3EPY%3C/text%3E%3C/svg%3E",
    js: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23f7df1e'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='%23323330' text-anchor='middle'%3EJS%3C/text%3E%3C/svg%3E",
    ts: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%233178c6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='20' fill='white' text-anchor='middle'%3ETS%3C/text%3E%3C/svg%3E",
    tsx: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2361dafb'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='%23282c34' text-anchor='middle'%3ETSX%3C/text%3E%3C/svg%3E",
    jsx: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2361dafb'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='%23282c34' text-anchor='middle'%3EJSX%3C/text%3E%3C/svg%3E",
    html: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23e34f26'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='white' text-anchor='middle'%3EHTML%3C/text%3E%3C/svg%3E",
    css: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%231572b6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3ECSS%3C/text%3E%3C/svg%3E",
    json: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23292929'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='%23f5f5f5' text-anchor='middle'%3EJSON%3C/text%3E%3C/svg%3E",
    md: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23083fa1'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='18' fill='white' text-anchor='middle'%3EMD%3C/text%3E%3C/svg%3E",
    // Document files
    pdf: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23ff0000'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EPDF%3C/text%3E%3C/svg%3E",
    doc: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%232b579a'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EDOC%3C/text%3E%3C/svg%3E",
    docx: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%232b579a'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='14' fill='white' text-anchor='middle'%3EDOCX%3C/text%3E%3C/svg%3E",
    txt: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%236c757d'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3ETXT%3C/text%3E%3C/svg%3E",
  };

  // Return the icon for the extension, or default file icon
  return (
    fileTypeIcons[ext] ||
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2395a5a6'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='16' fill='white' text-anchor='middle'%3EFILE%3C/text%3E%3C/svg%3E"
  );
}
