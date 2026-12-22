import { useState, type FormEvent } from "react";
import type { StudyQuestion } from "../db/schema";

export type QuestionDraft = Omit<StudyQuestion, "id" | "createdAt" | "updatedAt">;

interface QuestionFormProps {
  initialQuestion?: StudyQuestion;
  onSubmit: (draft: QuestionDraft) => Promise<void>;
  onCancel?: () => void;
}

const emptyDraft: QuestionDraft = {
  question: "",
  subject: "",
  unit: "",
  userAnswer: "",
  correctAnswer: "",
  solution: "",
  aiReasonCandidates: [],
  confirmedReason: "",
  keyConcept: "",
  prevention: "",
};

interface TextFieldProps {
  name: keyof QuestionDraft;
  label: string;
  value: string;
  required?: boolean;
  multiline?: boolean;
  onChange: (name: keyof QuestionDraft, value: string) => void;
}

function TextField({ name, label, value, required, multiline, onChange }: TextFieldProps) {
  const fieldId = `question-${name}`;

  return (
    <label className={`field${multiline ? " field--wide" : ""}`} htmlFor={fieldId}>
      <span className="field__label">{label}</span>
      {multiline ? (
        <textarea
          id={fieldId}
          name={name}
          value={value}
          required={required}
          rows={3}
          onChange={(event) => onChange(name, event.target.value)}
        />
      ) : (
        <input
          id={fieldId}
          name={name}
          value={value}
          required={required}
          onChange={(event) => onChange(name, event.target.value)}
        />
      )}
    </label>
  );
}

export function QuestionForm({ initialQuestion, onSubmit, onCancel }: QuestionFormProps) {
  const [draft, setDraft] = useState<QuestionDraft>(() =>
    initialQuestion
      ? {
          question: initialQuestion.question,
          subject: initialQuestion.subject,
          unit: initialQuestion.unit,
          userAnswer: initialQuestion.userAnswer,
          correctAnswer: initialQuestion.correctAnswer,
          solution: initialQuestion.solution,
          aiReasonCandidates: initialQuestion.aiReasonCandidates,
          confirmedReason: initialQuestion.confirmedReason,
          keyConcept: initialQuestion.keyConcept,
          prevention: initialQuestion.prevention,
        }
      : emptyDraft,
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function updateField(name: keyof QuestionDraft, value: string) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage("");

    try {
      await onSubmit(draft);
    } catch {
      setErrorMessage("저장하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="question-form" onSubmit={handleSubmit}>
      <div className="question-form__heading">
        <div>
          <p className="eyebrow">QUESTION FILE</p>
          <h2>{initialQuestion ? "오답 기록 수정" : "새 오답 기록"}</h2>
        </div>
        {onCancel && (
          <button className="button button--quiet" type="button" onClick={onCancel}>
            취소
          </button>
        )}
      </div>

      <div className="form-grid">
        <TextField name="subject" label="과목" value={draft.subject} required onChange={updateField} />
        <TextField name="unit" label="단원" value={draft.unit} onChange={updateField} />
        <TextField name="question" label="문제" value={draft.question} required multiline onChange={updateField} />
        <TextField name="userAnswer" label="내 풀이" value={draft.userAnswer} multiline onChange={updateField} />
        <TextField name="correctAnswer" label="정답" value={draft.correctAnswer} onChange={updateField} />
        <TextField name="confirmedReason" label="내가 확인한 오답 원인" value={draft.confirmedReason} multiline onChange={updateField} />
        <TextField name="keyConcept" label="핵심 개념" value={draft.keyConcept} onChange={updateField} />
        <TextField name="prevention" label="다음에 주의할 점" value={draft.prevention} multiline onChange={updateField} />
      </div>

      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}

      <div className="question-form__actions">
        <button className="button button--primary" type="submit" disabled={isSaving}>
          {isSaving ? "저장 중..." : initialQuestion ? "변경 사항 저장" : "오답 기록 저장"}
        </button>
      </div>
    </form>
  );
}