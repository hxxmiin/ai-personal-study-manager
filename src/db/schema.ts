export type ReviewState = "scheduled" | "completed";
export type ReviewResult = "again" | "hard" | "good" | "easy";

export interface StudyQuestion {
  id?: number;
  question: string;
  subject: string;
  unit: string;
  userAnswer: string;
  correctAnswer: string;
  solution: string;
  aiReasonCandidates: string[];
  confirmedReason: string;
  keyConcept: string;
  prevention: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewSession {
  id?: number;
  questionId: number;
  dueAt: string;
  state: ReviewState;
  result?: ReviewResult;
  completedAt?: string;
}
