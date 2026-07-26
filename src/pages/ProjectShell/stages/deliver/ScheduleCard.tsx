import { useEffect, useState, type FormEvent } from "react";
import {
  listScheduledRounds,
  createScheduledRound,
  pauseScheduledRound,
  resumeScheduledRound,
  removeScheduledRound,
  listScheduleTemplates,
  type ScheduledRound,
  type ScheduleTemplate,
} from "@/api/scheduledRounds";
import styles from "./ScheduleCard.module.css";

interface ScheduleCardProps {
  projectId: number | string;
}

type IntervalPreset = "daily" | "weekly" | "12h" | "custom";

/** Interval-preset menu values mapped to minutes (custom uses the number input). */
const PRESET_MINUTES: Record<Exclude<IntervalPreset, "custom">, number> = {
  daily: 1440,
  weekly: 10080,
  "12h": 720,
};

/** Render interval_minutes as a human-readable cadence ("每天" / "每 6 小时"). */
function humanizeInterval(minutes: number): string {
  const WEEK = 60 * 24 * 7;
  const DAY = 60 * 24;
  const HOUR = 60;
  if (minutes % WEEK === 0) {
    const w = minutes / WEEK;
    return w === 1 ? "每周" : `每 ${w} 周`;
  }
  if (minutes % DAY === 0) {
    const d = minutes / DAY;
    return d === 1 ? "每天" : `每 ${d} 天`;
  }
  if (minutes % HOUR === 0) {
    return `每 ${minutes / HOUR} 小时`;
  }
  return `每 ${minutes} 分钟`;
}

/** Format an ISO timestamp as local time, or a placeholder when absent. */
function formatNextRun(iso: string | null): string {
  if (!iso) return "待定";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "待定";
  return d.toLocaleString();
}

/** Map an interval in minutes back onto a form preset (custom when no match). */
function presetFromMinutes(minutes: number): {
  preset: IntervalPreset;
  custom: number;
} {
  if (minutes === PRESET_MINUTES.weekly) return { preset: "weekly", custom: 60 };
  if (minutes === PRESET_MINUTES.daily) return { preset: "daily", custom: 60 };
  if (minutes === PRESET_MINUTES["12h"]) return { preset: "12h", custom: 60 };
  return { preset: "custom", custom: minutes };
}

/**
 * Project settings card for recurring (interval-based) execution schedules.
 *
 * Mounts on the deliver stage. Lists a project's scheduled rounds with
 * pause/resume/delete controls and a collapsible create form; interval is
 * floored at 30 minutes to match the backend validator.
 */
export function ScheduleCard({ projectId }: ScheduleCardProps) {
  const [items, setItems] = useState<ScheduledRound[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [reloadToken, setReloadToken] = useState(0);
  const [loadKey, setLoadKey] = useState(`${projectId}:0`);

  // Create-form state.
  const [expanded, setExpanded] = useState(false);
  const [name, setName] = useState("");
  const [template, setTemplate] = useState("");
  const [preset, setPreset] = useState<IntervalPreset>("daily");
  const [customMinutes, setCustomMinutes] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<ScheduleTemplate[]>([]);

  // Load the operational-scenario templates once; on failure the chips row
  // simply stays hidden (templates remains empty).
  useEffect(() => {
    let cancelled = false;
    listScheduleTemplates()
      .then((rows) => {
        if (!cancelled) setTemplates(rows);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Render-phase reset (React's documented alternative to a reset effect):
  // show the loading state again when the project or reload token changes,
  // before the fetch effect below re-runs.
  const currentKey = `${projectId}:${reloadToken}`;
  if (currentKey !== loadKey) {
    setLoadKey(currentKey);
    setLoading(true);
    setError(null);
  }

  useEffect(() => {
    let cancelled = false;
    listScheduledRounds(projectId)
      .then((rows) => {
        if (cancelled) return;
        setItems(rows);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, reloadToken]);

  const reload = () => setReloadToken((t) => t + 1);

  async function runAction(id: string, fn: () => Promise<unknown>): Promise<void> {
    setBusyIds((s) => new Set(s).add(id));
    try {
      await fn();
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyIds((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    }
  }

  function handleDelete(item: ScheduledRound): void {
    if (!window.confirm(`删除周期任务「${item.name}」?`)) return;
    void runAction(item.id, () => removeScheduledRound(item.id));
  }

  function computeMinutes(): number {
    if (preset === "custom") return customMinutes;
    return PRESET_MINUTES[preset];
  }

  function applyTemplate(t: ScheduleTemplate): void {
    setName(t.name);
    setTemplate(t.requirement_template);
    const { preset: p, custom } = presetFromMinutes(t.interval_minutes);
    setPreset(p);
    if (p === "custom") setCustomMinutes(custom);
    setFormError(null);
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const minutes = computeMinutes();
    if (!name.trim()) {
      setFormError("请填写任务名称");
      return;
    }
    if (!template.trim()) {
      setFormError("请填写需求模板");
      return;
    }
    if (minutes < 30) {
      setFormError("间隔不能少于 30 分钟");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createScheduledRound({
        project: Number(projectId),
        name: name.trim(),
        requirement_template: template.trim(),
        interval_minutes: minutes,
      });
      setName("");
      setTemplate("");
      setPreset("daily");
      setCustomMinutes(60);
      setExpanded(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3 className={styles.title}>周期任务</h3>
        <button
          type="button"
          className={styles.addBtn}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "取消" : "+ 新建周期任务"}
        </button>
      </div>

      {expanded && (
        <form className={styles.form} onSubmit={handleCreate}>
          {templates.length > 0 && (
            <div className={styles.chips}>
              {templates.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={styles.chip}
                  title={t.description}
                  onClick={() => applyTemplate(t)}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}
          <input
            className={styles.input}
            placeholder="任务名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <textarea
            className={styles.textarea}
            placeholder="需求模板(每次执行使用的需求文本)"
            value={template}
            rows={3}
            onChange={(e) => setTemplate(e.target.value)}
          />
          <div className={styles.intervalRow}>
            <select
              className={styles.select}
              value={preset}
              onChange={(e) => setPreset(e.target.value as IntervalPreset)}
            >
              <option value="daily">每天</option>
              <option value="weekly">每周</option>
              <option value="12h">每 12 小时</option>
              <option value="custom">自定义分钟</option>
            </select>
            {preset === "custom" && (
              <input
                type="number"
                min={30}
                className={styles.numberInput}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(Number(e.target.value))}
              />
            )}
          </div>
          {formError && <div className={styles.formError}>{formError}</div>}
          <button type="submit" className={styles.submitBtn} disabled={submitting}>
            {submitting ? "创建中…" : "创建"}
          </button>
        </form>
      )}

      {loading ? (
        <div className={styles.hint}>加载中…</div>
      ) : error ? (
        <div className={styles.hint}>{error}</div>
      ) : items.length === 0 ? (
        <div className={styles.empty}>
          还没有周期任务。新建后,团队会按设定的间隔自动发起新一轮迭代。
        </div>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => {
            const autoPaused =
              !item.enabled &&
              item.consecutive_failures >= item.max_consecutive_failures;
            const busy = busyIds.has(item.id);
            return (
              <li key={item.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <span className={styles.rowName}>{item.name}</span>
                  <span className={styles.rowMeta}>
                    {humanizeInterval(item.interval_minutes)} · 下次{" "}
                    {formatNextRun(item.next_run_at)}
                  </span>
                  {autoPaused && (
                    <span className={styles.warnBadge}>连续失败已自动暂停</span>
                  )}
                </div>
                <div className={styles.rowActions}>
                  <span className={item.enabled ? styles.statusOn : styles.statusOff}>
                    {item.enabled ? "运行中" : "已暂停"}
                  </span>
                  {item.enabled ? (
                    <button
                      type="button"
                      className={styles.actionBtn}
                      disabled={busy}
                      onClick={() =>
                        void runAction(item.id, () => pauseScheduledRound(item.id))
                      }
                    >
                      暂停
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.actionBtn}
                      disabled={busy}
                      onClick={() =>
                        void runAction(item.id, () => resumeScheduledRound(item.id))
                      }
                    >
                      恢复
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    disabled={busy}
                    onClick={() => handleDelete(item)}
                  >
                    删除
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className={styles.billing}>每次执行按正常轮次计费</div>
    </section>
  );
}

export default ScheduleCard;
