import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRITERIA,
  clampScore,
  computeBatchCriterionAverages,
  computeCategoryWinners,
  computeDivisionAverage,
  computeRankedVideos,
  computeVideoAverage,
  computeVideoTotal,
  createEmptyVideo,
  createInitialVideos,
  deriveSelectionStatus,
  formatDuration,
  generateCsvReport,
  generateMarkdownReport,
} from './rubric';

test('rubric defines all 14 exact user-requested criteria', () => {
  assert.equal(CRITERIA.length, 14);
  const labels = CRITERIA.map((c) => c.label);
  assert.ok(labels.includes('Premis & orisinalitas'));
  assert.ok(labels.includes('Struktur & alur'));
  assert.ok(labels.includes('Karakter & motivasi'));
  assert.ok(labels.includes('Tema & pesan'));
  assert.ok(labels.includes('Performa pemain'));
  assert.ok(labels.includes('Visi sutradara'));
  assert.ok(labels.includes('Komposisi & kamera'));
  assert.ok(labels.includes('Pencahayaan & warna'));
  assert.ok(labels.includes('Tata artistik'));
  assert.ok(labels.includes('Editing'));
  assert.ok(labels.includes('Desain suara & musik'));
  assert.ok(labels.includes('Daya tarik hiburan & emosi'));
  assert.ok(labels.includes('Kesesuaian target & format'));
  assert.ok(labels.includes('Dampak budaya & representasi'));
});

test('clampScore keeps numbers strictly within 0..10 rounded to 0.1', () => {
  assert.equal(clampScore(12), 10);
  assert.equal(clampScore(-3), 0);
  assert.equal(clampScore(7.36), 7.4);
  assert.equal(clampScore(Number.NaN), 0);
});

test('empty video reports zero scored count, zero total, and zero average', () => {
  const v = createEmptyVideo('A');
  assert.equal(computeVideoTotal(v.criteria), 0);
  assert.equal(computeVideoAverage(v.criteria), 0);
  assert.equal(computeDivisionAverage(v.criteria, 'naratif'), 0);
  assert.equal(deriveSelectionStatus(0, 0), null);
});

test('ranking handles ties, unevaluated slots, and selection statuses cleanly', () => {
  const videos = createInitialVideos();

  // Video B scores uniform 8
  for (const c of CRITERIA) videos[1].criteria[c.id] = { score: 8, note: '' };
  videos[1].title = 'Karya B';

  // Video D scores uniform 8 (tie with B)
  for (const c of CRITERIA) videos[3].criteria[c.id] = { score: 8, note: '' };
  videos[3].title = 'Karya D';

  // Video A scores uniform 6
  for (const c of CRITERIA) videos[0].criteria[c.id] = { score: 6, note: '' };
  videos[0].title = 'Karya A';

  const ranked = computeRankedVideos(videos);
  assert.equal(ranked[0].video.id, 'B');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].video.id, 'D');
  assert.equal(ranked[1].rank, 1); // tied for rank 1
  assert.equal(ranked[2].video.id, 'A');
  assert.equal(ranked[2].rank, 3); // competition ranking skips 2
  assert.equal(ranked[3].rank, 0); // unevaluated
  assert.equal(deriveSelectionStatus(ranked[0].average, ranked[0].scoredCount), 'Seleksi Resmi');
  assert.equal(deriveSelectionStatus(ranked[2].average, ranked[2].scoredCount), 'Catatan Revisi');
  assert.equal(deriveSelectionStatus(4.2, 14), 'Tidak Lolos');
});

test('category winners and batch averages ignore empty slots', () => {
  const videos = createInitialVideos();
  for (const c of CRITERIA) {
    videos[0].criteria[c.id] = { score: 6, note: '' };
    videos[2].criteria[c.id] = { score: 8, note: '' };
  }
  videos[0].criteria.komposisi.score = 10;
  videos[0].criteria.pencahayaan.score = 10;
  videos[0].criteria.artistik.score = 10;
  videos[0].criteria.editing.score = 10;
  videos[0].criteria.suara.score = 10;

  const winners = computeCategoryWinners(videos);
  const sinematografiWinner = winners.find((w) => w.division.id === 'sinematografi');
  const naratifWinner = winners.find((w) => w.division.id === 'naratif');
  assert.equal(sinematografiWinner?.videoId, 'A');
  assert.equal(naratifWinner?.videoId, 'C');

  const batchAvg = computeBatchCriterionAverages(videos);
  assert.equal(batchAvg.premis, 7);
  assert.equal(batchAvg.komposisi, 9);
});

test('report exporters escape CSV commas/quotes and format Markdown properly', () => {
  const videos = createInitialVideos();
  videos[0].title = 'Senja, "Kota" Lama';
  videos[0].creator = 'Rina';
  videos[0].headlineCritique = 'Atmosfer kuat, akhir menggantung.';
  for (const c of CRITERIA) videos[0].criteria[c.id] = { score: 7, note: 'Stabil.' };

  const md = generateMarkdownReport(videos);
  assert.ok(md.includes('Video A: Senja, "Kota" Lama'));
  assert.ok(md.includes('Premis & orisinalitas'));

  const csv = generateCsvReport(videos);
  assert.ok(csv.includes('"Senja, ""Kota"" Lama"'));
  assert.equal(formatDuration(83), '1:23');
});
