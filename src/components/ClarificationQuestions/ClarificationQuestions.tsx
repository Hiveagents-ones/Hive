import { useState, useCallback } from "react";
import { Check, ChevronRight } from "lucide-react";
import "./ClarificationQuestions.css";

export interface QuestionOption {
  id: string;
  label: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  type: "single" | "multiple";
  options: QuestionOption[];
  allow_other?: boolean;
}

interface ClarificationQuestionsProps {
  questions: ClarificationQuestion[];
  onSubmit: (answers: string) => void;
  disabled?: boolean;
}

interface AnswerState {
  [questionId: string]: {
    selected: Set<string>;
    otherText: string;
  };
}

export function ClarificationQuestions({
  questions,
  onSubmit,
  disabled = false,
}: ClarificationQuestionsProps) {
  const [answers, setAnswers] = useState<AnswerState>(() => {
    const initial: AnswerState = {};
    questions.forEach((q) => {
      initial[q.id] = { selected: new Set(), otherText: "" };
    });
    return initial;
  });

  const handleOptionClick = useCallback(
    (questionId: string, optionId: string, type: "single" | "multiple") => {
      if (disabled) return;

      setAnswers((prev) => {
        const current = prev[questionId];
        const newSelected = new Set(current.selected);

        if (type === "single") {
          // Single select: replace selection
          newSelected.clear();
          newSelected.add(optionId);
        } else {
          // Multiple select: toggle
          if (newSelected.has(optionId)) {
            newSelected.delete(optionId);
          } else {
            newSelected.add(optionId);
          }
        }

        // If selecting a non-other option, clear other text
        if (optionId !== "other") {
          return {
            ...prev,
            [questionId]: { ...current, selected: newSelected, otherText: "" },
          };
        }

        return {
          ...prev,
          [questionId]: { ...current, selected: newSelected },
        };
      });
    },
    [disabled]
  );

  const handleOtherTextChange = useCallback(
    (questionId: string, text: string) => {
      if (disabled) return;

      setAnswers((prev) => ({
        ...prev,
        [questionId]: {
          ...prev[questionId],
          otherText: text,
          selected: new Set(["other"]),
        },
      }));
    },
    [disabled]
  );

  const handleSubmit = useCallback(() => {
    if (disabled) return;

    // Format answers as readable text
    const formattedAnswers = questions
      .map((q) => {
        const answer = answers[q.id];
        const selectedLabels: string[] = [];

        answer.selected.forEach((optId) => {
          if (optId === "other" && answer.otherText) {
            selectedLabels.push(answer.otherText);
          } else {
            const opt = q.options.find((o) => o.id === optId);
            if (opt) selectedLabels.push(opt.label);
          }
        });

        if (selectedLabels.length === 0) return null;

        return `${q.question}\n回答：${selectedLabels.join("、")}`;
      })
      .filter(Boolean)
      .join("\n\n");

    if (formattedAnswers) {
      onSubmit(formattedAnswers);
    }
  }, [questions, answers, onSubmit, disabled]);

  // Check if ALL questions have an answer
  const allQuestionsAnswered = questions.every((q) => {
    const answer = answers[q.id];
    return (
      answer.selected.size > 0 &&
      (![...answer.selected].includes("other") || answer.otherText.trim())
    );
  });

  if (!questions || questions.length === 0) {
    return null;
  }

  return (
    <div className={`clarification-questions ${disabled ? "clarification-questions--disabled" : ""}`}>
      <div className="clarification-questions__header">
        <span className="clarification-questions__icon">💡</span>
        <span className="clarification-questions__title">请补充以下信息</span>
      </div>

      <div className="clarification-questions__list">
        {questions.map((question, qIndex) => (
          <div key={question.id} className="clarification-questions__item">
            <div className="clarification-questions__question">
              <span className="clarification-questions__number">{qIndex + 1}</span>
              <span className="clarification-questions__text">{question.question}</span>
              <span className="clarification-questions__type">
                {question.type === "single" ? "单选" : "多选"}
              </span>
            </div>

            <div className="clarification-questions__options">
              {question.options.map((option) => {
                const isSelected = answers[question.id]?.selected.has(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`clarification-questions__option ${
                      isSelected ? "clarification-questions__option--selected" : ""
                    }`}
                    onClick={() => handleOptionClick(question.id, option.id, question.type)}
                    disabled={disabled}
                  >
                    <span className="clarification-questions__option-indicator">
                      {question.type === "single" ? (
                        <span className="clarification-questions__radio">
                          {isSelected && <span className="clarification-questions__radio-dot" />}
                        </span>
                      ) : (
                        <span className="clarification-questions__checkbox">
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </span>
                      )}
                    </span>
                    <span className="clarification-questions__option-label">{option.label}</span>
                  </button>
                );
              })}

              {question.allow_other !== false && (
                <div
                  className={`clarification-questions__other ${
                    answers[question.id]?.selected.has("other")
                      ? "clarification-questions__other--active"
                      : ""
                  }`}
                >
                  <button
                    type="button"
                    className={`clarification-questions__option ${
                      answers[question.id]?.selected.has("other")
                        ? "clarification-questions__option--selected"
                        : ""
                    }`}
                    onClick={() => handleOptionClick(question.id, "other", question.type)}
                    disabled={disabled}
                  >
                    <span className="clarification-questions__option-indicator">
                      {question.type === "single" ? (
                        <span className="clarification-questions__radio">
                          {answers[question.id]?.selected.has("other") && (
                            <span className="clarification-questions__radio-dot" />
                          )}
                        </span>
                      ) : (
                        <span className="clarification-questions__checkbox">
                          {answers[question.id]?.selected.has("other") && (
                            <Check size={12} strokeWidth={3} />
                          )}
                        </span>
                      )}
                    </span>
                    <span className="clarification-questions__option-label">其他</span>
                  </button>
                  {answers[question.id]?.selected.has("other") && (
                    <input
                      type="text"
                      className="clarification-questions__other-input"
                      placeholder="请输入..."
                      value={answers[question.id]?.otherText || ""}
                      onChange={(e) => handleOtherTextChange(question.id, e.target.value)}
                      disabled={disabled}
                      autoFocus
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="clarification-questions__submit"
        onClick={handleSubmit}
        disabled={disabled || !allQuestionsAnswered}
      >
        <span>提交回答</span>
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
