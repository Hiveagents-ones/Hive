import { useMemo, useState } from "react";
import type { ChangeEvent, MouseEvent } from "react";
import { WIZARD_TYPES, WIZARD_REFS } from "./wizardData";
import type { WizardType, WizardRef } from "./wizardData";
import { buildDraft } from "./draft";
import styles from "./WizardModal.module.css";

interface WizardModalProps {
  open: boolean;
  onClose: () => void;
  onFinish: (draft: string) => void;
}

type RealStep = 1 | 2 | 3;

const STEP_NAMES: Record<RealStep, string> = {
  1: "选类型",
  2: "选参考",
  3: "补细节",
};

export function WizardModal({ open, onClose, onFinish }: WizardModalProps) {
  const [step, setStep] = useState<RealStep>(1);
  const [selectedType, setSelectedType] = useState<WizardType | null>(null);
  const [selectedRef, setSelectedRef] = useState<WizardRef | null>(null);
  const [audience, setAudience] = useState("");
  const [contents, setContents] = useState("");
  const [draftText, setDraftText] = useState("");
  const [dirty, setDirty] = useState(false);

  const hasRefs = selectedType?.hasRefs ?? true;
  const totalSteps = hasRefs ? 3 : 2;
  const displayStep = totalSteps === 2 && step === 3 ? 2 : step;

  const computedDraft = useMemo(
    () =>
      buildDraft({
        typeLabel: selectedType?.label ?? null,
        refTitle: selectedRef?.title ?? null,
        audience,
        contents,
      }),
    [selectedType, selectedRef, audience, contents],
  );

  const draftToShow = dirty ? draftText : computedDraft;

  if (!open) return null;

  const resetAndClose = () => {
    setStep(1);
    setSelectedType(null);
    setSelectedRef(null);
    setAudience("");
    setContents("");
    setDraftText("");
    setDirty(false);
    onClose();
  };

  const finishWith = (draft: string) => {
    onFinish(draft);
    resetAndClose();
  };

  const handleOverlayClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      resetAndClose();
    }
  };

  return (
    <div className={styles.overlay} onClick={handleOverlayClick}>
      <div className={styles.modal}>
        <div className={styles.headRow}>
          <h2 className={styles.title}>需求向导</h2>
          <div className={styles.stepIndicator}>
            <div className={styles.dots}>
              {Array.from({ length: totalSteps }, (_, i) => i + 1).map((n) => (
                <span
                  key={n}
                  className={
                    n <= displayStep ? `${styles.dot} ${styles.dotActive}` : styles.dot
                  }
                />
              ))}
            </div>
            <span className={styles.stepLabel}>
              {displayStep} / {totalSteps} {STEP_NAMES[step]}
            </span>
          </div>
        </div>

        {step === 1 && (
          <>
            <p className={styles.question}>你想要的，更接近哪一类？</p>
            <div className={styles.typeGrid}>
              {WIZARD_TYPES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={
                    selectedType?.key === t.key
                      ? `${styles.typeCard} ${styles.typeCardSelected}`
                      : styles.typeCard
                  }
                  onClick={() => setSelectedType(t)}
                >
                  <div className={styles.typeLabel}>{t.label}</div>
                  <div className={styles.typeHint}>{t.hint}</div>
                </button>
              ))}
            </div>
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.skipLink}
                onClick={() =>
                  finishWith(
                    buildDraft({
                      typeLabel: selectedType?.label ?? null,
                      refTitle: null,
                      audience: "",
                      contents: "",
                    }),
                  )
                }
              >
                跳过，直接描述
              </button>
              <button
                type="button"
                className={styles.primaryButton}
                disabled={!selectedType}
                onClick={() => setStep(selectedType?.hasRefs === false ? 3 : 2)}
              >
                {selectedType?.hasRefs === false ? "下一步:补细节" : "下一步:选参考"}
              </button>
            </div>
          </>
        )}

        {step === 2 && hasRefs && (
          <>
            <p className={styles.question}>
              选一个作起点，团队会参考它的结构与质感(可跳过)
            </p>
            <div className={styles.refGrid}>
              {(WIZARD_REFS[selectedType?.key ?? ""] ?? []).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={
                    selectedRef?.id === r.id
                      ? `${styles.refCard} ${styles.refCardSelected}`
                      : styles.refCard
                  }
                  onClick={() => setSelectedRef(r)}
                >
                  <div className={styles.refImage} />
                  <div className={styles.refBody}>
                    <div className={styles.refTitle}>{r.title}</div>
                    <div className={styles.refMeta}>{r.meta}</div>
                  </div>
                </button>
              ))}
            </div>
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.skipLink}
                onClick={() => {
                  setSelectedRef(null);
                  setStep(3);
                }}
              >
                跳过这一步
              </button>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => setStep(3)}
              >
                下一步:补细节
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <p className={styles.question}>两个问题，补全关键信息</p>
            <div className={styles.fields}>
              <div className={styles.field}>
                <label htmlFor="wizard-audience">这是给谁用的?</label>
                <input
                  id="wizard-audience"
                  type="text"
                  value={audience}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setAudience(e.target.value)
                  }
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="wizard-contents">要包含什么内容?</label>
                <textarea
                  id="wizard-contents"
                  value={contents}
                  onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                    setContents(e.target.value)
                  }
                />
              </div>
            </div>
            <div className={styles.draftBlock}>
              <p className={styles.draftLabel}>生成的需求初稿(可再编辑)</p>
              <textarea
                className={styles.draftText}
                value={draftToShow}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
                  setDirty(true);
                  setDraftText(e.target.value);
                }}
              />
            </div>
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.skipLink}
                onClick={() => setStep(hasRefs ? 2 : 1)}
              >
                上一步
              </button>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => finishWith(draftToShow)}
              >
                填入输入框，开始对话
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
