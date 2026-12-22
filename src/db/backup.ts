import { db } from "./database";
import type { ReviewSession, StudyQuestion } from "./schema";

export const BACKUP_FORMAT = "ai-personal-study-manager" as const;
export const BACKUP_VERSION = 1 as const;

export interface StudyBackup {
  manifest: {
    format: typeof BACKUP_FORMAT;
    version: typeof BACKUP_VERSION;
    createdAt: string;
    counts: { questions: number; reviews: number };
  };
  database: { questions: StudyQuestion[]; reviews: ReviewSession[] };
}

export async function createBackup(): Promise<StudyBackup> {
  const [questions, reviews] = await Promise.all([db.questions.toArray(), db.reviews.toArray()]);
  return {
    manifest: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: new Date().toISOString(),
      counts: { questions: questions.length, reviews: reviews.length },
    },
    database: { questions, reviews },
  };
}

export function validateBackup(value: unknown): StudyBackup {
  if (!value || typeof value !== "object") throw new Error("백업 파일이 JSON 객체가 아닙니다.");
  const candidate = value as Partial<StudyBackup>;
  if (candidate.manifest?.format !== BACKUP_FORMAT) throw new Error("지원하지 않는 백업 형식입니다.");
  if (candidate.manifest.version !== BACKUP_VERSION) throw new Error("지원하지 않는 백업 버전입니다.");
  if (!Array.isArray(candidate.database?.questions) || !Array.isArray(candidate.database?.reviews)) {
    throw new Error("백업 데이터가 올바르지 않습니다.");
  }
  if (candidate.manifest.counts?.questions !== candidate.database.questions.length || candidate.manifest.counts?.reviews !== candidate.database.reviews.length) {
    throw new Error("백업 데이터 개수가 manifest와 일치하지 않습니다.");
  }
  return candidate as StudyBackup;
}

export async function restoreBackup(backup: StudyBackup, mode: "merge" | "replace"): Promise<void> {
  await db.transaction("rw", db.questions, db.reviews, async () => {
    if (mode === "replace") {
      await db.questions.clear();
      await db.reviews.clear();
    }
    const questions = backup.database.questions.map(({ id: _id, ...item }) => item);
    const insertedIds = await db.questions.bulkAdd(questions, { allKeys: true });
    const idMap = new Map<number, number>();
    backup.database.questions.forEach((question, index) => {
      if (question.id !== undefined) idMap.set(question.id, insertedIds[index] as number);
    });
    const reviews = backup.database.reviews.map(({ id: _id, questionId, ...item }) => ({
      ...item,
      questionId: idMap.get(questionId) ?? questionId,
    }));
    await db.reviews.bulkAdd(reviews);
  });
}
