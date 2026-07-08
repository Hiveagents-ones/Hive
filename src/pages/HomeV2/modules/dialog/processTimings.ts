/**
 * Static copy for the homepage process steps and time estimates.
 *
 * TODO(校准): 上线前用真实 round 数据的 P80 分位替换以下占位时间。
 * 口径保守：宁可报长做短，不可报短做长。
 */

export interface ProcessStepInfo {
  /** Step name shown under the icon. */
  title: string;
  /** One-line annotation under the title. */
  note: string;
  /** Estimated duration pill text. */
  time: string;
}

export const TOTAL_TIME_LABEL = "一般项目从说出需求到上线，约 2~4 小时";

export const PROCESS_STEPS: ProcessStepInfo[] = [
  { title: "说出需求", note: "一句话描述", time: "1 分钟" },
  { title: "明确需求", note: "AI 帮你补全细节", time: "5-10 分钟" },
  { title: "团队工作", note: "多智能体协作", time: "1~3 小时" },
  { title: "自动验收", note: "不达标自动返工", time: "含在工作中" },
  { title: "交付上线", note: "可直接访问", time: "即时" },
];
