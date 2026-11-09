export type Activity = "letterSounds" | "tracing" | "pictureMatch" | "wordBuilder" | "sentenceBuilder" | "heartWord" | "diagnostic";
export type TargetKind = "grapheme" | "word" | "sentence";

/** One answer from a child. Append-only. */
export interface AttemptEvent {
  id: string;
  studentId: string; // the app's internal reader id (the anonymous code is looked up from it)
  sessionId: string;
  at: number; // epoch ms
  activity: Activity;
  lesson: number;
  target: string; // "sh", "ship", or a sentence
  targetKind: TargetKind;
  correct: boolean;
  attempt: number; // 1 = first try on this item
  responseMs: number; // from the end of the prompt to the tap
  synced?: boolean;
}

export interface SessionEvent {
  id: string;
  studentId: string;
  lesson: number;
  startedAt: number;
  endedAt?: number;
  completed: boolean;
  synced?: boolean;
}

export interface LevelChange {
  id: string;
  studentId: string;
  at: number;
  from: number;
  to: number;
  by: "teacher" | "diagnostic";
  note?: string;
  synced?: boolean;
}

export type MasteryStatus = "mastered" | "inProgress" | "notStarted";
