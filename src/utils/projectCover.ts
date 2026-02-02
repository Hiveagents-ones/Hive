/**
 * Project Cover Generator
 * 根据项目名称生成渐变色封面
 */

// 预定义的渐变色组合（现代、专业的配色方案）
const gradientPairs: [string, string][] = [
  ['#667eea', '#764ba2'], // 紫蓝渐变
  ['#f093fb', '#f5576c'], // 粉红渐变
  ['#4facfe', '#00f2fe'], // 蓝青渐变
  ['#43e97b', '#38f9d7'], // 绿青渐变
  ['#fa709a', '#fee140'], // 粉黄渐变
  ['#a8edea', '#fed6e3'], // 浅绿粉渐变
  ['#5ee7df', '#b490ca'], // 青紫渐变
  ['#d299c2', '#fef9d7'], // 淡粉渐变
  ['#89f7fe', '#66a6ff'], // 浅蓝渐变
  ['#cd9cf2', '#f6f3ff'], // 淡紫渐变
  ['#fddb92', '#d1fdff'], // 黄青渐变
  ['#9890e3', '#b1f4cf'], // 紫绿渐变
  ['#ebc0fd', '#d9ded8'], // 淡粉灰渐变
  ['#f6d365', '#fda085'], // 黄橙渐变
  ['#84fab0', '#8fd3f4'], // 绿蓝渐变
  ['#cfd9df', '#e2ebf0'], // 灰白渐变
];

/**
 * 简单的字符串哈希函数
 * @param str 输入字符串
 * @returns 哈希值
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

/**
 * 根据项目ID和名称生成渐变方向（角度）
 * @param id 项目ID
 * @param name 项目名称
 * @returns 渐变角度
 */
function getGradientAngle(id: number, name: string): number {
  const hash = hashString(name + id);
  // 生成 0-359 之间的角度
  return hash % 360;
}

/**
 * 根据项目ID和名称选择渐变色组合
 * @param id 项目ID
 * @param name 项目名称
 * @returns 渐变色对
 */
function getGradientColors(id: number, name: string): [string, string] {
  const hash = hashString(name);
  const index = (hash + id) % gradientPairs.length;
  return gradientPairs[index];
}

/**
 * 生成项目封面的CSS渐变样式
 * @param id 项目ID
 * @param name 项目名称
 * @returns CSS渐变字符串
 */
export function generateProjectCoverGradient(id: number, name: string): string {
  const [color1, color2] = getGradientColors(id, name);
  const angle = getGradientAngle(id, name);
  return `linear-gradient(${angle}deg, ${color1}, ${color2})`;
}

/**
 * 获取项目名称的首字（支持中英文）
 * @param name 项目名称
 * @returns 首字（1-2个字符）
 */
export function getProjectInitials(name: string): string {
  if (!name) return '?';

  // 去除空白字符
  const trimmed = name.trim();
  if (!trimmed) return '?';

  // 中文名称取前2个字
  const chineseMatch = trimmed.match(/[\u4e00-\u9fa5]/g);
  if (chineseMatch && chineseMatch.length > 0) {
    return chineseMatch.slice(0, 2).join('');
  }

  // 英文名称取首字母（如果有多个单词取前两个首字母）
  const words = trimmed.split(/\s+/).filter(w => w.length > 0);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  // 单个单词取前两个字母
  return trimmed.slice(0, 2).toUpperCase();
}

/**
 * 项目封面信息
 */
export interface ProjectCoverInfo {
  gradient: string;
  initials: string;
  textColor: string;
}

/**
 * 生成完整的项目封面信息
 * @param id 项目ID
 * @param name 项目名称
 * @returns 封面信息（渐变、首字、文字颜色）
 */
export function generateProjectCover(id: number, name: string): ProjectCoverInfo {
  const gradient = generateProjectCoverGradient(id, name);
  const initials = getProjectInitials(name);

  // 根据渐变色选择合适的文字颜色
  const [color1] = getGradientColors(id, name);
  // 简单判断：如果颜色较浅，使用深色文字
  const textColor = isLightColor(color1) ? 'rgba(0, 0, 0, 0.6)' : 'rgba(255, 255, 255, 0.9)';

  return { gradient, initials, textColor };
}

/**
 * 判断颜色是否为浅色
 * @param hexColor 十六进制颜色
 * @returns 是否为浅色
 */
function isLightColor(hexColor: string): boolean {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);

  // 使用亮度公式
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 155;
}
