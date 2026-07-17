import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { getStoredUserProfile } from "@/api"; // 来源: src/api/index.ts:297 (re-export of src/api/user.ts:157)
import styles from "./AppChrome.module.css";

interface NavItem {
  label: string;
  to: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "我的项目", to: "/projects" },
  { label: "探索", to: "/explore" },
  { label: "创作者平台", to: "/creatorPlatform" },
];

export default function AppChrome({ children }: { children: ReactNode }) {
  const location = useLocation();
  const storedProfile = getStoredUserProfile();
  const avatarLabel = (
    storedProfile?.nickname ||
    storedProfile?.username ||
    "U"
  )
    .charAt(0)
    .toUpperCase();

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <Link to="/" className={styles.logo}>
          ONES
        </Link>
        <nav className={styles.nav}>
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={
                  isActive
                    ? `${styles.navLink} ${styles.active}`
                    : styles.navLink
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className={styles.avatar}>{avatarLabel}</div>
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
