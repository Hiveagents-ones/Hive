/**
 * File & Folder API Service
 */

import apiClient from "./client";
import type {
  File,
  FileCreate,
  FileType,
  Folder,
  FolderCreate,
  FolderListItem,
  FileTree,
} from "./types";
import { keysToCamelCase, buildQueryString, extractResults } from "./utils";
import type { FileSource } from "./tenant";

// ============ Folder CRUD ============

interface FolderFilters {
  project?: number;
  parent?: number | null;
}

/**
 * Get all folders with optional filters
 */
export async function getFolders(
  filters?: FolderFilters,
): Promise<FolderListItem[]> {
  const queryString = filters
    ? buildQueryString(filters as Record<string, unknown>)
    : "";
  const response = await apiClient.get(`/folders/${queryString}`);
  const results = extractResults<FolderListItem>(response.data);
  return keysToCamelCase<FolderListItem[]>(results);
}

/**
 * Get folder by ID (includes children and files)
 */
export async function getFolder(id: number): Promise<Folder> {
  const response = await apiClient.get(`/folders/${id}/`);
  return keysToCamelCase<Folder>(response.data);
}

/**
 * Create a new folder
 */
export async function createFolder(data: FolderCreate): Promise<Folder> {
  const payload = {
    project: data.projectId || null,
    name: data.name,
    parent: data.parentId || null,
  };
  const response = await apiClient.post("/folders/", payload);
  return keysToCamelCase<Folder>(response.data);
}

/**
 * Update a folder
 */
export async function updateFolder(
  id: number,
  data: Partial<FolderCreate>,
): Promise<Folder> {
  const payload: Record<string, unknown> = {};
  if (data.name !== undefined) payload.name = data.name;
  if (data.parentId !== undefined) payload.parent = data.parentId;

  const response = await apiClient.patch(`/folders/${id}/`, payload);
  return keysToCamelCase<Folder>(response.data);
}

/**
 * Delete a folder
 */
export async function deleteFolder(id: number): Promise<void> {
  await apiClient.delete(`/folders/${id}/`);
}

// ============ File Stats ============

export interface FileStats {
  total: number;
  counts: Partial<Record<FileType, number>>;
}

/**
 * Get file count grouped by file_type
 */
export async function getFileStats(): Promise<FileStats> {
  const response = await apiClient.get("/files/stats/");
  return response.data as FileStats;
}

// ============ File CRUD ============

interface FileFilters {
  project?: number;
  folder?: number | null;
  fileType?: FileType;
  page?: number;
}

/**
 * Get all files with optional filters
 */
export async function getFiles(filters?: FileFilters): Promise<File[]> {
  const queryString = filters
    ? buildQueryString(filters as Record<string, unknown>)
    : "";
  const response = await apiClient.get(`/files/${queryString}`);
  const results = extractResults<File>(response.data);
  return keysToCamelCase<File[]>(results);
}

export async function getPreviewFiles(filters?: FileFilters): Promise<File[]> {
  const queryString = filters
    ? buildQueryString(filters as Record<string, unknown>)
    : "";
  const response = await apiClient.get(`/files/previewable/${queryString}`);
  const results = extractResults<File>(response.data);
  return keysToCamelCase<File[]>(results);
}
/**
 * Get file by ID
 */
export async function getFile(id: number): Promise<File> {
  const response = await apiClient.get(`/files/${id}/`);
  return keysToCamelCase<File>(response.data);
}

/**
 * Create a new file record
 */
export async function createFile(data: FileCreate): Promise<File> {
  const payload = {
    project: data.projectId,
    folder: data.folderId || null,
    name: data.name,
    file_type: data.fileType || "other",
    size: data.size || 0,
    mime_type: data.mimeType || "",
    url: data.url || "",
    thumbnail_url: data.thumbnailUrl || "",
    description: data.description || "",
  };
  const response = await apiClient.post("/files/", payload);
  return keysToCamelCase<File>(response.data);
}

/**
 * Update a file
 */
export async function updateFile(
  id: number,
  data: Partial<FileCreate>,
): Promise<File> {
  const payload: Record<string, unknown> = {};

  if (data.folderId !== undefined) payload.folder = data.folderId;
  if (data.name !== undefined) payload.name = data.name;
  if (data.fileType !== undefined) payload.file_type = data.fileType;
  if (data.size !== undefined) payload.size = data.size;
  if (data.mimeType !== undefined) payload.mime_type = data.mimeType;
  if (data.url !== undefined) payload.url = data.url;
  if (data.thumbnailUrl !== undefined)
    payload.thumbnail_url = data.thumbnailUrl;
  if (data.description !== undefined) payload.description = data.description;

  const response = await apiClient.patch(`/files/${id}/`, payload);
  return keysToCamelCase<File>(response.data);
}

/**
 * Delete a file
 */
export async function deleteFile(id: number): Promise<void> {
  await apiClient.delete(`/files/${id}/`);
}

// ============ File Search ============

export interface FileKeys {
  name: string;
  fileType: FileType;
  source: FileSource;
}

/**
 * Search files by name
 */
export async function searchFiles(
  fileKeys: Record<string, unknown>,
): Promise<File[]> {
  const queryString = fileKeys ? buildQueryString(fileKeys) : "";
  const response = await apiClient.get(`/files/search/${queryString}`);
  const results = extractResults<File>(response.data);
  return keysToCamelCase<File[]>(results);
}

export async function searchPreviewFiles(
  query: string,
  projectId?: number,
): Promise<File[]> {
  const params: Record<string, unknown> = { q: query };
  if (projectId) params.project = projectId;

  const queryString = buildQueryString(params);
  const response = await apiClient.get(
    `/files/search-previewable/${queryString}`,
  );
  const results = extractResults<File>(response.data);
  return keysToCamelCase<File[]>(results);
}
/**
 * Move file to a different folder (or root if folderId is null)
 */
export async function moveFile(
  fileId: number,
  folderId: number | null,
): Promise<File> {
  const response = await apiClient.post(`/files/${fileId}/move/`, {
    folder: folderId,
  });
  return keysToCamelCase<File>(response.data);
}

// ============ File  ============
/**
 * rename file
 */
export async function renameFile(fileId: number, name: string): Promise<File> {
  const response = await apiClient.post(`/files/${fileId}/rename/`, { name });
  return keysToCamelCase<File>(response);
}

// ============ File Tree ============

/**
 * Get complete file tree for a project
 * (Re-exported from project.ts for convenience)
 */
export async function getFileTree(projectId: number): Promise<FileTree> {
  const response = await apiClient.get(`/projects/${projectId}/file-tree/`);
  return keysToCamelCase<FileTree>(response.data);
}

// ============ S3 Upload ============

// Multipart upload threshold (100MB)
const MULTIPART_THRESHOLD = 100 * 1024 * 1024;
// Default part size (10MB)
const MULTIPART_PART_SIZE = 10 * 1024 * 1024;
// Max concurrent part uploads
const MULTIPART_CONCURRENCY = 4;
// Max file size (2GB)
export const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024;

interface MultipartInitResponse {
  fileId: number;
  uploadId: string;
  s3Key: string;
  partCount: number;
  partSize: number;
}

interface MultipartPresignResponse {
  urls: Record<number, string>;
}

interface UploadPart {
  partNumber: number;
  etag: string;
}

export interface PresignedUploadResponse {
  fileId: number;
  uploadUrl: string;
  s3Key: string;
}

/**
 * Get presigned URL for uploading file to S3
 */
export async function getPresignedUploadUrl(
  filename: string,
  contentType: string,
  size: number,
  conversationId?: number,
): Promise<PresignedUploadResponse> {
  const response = await apiClient.post("/files/presigned-upload/", {
    filename,
    content_type: contentType,
    size,
    conversation_id: conversationId,
  });
  return keysToCamelCase<PresignedUploadResponse>(response.data);
}

/**
 * Upload file directly to S3 using presigned URL
 */
export async function uploadToS3(
  uploadUrl: string,
  file: Blob | ArrayBuffer,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener("error", () => {
      reject(new Error("Upload failed"));
    });

    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.send(file);
  });
}

/**
 * Confirm that file upload to S3 has completed
 */
export async function confirmUpload(fileId: number): Promise<File> {
  const response = await apiClient.post(`/files/${fileId}/confirm-upload/`);
  return keysToCamelCase<File>(response.data);
}

// ============ Multipart Upload ============

/**
 * Initialize multipart upload
 */
async function initMultipartUpload(
  filename: string,
  contentType: string,
  size: number,
  conversationId?: number,
): Promise<MultipartInitResponse> {
  const response = await apiClient.post("/files/multipart-upload/init/", {
    filename,
    content_type: contentType,
    size,
    conversation_id: conversationId,
    part_size: MULTIPART_PART_SIZE,
  });
  return keysToCamelCase<MultipartInitResponse>(response.data);
}

/**
 * Get presigned URLs for parts
 */
async function getMultipartPresignedUrls(
  s3Key: string,
  uploadId: string,
  partNumbers: number[],
): Promise<MultipartPresignResponse> {
  const response = await apiClient.post("/files/multipart-upload/presign/", {
    s3_key: s3Key,
    upload_id: uploadId,
    part_numbers: partNumbers,
  });
  return keysToCamelCase<MultipartPresignResponse>(response.data);
}

/**
 * Complete multipart upload
 */
async function completeMultipartUpload(
  fileId: number,
  s3Key: string,
  uploadId: string,
  parts: UploadPart[],
): Promise<File> {
  const response = await apiClient.post("/files/multipart-upload/complete/", {
    file_id: fileId,
    s3_key: s3Key,
    upload_id: uploadId,
    parts: parts.map((p) => ({
      part_number: p.partNumber,
      etag: p.etag,
    })),
  });
  return keysToCamelCase<File>(response.data);
}

/**
 * Upload a single part to S3 via presigned URL.
 * Returns the ETag from the response header.
 */
async function uploadPart(
  url: string,
  data: Blob,
  onProgress?: (loaded: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(event.loaded);
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader("ETag");
        if (!etag) {
          reject(new Error("Missing ETag in response"));
          return;
        }
        resolve(etag.replace(/"/g, ""));
      } else {
        reject(new Error(`Part upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener("error", () => {
      reject(new Error("Part upload failed"));
    });

    xhr.open("PUT", url);
    xhr.send(data);
  });
}

/**
 * Upload parts with concurrency control
 */
async function uploadPartsWithConcurrency(
  file: globalThis.File,
  urls: Record<number, string>,
  partSize: number,
  onProgress?: (percent: number) => void,
): Promise<UploadPart[]> {
  const partNumbers = Object.keys(urls)
    .map(Number)
    .sort((a, b) => a - b);
  const totalSize = file.size;
  const partProgress: Record<number, number> = {};
  const results: UploadPart[] = [];

  // Initialize progress for all parts
  for (const pn of partNumbers) {
    partProgress[pn] = 0;
  }

  const reportProgress = () => {
    if (!onProgress) return;
    const loaded = Object.values(partProgress).reduce((a, b) => a + b, 0);
    const percent = Math.round((loaded / totalSize) * 100);
    onProgress(percent);
  };

  // Promise pool for concurrency control
  let index = 0;

  const runNext = async (): Promise<void> => {
    while (index < partNumbers.length) {
      const currentIndex = index++;
      const partNumber = partNumbers[currentIndex];
      const start = (partNumber - 1) * partSize;
      const end = Math.min(start + partSize, file.size);
      const blob = file.slice(start, end);

      const etag = await uploadPart(urls[partNumber], blob, (loaded) => {
        partProgress[partNumber] = loaded;
        reportProgress();
      });

      // Mark part as fully uploaded
      partProgress[partNumber] = end - start;
      reportProgress();

      results.push({ partNumber, etag });
    }
  };

  // Launch concurrent workers
  const workers: Promise<void>[] = [];
  for (
    let i = 0;
    i < Math.min(MULTIPART_CONCURRENCY, partNumbers.length);
    i++
  ) {
    workers.push(runNext());
  }

  await Promise.all(workers);

  // Sort results by part number
  results.sort((a, b) => a.partNumber - b.partNumber);
  return results;
}

/**
 * Complete upload flow: get presigned URL -> upload to S3 -> confirm
 * Automatically uses multipart upload for files larger than 100MB.
 */
export async function uploadFile(
  file: globalThis.File,
  // conversationId?: number,
  onProgress?: (percent: number) => void,
): Promise<File> {
  // File size check
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      `File size (${(file.size / 1024 / 1024 / 1024).toFixed(1)}GB) exceeds the maximum allowed size (2GB)`,
    );
  }

  const contentType = file.type || "application/octet-stream";

  // Use multipart upload for large files
  if (file.size > MULTIPART_THRESHOLD) {
    // Step 1: Initialize multipart upload
    const { fileId, uploadId, s3Key, partCount } = await initMultipartUpload(
      file.name,
      contentType,
      file.size,
      // conversationId,
    );

    // Step 2: Get presigned URLs for all parts
    const partNumbers = Array.from({ length: partCount }, (_, i) => i + 1);
    const { urls } = await getMultipartPresignedUrls(
      s3Key,
      uploadId,
      partNumbers,
    );

    // Step 3: Upload parts with concurrency
    const parts = await uploadPartsWithConcurrency(
      file,
      urls,
      MULTIPART_PART_SIZE,
      onProgress,
    );

    // Step 4: Complete multipart upload
    return await completeMultipartUpload(fileId, s3Key, uploadId, parts);
  }

  // Standard single-part upload for smaller files
  // Step 1: Get presigned URL
  const { fileId, uploadUrl } = await getPresignedUploadUrl(
    file.name,
    contentType,
    file.size,
    // conversationId,
  );

  // Step 2: Upload to S3
  await uploadToS3(uploadUrl, file, contentType, onProgress);

  // Step 3: Confirm upload
  const confirmedFile = await confirmUpload(fileId);
  return confirmedFile;
}
