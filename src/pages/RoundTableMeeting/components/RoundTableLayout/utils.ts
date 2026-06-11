const CN_NUMS = [
  "零",
  "一",
  "二",
  "三",
  "四",
  "五",
  "六",
  "七",
  "八",
  "九",
  "十",
];

export function toChineseNum(n: number): string {
  if (n <= 10) return CN_NUMS[n] ?? String(n);
  if (n < 20) return "十" + (n % 10 === 0 ? "" : CN_NUMS[n % 10]);
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return CN_NUMS[tens] + "十" + (ones === 0 ? "" : CN_NUMS[ones]);
  }
  return String(n);
}
