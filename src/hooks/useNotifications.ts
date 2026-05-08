/**
 * useNotifications hook
 *
 * Manages notification state: REST fetch + Centrifugo real-time subscription.
 * Provides notifications list, unread count, and mutation helpers.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getNotifications,
  getUnreadCount,
  markAsRead as apiMarkAsRead,
  markAllAsRead as apiMarkAllAsRead,
  deleteNotification as apiDeleteNotification,
  type Notification,
} from "@/api/notification";
import { getRealtimeClient, makeChannel, subscribeToChannel } from "@/api/realtime";
import { isAuthenticated } from "@/api/auth";

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  const refresh = useCallback(async () => {
    if (!isAuthenticated()) return;
    setLoading(true);
    try {
      const [list, count] = await Promise.all([
        getNotifications({ pageSize: 50 }),
        getUnreadCount(),
      ]);
      setNotifications(list.results);
      setUnreadCount(count);
    } catch {
      // Silently fail — notification is non-critical
    } finally {
      setLoading(false);
    }
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await apiMarkAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // ignore
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await apiMarkAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      const target = notifications.find((n) => n.id === id);
      await apiDeleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // ignore
    }
  }, [notifications]);

  // Initial fetch + Centrifugo subscription
  useEffect(() => {
    if (!isAuthenticated()) return;

    refresh();

    // Subscribe to real-time notifications
    let mounted = true;
    (async () => {
      try {
        const client = await getRealtimeClient();
        // Get current user ID from stored profile
        const stored = localStorage.getItem("user_profile");
        const userId = stored ? JSON.parse(stored)?.id : null;
        if (!userId || !mounted) return;

        const { cleanup } = subscribeToChannel(
          client,
          makeChannel("notification", String(userId)),
          (data) => {
            if (data.type === "new_notification" && data.notification) {
              const notif = data.notification as Notification;
              setNotifications((prev) => [notif, ...prev]);
              setUnreadCount((prev) => prev + 1);
            }
          }
        );
        cleanupRef.current = cleanup;
      } catch {
        // Centrifugo may not be available — fall back to polling
      }
    })();

    return () => {
      mounted = false;
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [refresh]);

  return {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    refresh,
  };
}
