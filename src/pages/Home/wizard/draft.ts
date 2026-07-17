export interface WizardAnswers {
  typeLabel: string | null;
  refTitle: string | null;
  audience: string;
  contents: string;
}

/**
 * Build a requirement draft string by concatenating the wizard answers.
 * 拼接规则:`做一个{typeLabel ?? "项目"}` + refTitle 存在时追加 `(参考"{refTitle}"的结构)`
 * + audience 非空时追加 `:面向{audience}` + contents 非空时追加 `;包含{contents}`,结尾统一加"。"。
 * 各段无值则整段省略,不留悬空标点。
 */
export function buildDraft(a: WizardAnswers): string {
  let text = `做一个${a.typeLabel ?? "项目"}`;
  if (a.refTitle) {
    text += `(参考"${a.refTitle}"的结构)`;
  }
  const audience = a.audience.trim();
  if (audience) {
    text += `:面向${audience}`;
  }
  const contents = a.contents.trim();
  if (contents) {
    text += `;包含${contents}`;
  }
  return `${text}。`;
}
