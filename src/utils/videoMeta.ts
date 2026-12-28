export interface VideoMetadataResult {
  durationSec: number | null;
  width: number | null;
  height: number | null;
  aspectLabel: string;
  posterUrl: string | null;
}

export function describeAspectRatio(width: number | null, height: number | null): string {
  if (!width || !height || width <= 0 || height <= 0) return '—';
  const ratio = width / height;
  if (Math.abs(ratio - 9 / 16) < 0.08) return '9:16 Vertikal';
  if (Math.abs(ratio - 4 / 5) < 0.08) return '4:5 Potret';
  if (Math.abs(ratio - 1) < 0.08) return '1:1 Persegi';
  if (ratio < 1) return `Vertikal (${width}×${height})`;
  if (Math.abs(ratio - 16 / 9) < 0.08) return '16:9 Lanskap';
  return `Lanskap (${width}×${height})`;
}

export async function extractVideoMetadata(file: File): Promise<VideoMetadataResult> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    let settled = false;
    const finish = (result: VideoMetadataResult) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      finish({
        durationSec: Number.isFinite(video.duration) ? video.duration : null,
        width: video.videoWidth || null,
        height: video.videoHeight || null,
        aspectLabel: describeAspectRatio(video.videoWidth || null, video.videoHeight || null),
        posterUrl: null,
      });
    }, 6000);

    video.onloadedmetadata = () => {
      const targetTime = Number.isFinite(video.duration) && video.duration > 1.2 ? 0.8 : 0.1;
      try {
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timer);
        finish({
          durationSec: Number.isFinite(video.duration) ? video.duration : null,
          width: video.videoWidth || null,
          height: video.videoHeight || null,
          aspectLabel: describeAspectRatio(video.videoWidth || null, video.videoHeight || null),
          posterUrl: null,
        });
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      let posterUrl: string | null = null;
      try {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w > 0 && h > 0) {
          const maxEdge = 540;
          const scale = Math.min(1, maxEdge / Math.max(w, h));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            posterUrl = canvas.toDataURL('image/jpeg', 0.8);
          }
        }
      } catch {
        posterUrl = null;
      }
      finish({
        durationSec: Number.isFinite(video.duration) ? video.duration : null,
        width: video.videoWidth || null,
        height: video.videoHeight || null,
        aspectLabel: describeAspectRatio(video.videoWidth || null, video.videoHeight || null),
        posterUrl,
      });
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finish({
        durationSec: null,
        width: null,
        height: null,
        aspectLabel: '—',
        posterUrl: null,
      });
    };
  });
}
