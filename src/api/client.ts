/**
 * API Client - Axios instance and interceptors
 */

import axios from 'axios';
import type { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { emitAuthRequired } from '../contexts/AppContext';
import { clearTokens, getRefreshToken, storeTokens } from './auth';
import { handleApiErrorByCode } from './errorHandler';

// API base URL - can be configured via environment variable
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

// Create axios instance
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60 seconds default, individual requests can override
  headers: {
    'Content-Type': 'application/json',
  },
});

// URLs that should not include Authorization header
const PUBLIC_URLS = [
  '/auth/oauth/phone/login/',
  '/auth/oauth/phone/send-code/',
  '/auth/oauth/email/login/',
  '/auth/oauth/email/send-code/',
  '/auth/oauth/github/',
  '/auth/oauth/wechat/',
  '/auth/oauth/qq/',
  '/auth/token/refresh/',
  "/tenant/supporter-stats/", 
];

// Token refresh state
let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(callback: (token: string) => void): void {
  refreshSubscribers.push(callback);
}

function onTokenRefreshed(newToken: string): void {
  refreshSubscribers.forEach((callback) => callback(newToken));
  refreshSubscribers = [];
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  try {
    const response = await axios.post(
      `${API_BASE_URL}/auth/token/refresh/`,
      { refresh: refreshToken },
      { headers: { 'Content-Type': 'application/json' } }
    );
    const { access, refresh } = response.data;
    storeTokens(access, refresh || refreshToken);
    return access;
  } catch {
    return null;
  }
}

// Request interceptor
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Skip auth header for public endpoints (login, send-code, etc.)
    const isPublicUrl = PUBLIC_URLS.some(url => config.url?.includes(url));
    if (isPublicUrl) {
      return config;
    }

    // Add auth token if available
    const token = localStorage.getItem('auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Handle 401 - try to refresh token first
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      // Skip refresh for public URLs
      const isPublicUrl = PUBLIC_URLS.some(url => originalRequest.url?.includes(url));
      if (isPublicUrl) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // Wait for token refresh to complete
        return new Promise((resolve, reject) => {
          subscribeTokenRefresh((newToken: string) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            resolve(apiClient(originalRequest));
          });
          // If refresh fails, this promise will be rejected by the main refresh flow
          setTimeout(() => reject(error), 10000); // 10s timeout
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newToken = await refreshAccessToken();
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          onTokenRefreshed(newToken);
          isRefreshing = false;
          return apiClient(originalRequest);
        }
      } catch {
        // Refresh failed
      }

      // Refresh failed - clear tokens and show login
      isRefreshing = false;
      refreshSubscribers = [];
      console.error('Token refresh failed - clearing tokens and triggering login modal');
      clearTokens();
      // Allow callers to handle 401 locally (e.g. inline login panel)
      if (!(originalRequest as unknown as Record<string, unknown>)._skipGlobalAuth) {
        emitAuthRequired();
      }
      return Promise.reject(error);
    }

    // Handle other errors - 优先按业务错误码处理
    const result = handleApiErrorByCode(error);
    if (!result.handled) {
      // 未匹配到业务错误码，按 HTTP 状态码兜底处理
      if (error.response) {
        switch (error.response.status) {
          case 403:
            console.error('Forbidden');
            break;
          case 404:
            console.error('Resource not found');
            break;
          case 500:
            console.error('Server error');
            break;
          default:
            console.error('API error:', error.response.status);
        }
      } else if (error.request) {
        console.error('Network error - no response received');
      } else {
        console.error('Request error:', error.message);
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
