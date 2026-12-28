export type VideoSlotId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type CriterionId =
  | 'premis'
  | 'struktur'
  | 'karakter'
  | 'tema'
  | 'performa'
  | 'visi'
  | 'komposisi'
  | 'pencahayaan'
  | 'artistik'
  | 'editing'
  | 'suara'
  | 'hiburan'
  | 'target'
  | 'budaya';

export type DivisionId = 'naratif' | 'penyutradaraan' | 'sinematografi' | 'dampak';

export interface CriterionDef {
  id: CriterionId;
  label: string;
  shortLabel: string;
  division: DivisionId;
  description: string;
}

export interface DivisionDef {
  id: DivisionId;
  index: string;
  label: string;
  shortLabel: string;
}

export interface TimestampNote {
  timecode: string;
  observation: string;
  type: 'strength' | 'flaw' | 'note';
}

export interface CriterionEntry {
  score: number; // 1–10
  note: string;
}

export type EvaluationSource = 'empty' | 'manual' | 'gemini' | 'simulation';

export type SelectionStatus =
  | 'Seleksi Resmi'
  | 'Pujian Khusus'
  | 'Catatan Revisi'
  | 'Tidak Lolos';

export interface VideoEvaluation {
  id: VideoSlotId;
  title: string;
  creator: string;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  aspectLabel: string;
  targetAudience: string;
  contextNotes: string;
  posterUrl: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  fileMimeType: string | null;
  source: EvaluationSource;
  evaluatedAt: string | null;
  verdictLabel: SelectionStatus | null;
  headlineCritique: string;
  summaryCritique: string;
  strengths: string[];
  flaws: string[];
  actionableFixes: string[];
  timestampNotes: TimestampNote[];
  criteria: Record<CriterionId, CriterionEntry>;
}

export type ActiveView = 'seleksi' | 'detail' | 'matriks' | 'putusan';

export interface RankedVideo {
  video: VideoEvaluation;
  rank: number;
  average: number;
  total: number;
  scoredCount: number;
  divisionAverages: Record<DivisionId, number>;
}
