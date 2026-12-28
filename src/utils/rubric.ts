import type {
  CriterionDef,
  CriterionEntry,
  CriterionId,
  DivisionDef,
  DivisionId,
  RankedVideo,
  SelectionStatus,
  VideoEvaluation,
  VideoSlotId,
} from '../types';

export const SLOT_IDS: VideoSlotId[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export const DIVISIONS: DivisionDef[] = [
  {
    id: 'naratif',
    index: '01',
    label: 'Naratif & Gagasan',
    shortLabel: 'Naratif',
  },
  {
    id: 'penyutradaraan',
    index: '02',
    label: 'Penyutradaraan & Performa',
    shortLabel: 'Sutradara',
  },
  {
    id: 'sinematografi',
    index: '03',
    label: 'Tata Sinematografi & Produksi',
    shortLabel: 'Teknis',
  },
  {
    id: 'dampak',
    index: '04',
    label: 'Dampak & Format',
    shortLabel: 'Dampak',
  },
];

export const CRITERIA: CriterionDef[] = [
  {
    id: 'premis',
    label: 'Premis & orisinalitas',
    shortLabel: 'Premis',
    division: 'naratif',
    description: 'Kesegaran ide inti, sudut pandang unik, dan keberanian menghindari klise Reels.',
  },
  {
    id: 'struktur',
    label: 'Struktur & alur',
    shortLabel: 'Struktur',
    division: 'naratif',
    description: 'Kekuatan hook 3 detik awal, eskalasi konflik, ritme penceritaan, dan penutup.',
  },
  {
    id: 'karakter',
    label: 'Karakter & motivasi',
    shortLabel: 'Karakter',
    division: 'naratif',
    description: 'Kejelasan keinginan tokoh, empati penonton, dan konsistensi tindakan.',
  },
  {
    id: 'tema',
    label: 'Tema & pesan',
    shortLabel: 'Tema',
    division: 'naratif',
    description: 'Kedalaman gagasan tanpa menggurui; resonansi makna setelah video berakhir.',
  },
  {
    id: 'performa',
    label: 'Performa pemain',
    shortLabel: 'Performa',
    division: 'penyutradaraan',
    description: 'Keaslian ekspresi, intonasi, bahasa tubuh, dan presisi emosi di frame dekat.',
  },
  {
    id: 'visi',
    label: 'Visi sutradara',
    shortLabel: 'Visi',
    division: 'penyutradaraan',
    description: 'Konsistensi gaya, kontrol nada, dan kejelasan suara artistik pembuat karya.',
  },
  {
    id: 'komposisi',
    label: 'Komposisi & kamera',
    shortLabel: 'Komposisi',
    division: 'sinematografi',
    description: 'Penguasaan rasio 9:16, ruang vertikal, pergerakan kamera, dan kedalaman bidang.',
  },
  {
    id: 'pencahayaan',
    label: 'Pencahayaan & warna',
    shortLabel: 'Cahaya',
    division: 'sinematografi',
    description: 'Motivasi cahaya, kontras, akurasi skin tone, dan disiplin color grading.',
  },
  {
    id: 'artistik',
    label: 'Tata artistik',
    shortLabel: 'Artistik',
    division: 'sinematografi',
    description: 'Detail lokasi, properti, kostum, tekstur ruang, dan kredibilitas dunia cerita.',
  },
  {
    id: 'editing',
    label: 'Editing',
    shortLabel: 'Editing',
    division: 'sinematografi',
    description: 'Presisi potongan, pacing vertikal, kontinuitas arah pandang, dan ekonomi durasi.',
  },
  {
    id: 'suara',
    label: 'Desain suara & musik',
    shortLabel: 'Suara',
    division: 'sinematografi',
    description: 'Kebersihan dialog, lapisan ambience/foley, dinamika sunyi, dan relevansi musik.',
  },
  {
    id: 'hiburan',
    label: 'Daya tarik hiburan & emosi',
    shortLabel: 'Emosi',
    division: 'dampak',
    description: 'Kemampuan menahan perhatian hingga detik terakhir dan meninggalkan bekas rasa.',
  },
  {
    id: 'target',
    label: 'Kesesuaian target & format',
    shortLabel: 'Format',
    division: 'dampak',
    description: 'Efektivitas konsumsi layar ponsel, safe zone antarmuka, keterbacaan teks, dan audiens.',
  },
  {
    id: 'budaya',
    label: 'Dampak budaya & representasi',
    shortLabel: 'Budaya',
    division: 'dampak',
    description: 'Kepekaan konteks sosial, autentisitas lokal, dan keberagaman tanpa stereotip dangkal.',
  },
];

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(10, Math.round(value * 10) / 10));
}

export function createEmptyCriteria(): Record<CriterionId, CriterionEntry> {
  const entries = {} as Record<CriterionId, CriterionEntry>;
  for (const c of CRITERIA) {
    entries[c.id] = { score: 0, note: '' };
  }
  return entries;
}

export function createEmptyVideo(id: VideoSlotId): VideoEvaluation {
  return {
    id,
    title: '',
    creator: '',
    durationSec: null,
    width: null,
    height: null,
    aspectLabel: '—',
    targetAudience: '',
    contextNotes: '',
    posterUrl: null,
    fileName: null,
    fileSizeBytes: null,
    fileMimeType: null,
    source: 'empty',
    evaluatedAt: null,
    verdictLabel: null,
    headlineCritique: '',
    summaryCritique: '',
    strengths: [],
    flaws: [],
    actionableFixes: [],
    timestampNotes: [],
    criteria: createEmptyCriteria(),
  };
}

export function createInitialVideos(): VideoEvaluation[] {
  return SLOT_IDS.map((id) => createEmptyVideo(id));
}

export function countScoredCriteria(criteria: Record<CriterionId, CriterionEntry>): number {
  let count = 0;
  for (const c of CRITERIA) {
    const score = criteria[c.id]?.score ?? 0;
    if (score >= 1) count += 1;
  }
  return count;
}

export function computeVideoTotal(criteria: Record<CriterionId, CriterionEntry>): number {
  let sum = 0;
  for (const c of CRITERIA) {
    const score = criteria[c.id]?.score ?? 0;
    if (score >= 1) sum += score;
  }
  return Math.round(sum * 10) / 10;
}

export function computeVideoAverage(criteria: Record<CriterionId, CriterionEntry>): number {
  const scored = countScoredCriteria(criteria);
  if (scored === 0) return 0;
  const total = computeVideoTotal(criteria);
  return Math.round((total / scored) * 100) / 100;
}

export function computeDivisionAverage(
  criteria: Record<CriterionId, CriterionEntry>,
  divisionId: DivisionId,
): number {
  const items = CRITERIA.filter((c) => c.division === divisionId);
  let sum = 0;
  let count = 0;
  for (const c of items) {
    const s = criteria[c.id]?.score ?? 0;
    if (s >= 1) {
      sum += s;
      count += 1;
    }
  }
  if (count === 0) return 0;
  return Math.round((sum / count) * 100) / 100;
}

export function deriveSelectionStatus(average: number, scoredCount: number): SelectionStatus | null {
  if (scoredCount === 0) return null;
  if (average >= 8.0) return 'Seleksi Resmi';
  if (average >= 7.0) return 'Pujian Khusus';
  if (average >= 5.5) return 'Catatan Revisi';
  return 'Tidak Lolos';
}

export function getScoreBandLabel(score: number): string {
  if (score <= 0) return 'Belum Dinilai';
  if (score >= 8.5) return 'Luar Biasa';
  if (score >= 7.5) return 'Kuat';
  if (score >= 6.5) return 'Solid';
  if (score >= 5.5) return 'Cukup';
  if (score >= 4.0) return 'Lemah';
  return 'Kritis';
}

export function computeRankedVideos(videos: VideoEvaluation[]): RankedVideo[] {
  const computed = videos.map((video) => {
    const scoredCount = countScoredCriteria(video.criteria);
    const total = computeVideoTotal(video.criteria);
    const average = computeVideoAverage(video.criteria);
    const divisionAverages: Record<DivisionId, number> = {
      naratif: computeDivisionAverage(video.criteria, 'naratif'),
      penyutradaraan: computeDivisionAverage(video.criteria, 'penyutradaraan'),
      sinematografi: computeDivisionAverage(video.criteria, 'sinematografi'),
      dampak: computeDivisionAverage(video.criteria, 'dampak'),
    };
    return { video, total, average, scoredCount, divisionAverages };
  });

  // Sort evaluated videos first by average descending, then total descending, then slot ID ascending
  computed.sort((a, b) => {
    const aEval = a.scoredCount > 0 ? 1 : 0;
    const bEval = b.scoredCount > 0 ? 1 : 0;
    if (aEval !== bEval) return bEval - aEval;
    if (b.average !== a.average) return b.average - a.average;
    if (b.total !== a.total) return b.total - a.total;
    return a.video.id.localeCompare(b.video.id);
  });

  let currentRank = 0;
  let lastAvg: number | null = null;
  return computed.map((item, idx) => {
    if (item.scoredCount === 0) {
      return { ...item, rank: 0 };
    }
    if (lastAvg === null || item.average !== lastAvg) {
      currentRank = idx + 1;
      lastAvg = item.average;
    }
    return { ...item, rank: currentRank };
  });
}

export function computeBatchCriterionAverages(
  videos: VideoEvaluation[],
): Record<CriterionId, number> {
  const result = {} as Record<CriterionId, number>;
  for (const c of CRITERIA) {
    let sum = 0;
    let count = 0;
    for (const v of videos) {
      const s = v.criteria[c.id]?.score ?? 0;
      if (s >= 1) {
        sum += s;
        count += 1;
      }
    }
    result[c.id] = count === 0 ? 0 : Math.round((sum / count) * 100) / 100;
  }
  return result;
}

export function computeCategoryWinners(
  videos: VideoEvaluation[],
): Array<{ division: DivisionDef; videoId: VideoSlotId; title: string; score: number }> {
  const evaluated = videos.filter((v) => countScoredCriteria(v.criteria) > 0);
  if (evaluated.length === 0) return [];

  const winners: Array<{
    division: DivisionDef;
    videoId: VideoSlotId;
    title: string;
    score: number;
  }> = [];

  for (const division of DIVISIONS) {
    let best: VideoEvaluation | null = null;
    let bestScore = -1;
    for (const v of evaluated) {
      const s = computeDivisionAverage(v.criteria, division.id);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    if (best && bestScore > 0) {
      winners.push({
        division,
        videoId: best.id,
        title: best.title || `Video ${best.id}`,
        score: bestScore,
      });
    }
  }
  return winners;
}

export function formatScore(score: number): string {
  if (!score || score <= 0) return '—';
  return score.toFixed(1);
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function generateMarkdownReport(videos: VideoEvaluation[]): string {
  const ranked = computeRankedVideos(videos);
  const evaluated = ranked.filter((r) => r.scoredCount > 0);
  const lines: string[] = [
    '# Laporan Penjurian Festival Film Vertikal — Layar Juri',
    '',
    `Tanggal cetak: ${new Date().toISOString().slice(0, 10)}`,
    `Karya dinilai: ${evaluated.length} dari ${videos.length}`,
    '',
  ];

  if (evaluated.length === 0) {
    lines.push('Belum ada video yang dinilai.');
    return lines.join('\n');
  }

  lines.push('## Ringkasan Peringkat');
  lines.push('');
  lines.push('| Peringkat | Slot | Judul | Rata-rata | Total (140) | Keputusan |');
  lines.push('| :--- | :--- | :--- | :---: | :---: | :--- |');
  for (const r of evaluated) {
    const label = r.video.verdictLabel || deriveSelectionStatus(r.average, r.scoredCount) || '—';
    lines.push(
      `| #${r.rank} | Video ${r.video.id} | ${r.video.title || `Video ${r.video.id}`} | ${r.average.toFixed(2)} | ${r.total.toFixed(1)} | ${label} |`,
    );
  }
  lines.push('');

  for (const r of evaluated) {
    const v = r.video;
    const status = v.verdictLabel || deriveSelectionStatus(r.average, r.scoredCount) || '—';
    lines.push(`---`);
    lines.push('');
    lines.push(`## Video ${v.id}: ${v.title || 'Tanpa Judul'} (${r.average.toFixed(2)}/10 — ${status})`);
    if (v.creator) lines.push(`Sutradara / Kreator: ${v.creator}`);
    if (v.source === 'simulation') lines.push(`*Catatan: Data simulasi ilustratif.*`);
    lines.push('');
    if (v.headlineCritique) {
      lines.push(`> "${v.headlineCritique}"`);
      lines.push('');
    }
    if (v.summaryCritique) {
      lines.push(v.summaryCritique);
      lines.push('');
    }
    lines.push('### Rincian 14 Kriteria');
    lines.push('');
    for (const c of CRITERIA) {
      const entry = v.criteria[c.id];
      const sc = entry?.score > 0 ? `${entry.score}/10` : '—';
      lines.push(`- **${c.label}**: ${sc}${entry?.note ? ` — ${entry.note}` : ''}`);
    }
    lines.push('');
    if (v.strengths.length > 0) {
      lines.push('### Kekuatan');
      for (const s of v.strengths) lines.push(`- ${s}`);
      lines.push('');
    }
    if (v.flaws.length > 0) {
      lines.push('### Kelemahan Utama');
      for (const f of v.flaws) lines.push(`- ${f}`);
      lines.push('');
    }
    if (v.actionableFixes.length > 0) {
      lines.push('### Revisi Prioritas');
      for (const fx of v.actionableFixes) lines.push(`- ${fx}`);
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function generateCsvReport(videos: VideoEvaluation[]): string {
  const esc = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const ranked = computeRankedVideos(videos);
  const headers = [
    'Peringkat',
    'Slot',
    'Judul',
    'Kreator',
    'Sumber',
    'Rata-rata',
    'Total',
    'Keputusan',
    ...CRITERIA.map((c) => c.label),
  ];

  const rows = ranked.map((r) => [
    r.rank > 0 ? r.rank : '',
    `Video ${r.video.id}`,
    r.video.title || '',
    r.video.creator || '',
    r.video.source,
    r.scoredCount > 0 ? r.average.toFixed(2) : '',
    r.scoredCount > 0 ? r.total.toFixed(1) : '',
    r.video.verdictLabel || deriveSelectionStatus(r.average, r.scoredCount) || '',
    ...CRITERIA.map((c) => {
      const s = r.video.criteria[c.id]?.score ?? 0;
      return s > 0 ? s : '';
    }),
  ]);

  return [headers.map(esc).join(','), ...rows.map((row) => row.map(esc).join(','))].join('\n');
}
