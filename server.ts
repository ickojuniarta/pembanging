import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const INLINE_VIDEO_BYTES = 15 * 1024 * 1024; // <= 15 MB sent inline for lowest latency
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // up to 100 MB via Gemini Files API

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/mpeg',
]);

const uploadDir = path.join(os.tmpdir(), 'layar-juri-uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.mp4';
      const safeExt = /^[.a-z0-9]{2,6}$/.test(ext) ? ext : '.mp4';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: {
    fileSize: MAX_VIDEO_BYTES,
  },
});

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const JURY_SYSTEM_INSTRUCTION = `Anda adalah ketua dewan juri festival film pendek independen yang terkenal jujur, tajam, objektif, dan tanpa basa-basi (sekelas kurator Jogja-NETPAC Asian Film Festival, Cannes Short Film Corner, dan Clermont-Ferrand).

Tugas Anda adalah mengkritik video pendek berformat vertikal/Reels secara menyeluruh dalam Bahasa Indonesia yang tajam, profesional, dan langsung ke inti masalah.

Aturan penilaian:
- Gunakan skala penuh 1–10 (bukan nilai aman 7–8 semua!).
  - 1–3: gagal teknis atau naratif parah.
  - 4–5: lemah, klise, atau setengah matang.
  - 6: cukup, layak tapi belum istimewa.
  - 7: solid, ada kelebihan jelas namun masih punya cacat nyata.
  - 8: kuat, standar kompetisi festival serius.
  - 9–10: luar biasa, sangat jarang diberikan; hanya untuk karya yang benar-benar matang dan orisinal.
- Setiap kritik harus merujuk pada bukti konkret di video (komposisi frame, pergerakan kamera, kualitas cahaya/skin tone, kontinuitas editing, kebersihan audio/dialog/foley, musik, ritme hook 3 detik awal, performa ekspresi, dan keaslian budaya).
- DILARANG memuji berlebihan atau berbasa-basi. Sebutkan kelemahan paling fatal secara terang-terangan.
- Jika audio rusak, pecah, atau kosong, katakan jujur dan jatuhkan skor "Desain suara & musik".
- Jika video hanya montage estetis tanpa cerita/konflik, jatuhkan skor Premis, Struktur, dan Karakter.
- Tentukan verdictLabel secara ketat dari salah satu opsi persis berikut: "Seleksi Resmi", "Pujian Khusus", "Catatan Revisi", atau "Tidak Lolos".`;

const CRITERION_KEYS = [
  'premis',
  'struktur',
  'karakter',
  'tema',
  'performa',
  'visi',
  'komposisi',
  'pencahayaan',
  'artistik',
  'editing',
  'suara',
  'hiburan',
  'target',
  'budaya',
] as const;

const CRITIQUE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    verdictLabel: {
      type: 'string',
      enum: ['Seleksi Resmi', 'Pujian Khusus', 'Catatan Revisi', 'Tidak Lolos'],
    },
    headlineCritique: {
      type: 'string',
      description: 'Satu kalimat kritik tajam dan lugas (maks 22 kata) yang merangkum inti kualitas dan cacat utama video.',
    },
    summaryCritique: {
      type: 'string',
      description: 'Paragraf kritik objektif dewan juri sepanjang 3–5 kalimat tanpa basa-basi.',
    },
    strengths: {
      type: 'array',
      items: { type: 'string' },
      description: '2–4 kekuatan konkret yang benar-benar tampak atau terdengar di video.',
    },
    flaws: {
      type: 'array',
      items: { type: 'string' },
      description: '2–4 kelemahan nyata paling mengganggu tanpa eufemisme.',
    },
    actionableFixes: {
      type: 'array',
      items: { type: 'string' },
      description: '2–3 saran revisi teknis atau naratif yang langsung bisa dieksekusi di meja editing atau syuting ulang.',
    },
    timestampNotes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          timecode: { type: 'string', description: 'Format MM:SS' },
          observation: { type: 'string' },
          type: { type: 'string', enum: ['strength', 'flaw', 'note'] },
        },
        required: ['timecode', 'observation', 'type'],
      },
      description: '3–5 catatan spesifik berdasarkan stempel waktu video.',
    },
    criteria: {
      type: 'object',
      properties: Object.fromEntries(
        CRITERION_KEYS.map((key) => [
          key,
          {
            type: 'object',
            properties: {
              score: { type: 'integer', description: 'Nilai bulat 1 sampai 10 secara objektif.' },
              note: { type: 'string', description: 'Alasan jujur 1 kalimat berdasarkan bukti visual/audio.' },
            },
            required: ['score', 'note'],
          },
        ]),
      ),
      required: [...CRITERION_KEYS],
    },
  },
  required: [
    'verdictLabel',
    'headlineCritique',
    'summaryCritique',
    'strengths',
    'flaws',
    'actionableFixes',
    'timestampNotes',
    'criteria',
  ],
};

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|\b403\b/i.test(raw)) {
    return {
      status: 403,
      message: 'Kunci layanan AI tidak valid atau tidak memiliki izin. Periksa konfigurasi di panel Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|\b429\b|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'Kuota analisis AI sedang penuh atau mencapai batas laju. Tunggu beberapa saat lalu coba lagi.',
    };
  }
  if (/LIMIT_FILE_SIZE|too large|payload/i.test(raw)) {
    return {
      status: 413,
      message: 'Ukuran file video melebihi batas maksimal 100 MB. Kompres atau potong klip terlebih dahulu lalu unggah kembali.',
    };
  }
  return {
    status: 500,
    message: `Gagal menganalisis video: ${raw}`,
  };
}

function normalizeMime(file: Express.Multer.File): string | null {
  const mime = (file.mimetype || '').toLowerCase();
  if (ALLOWED_VIDEO_MIMES.has(mime)) {
    return mime === 'video/x-m4v' ? 'video/mp4' : mime;
  }
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext === '.mp4' || ext === '.m4v') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mov') return 'video/quicktime';
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(getGeminiClient()) });
  });

  app.post('/api/critique', (req, res) => {
    upload.single('video')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        const info = formatGeminiError(uploadErr);
        res.status(info.status).json({ error: info.message });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Tidak ada file video yang dikirim. Unggah file MP4, MOV, atau WebM (maks. 100 MB).' });
        return;
      }

      const tempPath = file.path;
      const cleanupLocal = async () => {
        if (tempPath) {
          await fs.promises.unlink(tempPath).catch(() => {});
        }
      };

      const mimeType = normalizeMime(file);
      if (!mimeType) {
        await cleanupLocal();
        res.status(400).json({ error: 'Format file tidak didukung. Gunakan video MP4, MOV, atau WebM.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        await cleanupLocal();
        res.status(503).json({
          error: 'Kunci API layanan AI belum tersedia di server. Periksa panel Settings > Secrets.',
        });
        return;
      }

      const slotId = typeof req.body?.slotId === 'string' ? req.body.slotId.slice(0, 2) : 'A';
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
      const creator = typeof req.body?.creator === 'string' ? req.body.creator.trim().slice(0, 100) : '';
      const targetAudience = typeof req.body?.targetAudience === 'string' ? req.body.targetAudience.trim().slice(0, 200) : '';
      const contextNotes = typeof req.body?.contextNotes === 'string' ? req.body.contextNotes.trim().slice(0, 600) : '';

      const promptText = [
        `Evaluasi Video ${slotId}${title ? ` ("${title}")` : ''} ini untuk proyek sinematografi berformat vertikal/Reels.`,
        creator ? `Kreator / Sutradara: ${creator}.` : '',
        targetAudience ? `Target audiens yang dimaksud: ${targetAudience}.` : '',
        contextNotes ? `Catatan konteks produksi dari pembuat: ${contextNotes}.` : '',
        'Tonton seluruh alur visual, gerakan kamera, pencahayaan, tata artistik, potongan editing, dan dengarkan audio/dialog/musik dari awal hingga akhir.',
        'Berikan nilai 1–10 secara tegas dan objektif untuk ke-14 kriteria berikut:',
        '1. premis (Premis & orisinalitas)',
        '2. struktur (Struktur & alur)',
        '3. karakter (Karakter & motivasi)',
        '4. tema (Tema & pesan)',
        '5. performa (Performa pemain)',
        '6. visi (Visi sutradara)',
        '7. komposisi (Komposisi & kamera)',
        '8. pencahayaan (Pencahayaan & warna)',
        '9. artistik (Tata artistik)',
        '10. editing (Editing)',
        '11. suara (Desain suara & musik)',
        '12. hiburan (Daya tarik hiburan & emosi)',
        '13. target (Kesesuaian target & format)',
        '14. budaya (Dampak budaya & representasi)',
      ]
        .filter(Boolean)
        .join('\n');

      let remoteFileName: string | null = null;
      try {
        let videoBlock:
          | { type: 'video'; mime_type: string; data: string }
          | { type: 'video'; mime_type: string; uri: string };

        if (file.size <= INLINE_VIDEO_BYTES) {
          const buffer = await fs.promises.readFile(tempPath);
          videoBlock = {
            type: 'video',
            mime_type: mimeType,
            data: buffer.toString('base64'),
          };
        } else {
          // Upload large video directly from temp disk via Gemini Files API
          let uploaded = await ai.files.upload({
            file: tempPath,
            config: {
              mimeType,
              displayName: `layar-juri-${slotId}-${Date.now()}`,
            },
          });
          remoteFileName = uploaded.name || null;

          // Poll until Gemini finishes processing video frames & audio
          const maxPolls = 60; // up to ~150s
          for (let attempt = 0; attempt < maxPolls; attempt += 1) {
            const state = String(uploaded.state || '').toUpperCase();
            if (state === 'ACTIVE') break;
            if (state === 'FAILED') {
              throw new Error('Pemrosesan file video gagal di layanan AI.');
            }
            if (!remoteFileName) break;
            await new Promise((r) => setTimeout(r, 2500));
            uploaded = await ai.files.get({ name: remoteFileName });
          }

          if (String(uploaded.state || '').toUpperCase() !== 'ACTIVE' || !uploaded.uri) {
            throw new Error('Waktu tunggu pemrosesan video besar habis. Coba ulangi beberapa saat lagi.');
          }

          videoBlock = {
            type: 'video',
            mime_type: mimeType,
            uri: uploaded.uri,
          };
        }

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: JURY_SYSTEM_INSTRUCTION,
          input: [
            videoBlock,
            {
              type: 'text',
              text: promptText,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: CRITIQUE_JSON_SCHEMA,
          },
          store: false,
        });

        const rawText = interaction.output_text?.trim();
        if (!rawText) {
          res.status(502).json({ error: 'Respons analisis kosong dari model AI. Silakan ulangi.' });
          return;
        }

        const parsed = JSON.parse(rawText);
        // Clamp scores defensively to integer 1..10
        for (const key of CRITERION_KEYS) {
          if (parsed.criteria && parsed.criteria[key]) {
            const num = Number(parsed.criteria[key].score);
            parsed.criteria[key].score = Number.isFinite(num)
              ? Math.max(1, Math.min(10, Math.round(num)))
              : 5;
          }
        }
        res.json({
          critique: parsed,
          evaluatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.error('Critique API error:', err);
        const info = formatGeminiError(err);
        res.status(info.status).json({ error: info.message });
      } finally {
        if (remoteFileName) {
          await ai.files.delete({ name: remoteFileName }).catch(() => {});
        }
        await cleanupLocal();
      }
    });
  });

  app.post('/api/synthesis', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Kunci API layanan AI belum tersedia di server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const entries = req.body?.entries;
    if (!Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Belum ada data video yang dinilai untuk dirangkum.' });
      return;
    }

    try {
      const compactSummary = JSON.stringify(entries.slice(0, 6));
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Anda adalah ketua dewan juri festival film pendek vertikal. Tulis ringkasan musyawarah akhir (3 paragraf tajam, tanpa markdown header berlebihan, dalam Bahasa Indonesia lugas) yang membandingkan pemenang, karya terlemah, pola kekuatan/kelemahan kolektif dari seluruh batch, dan satu keputusan kuratorial yang tegas tanpa basa-basi.',
        input: `Berikut ringkasan skor dan kritik karya yang sudah dinilai:\n${compactSummary}\n\nBuat sintesis perbandingan akhir dewan juri secara sangat objektif.`,
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Sintesis dewan juri gagal dihasilkan.' });
        return;
      }

      res.json({ synthesis: text, generatedAt: new Date().toISOString() });
    } catch (err) {
      console.error('Synthesis API error:', err);
      const info = formatGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Layar Juri server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
