import { Link } from "react-router-dom";
import styles from "../HomePage.module.css";

interface Tile {
  title: string;
  status: string;
  highlight?: boolean;
}

const TILES: Tile[] = [
  { title: "网站与应用", status: "今天就能交付", highlight: true },
  { title: "调研与报告", status: "今天就能交付", highlight: true },
  { title: "供应链调研与选型", status: "由 Skills 扩展 · 内测中" },
  { title: "数据分析与运营", status: "由 Skills 扩展 · 内测中" },
];

export function VisionBand() {
  return (
    <section className={styles.visionBand}>
      <h2 className={styles.visionTitle}>软件，只是这支团队学会的第一件事。</h2>
      <p className={styles.visionText}>
        团队的能力由 Skills 决定，不由我们预设。接入
        MCP、自建 Skill，同一套"澄清 → 协作 → 验收 → 交付"的流程，就能进入任何领域。
      </p>
      <div className={styles.visionTiles}>
        {TILES.map((tile) => (
          <div key={tile.title} className={styles.visionTile}>
            <h3 className={styles.visionTileTitle}>{tile.title}</h3>
            <span
              className={
                tile.highlight
                  ? `${styles.visionTileStatus} ${styles.visionTileStatusLive}`
                  : styles.visionTileStatus
              }
            >
              {tile.status}
            </span>
          </div>
        ))}
        <div className={`${styles.visionTile} ${styles.visionTileCta}`}>
          <h3 className={styles.visionTileTitle}>你的领域</h3>
          <Link to="/creatorPlatform" className={styles.visionTileCtaLink}>
            自建 Skill，教会团队 →
          </Link>
        </div>
      </div>
    </section>
  );
}
