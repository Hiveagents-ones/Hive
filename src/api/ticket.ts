/**
 * Ticket API Service
 *
 * Handles user feedback ticket creation with S3 presigned URL upload.
 */

import apiClient from "./client";
import { keysToCamelCase, keysToSnakeCase } from "./utils";

export interface CreateTicketRequest {
  description: string;
  filename: string;
  contentType: string;
  metadata: Record<string, unknown>;
}

export interface CreateTicketResponse {
  ticketId: string;
  uploadUrl: string;
  s3Key: string;
}

export interface ConfirmTicketUploadResponse {
  ticketId: string;
  fileUrl: string;
  status: string;
}

/**
 * Create a ticket and get presigned URL for screenshot upload
 */
export async function createTicket(
  data: CreateTicketRequest
): Promise<CreateTicketResponse> {
  const response = await apiClient.post(
    "/tickets/",
    keysToSnakeCase(data)
  );
  return keysToCamelCase<CreateTicketResponse>(response.data);
}

/**
 * Confirm that screenshot upload to S3 has completed
 */
export async function confirmTicketUpload(
  ticketId: string
): Promise<ConfirmTicketUploadResponse> {
  const response = await apiClient.post(
    `/tickets/${ticketId}/confirm-upload/`
  );
  return keysToCamelCase<ConfirmTicketUploadResponse>(response.data);
}
