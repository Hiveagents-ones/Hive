import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { CaseWall } from "@/pages/Home/sections/CaseWall";
// 来源: src/data/MockCommunity.ts:3 projectList: projectItemProps[]
// (旧 Community 页面 src/pages/CommunityPage/CommunityPage.tsx:7,24-25 的取数来源;
// 该页面直接以静态数组 useState 初始化,没有异步 api 函数)
import { projectList } from "@/data/MockCommunity";
import styles from "./ExplorePage.module.css";

export default function ExplorePage() {
  const navigate = useNavigate();

  const handleUsePrefill = useCallback(
    (text: string) => {
      navigate(`/?prefill=${encodeURIComponent(text)}`);
    },
    [navigate],
  );

  return (
    <div className={styles.root}>
      <CaseWall onUsePrefill={handleUsePrefill} interactive />
      {projectList.length > 0 && (
        <section className={styles.community}>
          <h2 className={styles.communityTitle}>来自社区</h2>
          <div className={styles.communityGrid}>
            {projectList.map((item) => (
              <div key={item.id} className={styles.communityCard}>
                <h3 className={styles.communityName}>{item.name}</h3>
                <p className={styles.communityDesc}>{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
