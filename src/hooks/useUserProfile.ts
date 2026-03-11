// hooks/useUserProfile.ts
import { useState, useEffect } from "react";
import { userApi } from "@/api";

export function useUserProfile() {
  const [userInfo, setUserInfo] = useState(userApi.getStoredUserProfile());

  useEffect(() => {
    // 自定义事件，用于同一标签页内通信
    const handleUserUpdate = (event: CustomEvent) => {
      setUserInfo(event.detail);
    };

    // 监听其他标签页的 storage 变化
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "user_profile") {
        const newProfile = userApi.getStoredUserProfile();
        setUserInfo(newProfile);
      }
    };

    // 添加事件监听
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("user:update", handleUserUpdate as EventListener);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        "user:update",
        handleUserUpdate as EventListener,
      );
    };
  }, []);

  return userInfo;
}
