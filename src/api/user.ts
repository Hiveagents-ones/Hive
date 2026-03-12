/**
 * User API - User profile management
 *
 * Provides functions for getting and updating user profile,
 * and uploading avatars to S3.
 *
 * @example
 * ```tsx
 * import { userApi } from '@/api';
 *
 * // Get current user profile
 * const profile = await userApi.getCurrentUser();
 *
 * // Update nickname
 * await userApi.updateProfile({ nickname: 'New Name' });
 *
 * // Upload avatar
 * const { uploadUrl, avatarUrl } = await userApi.getAvatarUploadUrl('avatar.jpg', 'image/jpeg');
 * await fetch(uploadUrl, { method: 'PUT', body: file });
 * await userApi.updateProfile({ avatar: avatarUrl });
 * ```
 */
import apiClient from "./client";

// ============ Types ============

export interface UserProfile {
  id: number;
  username: string;
  email: string | null;
  phone: string | null;
  nickname: string;
  avatar: string | null;
  dateJoined: string;
}

export interface UpdateProfileRequest {
  nickname?: string;
  avatar?: string;
}

export interface AvatarUploadResponse {
  uploadUrl: string;
  avatarUrl: string;
  key: string;
}

// ============ Local Storage Keys ============

const USER_PROFILE_KEY = "user_profile";

// ============ API Functions ============

/**
 * Get current user profile
 *
 * @returns User profile information
 */
export async function getCurrentUser(): Promise<UserProfile> {
  const response = await apiClient.get<UserProfile>("/auth/oauth/me/");
  return response.data;
}

export function triggerUserUpdate() {
  const event = new CustomEvent("user:update", {
    detail: getStoredUserProfile(),
  });
  window.dispatchEvent(event);
}

/**
 * Update current user profile
 *
 * @param data - Fields to update (nickname, avatar)
 * @returns Updated user profile
 */
export async function updateProfile(
  data: UpdateProfileRequest,
): Promise<UserProfile> {
  const response = await apiClient.patch<UserProfile>("/auth/oauth/me/", data);
  // Update cached profile
  storeUserProfile(response.data);
  // 触发更新事件
  triggerUserUpdate();
  return response.data;
}

/**
 * Get presigned URL for avatar upload
 *
 * @param filename - Original filename
 * @param contentType - MIME type (image/jpeg, image/png, etc.)
 * @returns Upload URL and final avatar URL
 */
export async function getAvatarUploadUrl(
  filename: string,
  contentType: string,
): Promise<AvatarUploadResponse> {
  const response = await apiClient.post<AvatarUploadResponse>(
    "/auth/oauth/avatar/",
    { filename, contentType },
  );
  return response.data;
}

/**
 * Upload avatar file to S3 and update profile
 *
 * This is a convenience function that:
 * 1. Gets presigned upload URL
 * 2. Uploads file to S3
 * 3. Updates user profile with new avatar URL
 *
 * @param file - File to upload
 * @returns Updated user profile
 */
export async function uploadAvatar(file: File): Promise<UserProfile> {
  // Get presigned URL
  const { uploadUrl, avatarUrl } = await getAvatarUploadUrl(
    file.name,
    file.type,
  );

  // Upload to S3
  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    body: file,
    headers: {
      "Content-Type": file.type,
    },
  });

  if (!uploadResponse.ok) {
    throw new Error(`Upload failed: ${uploadResponse.statusText}`);
  }

  // Update profile with new avatar URL
  return updateProfile({ avatar: avatarUrl });
}

// ============ Local Storage Functions ============

/**
 * Store user profile in localStorage
 *
 * @param profile - User profile to store
 */
export function storeUserProfile(profile: UserProfile): void {
  localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
}

/**
 * Get stored user profile from localStorage
 *
 * @returns Stored profile or null
 */
export function getStoredUserProfile(): UserProfile | null {
  const stored = localStorage.getItem(USER_PROFILE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

/**
 * Clear stored user profile
 */
export function clearUserProfile(): void {
  localStorage.removeItem(USER_PROFILE_KEY);
}

/**
 * Refresh and cache user profile from API
 *
 * @returns Fresh user profile
 */
export async function refreshUserProfile(): Promise<UserProfile> {
  const profile = await getCurrentUser();
  storeUserProfile(profile);
  return profile;
}
