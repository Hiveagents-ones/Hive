import React, { useEffect, useState } from "react";
import styles from "./Scoreboard.module.css";
import type { PerReq } from "../types";

interface Props {
  finalScore: number;
  perRequirement: PerReq[];
}

export const Scoreboard: React.FC<Props> = ({ finalScore, perRequirement }) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const duration = 1200;
    const target = finalScore;
    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(target * eased));
      if (t >= 1) clearInterval(timer);
    }, 16);
    return () => clearInterval(timer);
  }, [finalScore]);

  return (
    <div>
      <div className={styles.value} data-testid="scoreboard-value">{display}</div>
      <div className={styles.subtitle}>验收总分</div>
      <div className={styles.pills}>
        {perRequirement.map((r, i) => (
          <span
            key={r.reqId}
            data-testid={`req-pill-${r.reqId}`}
            className={`${styles.pill} ${r.passed ? styles.pass : styles.fail}`}
            style={{ animationDelay: `${150 * i}ms` }}
          >
            {r.reqId} · {r.passed ? "PASS" : "FAIL"} · {Math.round(r.score)}
          </span>
        ))}
      </div>
    </div>
  );
};
