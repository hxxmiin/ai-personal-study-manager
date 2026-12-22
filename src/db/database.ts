import Dexie, { type EntityTable } from "dexie";
import type { ReviewSession, StudyQuestion } from "./schema";

export class StudyDatabase extends Dexie {
  questions!: EntityTable<StudyQuestion, "id">;
  reviews!: EntityTable<ReviewSession, "id">;

  constructor() {
    super("study-manager");
    this.version(1).stores({
      questions: "++id, subject, unit, createdAt, updatedAt",
      reviews: "++id, questionId, dueAt, state",
    });
  }
}

export const db = new StudyDatabase();
