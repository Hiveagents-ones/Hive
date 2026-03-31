/**
 * Notification API Service
 *
 * Handles user notification CRUD, mark-as-read, and unread count.
 */

import apiClient from "./client";
import { keysToCamelCase } from "./utils";

export interface Notification {
  id: string;
  notificationType: string;
  title: string;
  content: string;
  link: string;
  isRead: boolean;
  readAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Notification[];
}

/**
 * Get notifications for the current user
 */
export async function getNotifications(params?: {
  page?: number;
  pageSize?: number;
  isRead?: boolean;
}): Promise<NotificationListResponse> {
  const queryParams: Record<string, string | number> = {};
  if (params?.page) queryParams.page = params.page;
  if (params?.pageSize) queryParams.page_size = params.pageSize;
  if (params?.isRead !== undefined) queryParams.is_read = String(params.isRead);

  const response = await apiClient.get("/notifications/", { params: queryParams });
  return keysToCamelCase<NotificationListResponse>(response.data);
}

/**
 * Get unread notification count
 */
export async function getUnreadCount(): Promise<number> {
  const response = await apiClient.get("/notifications/unread-count/");
  return response.data.count;
}

/**
 * Mark a single notification as read
 */
export async function markAsRead(id: string): Promise<void> {
  await apiClient.patch(`/notifications/${id}/`, { is_read: true });
}

/**
 * Mark all notifications as read
 */
export async function markAllAsRead(): Promise<void> {
  await apiClient.post("/notifications/mark-all-read/");
}

/**
 * Delete a notification
 */
export async function deleteNotification(id: string): Promise<void> {
  await apiClient.delete(`/notifications/${id}/`);
}
