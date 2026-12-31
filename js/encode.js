// 逐格渲染 → H.264 MP4（瀏覽器內建編碼器，不需要伺服器）
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, canEncodeVideo } from '../vendor/libs.js';

export const FPS = 30;

/** 回傳可用的輸出尺寸；裝置不支援 1080p 時退到 720p */
export async function pickSize(tall, prefer = 1080) {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const s of [1080, 720].filter((v) => v <= prefer)) {
    const l = s * 16 / 9, [w, h] = tall ? [s, l] : [l, s];
    if (await canEncodeVideo('avc', { width: w, height: h, bitrate: rate(s) })) return { w, h, short: s };
  }
  return null;
}
const rate = (s) => (s >= 1080 ? 12e6 : 6e6);

export async function encode({ canvas, seconds, paint, signal, onProgress }) {
  const frames = Math.round(seconds * FPS);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: rate(Math.min(canvas.width, canvas.height)), keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  try {
    await output.start();
    let breath = performance.now();
    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted();
      paint(i / FPS, i === frames - 1);
      await source.add(i / FPS, 1 / FPS);
      if (performance.now() - breath > 60) { // 讓畫面與取消按鈕保持回應
        onProgress?.((i + 1) / frames);
        await new Promise((r) => setTimeout(r));
        breath = performance.now();
      }
    }
    await output.finalize();
  } catch (e) {
    if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel().catch(() => {});
    throw e;
  }
  onProgress?.(1);
  return new Blob([output.target.buffer], { type: 'video/mp4' });
}
