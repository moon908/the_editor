/// <reference lib="webworker" />

import type {
  PhotoEnhanceOptions,
  ScanEnhanceOptions,
} from "../lib/image-and-ocr-engine";

type WorkerRequest =
  | {
      id: number;
      kind: "scan";
      file: File;
      options: ScanEnhanceOptions;
    }
  | {
      id: number;
      kind: "photo";
      file: File;
      options: PhotoEnhanceOptions;
    };

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function applyUnsharpMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number
): void {
  if (amount <= 0) return;
  const strength = (amount / 100) * 1.6;
  const copy = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        const neighbors =
          (copy[((y - 1) * width + x) * 4 + c] +
            copy[((y + 1) * width + x) * 4 + c] +
            copy[(y * width + (x - 1)) * 4 + c] +
            copy[(y * width + (x + 1)) * 4 + c]) *
          0.25;
        data[idx + c] = clampByte(center + strength * (center - neighbors));
      }
    }
  }
}

function applyFastDenoise(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number
): void {
  if (amount <= 0) return;
  const blend = (amount / 100) * 0.75;
  const threshold = 28;
  const copy = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        let sum = center;
        let count = 1;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nVal = copy[((y + dy) * width + (x + dx)) * 4 + c];
            if (Math.abs(nVal - center) < threshold) {
              sum += nVal;
              count++;
            }
          }
        }
        const avg = sum / count;
        data[idx + c] = clampByte(center * (1 - blend) + avg * blend);
      }
    }
  }
}

async function processScan(file: File, options: ScanEnhanceOptions) {
  const bitmap = await createImageBitmap(file);
  const rotated = options.rotation === 90 || options.rotation === 270;
  const targetW = rotated ? bitmap.height : bitmap.width;
  const targetH = rotated ? bitmap.width : bitmap.height;

  const maxDim = 2400;
  const scale = Math.min(1, maxDim / Math.max(targetW, targetH));
  const w = Math.max(1, Math.round(targetW * scale));
  const h = Math.max(1, Math.round(targetH * scale));

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("OffscreenCanvas 2D context unavailable.");

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((options.rotation * Math.PI) / 180);
  const drawW = rotated ? h : w;
  const drawH = rotated ? w : h;
  ctx.drawImage(bitmap, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  bitmap.close();

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  let bgGrid: Float32Array | null = null;
  const gridStep = 16;
  const gw = Math.ceil(w / gridStep);
  const gh = Math.ceil(h / gridStep);

  if (options.mode === "magic" || options.mode === "bw") {
    bgGrid = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        let maxLum = 180;
        const yEnd = Math.min(h, (gy + 1) * gridStep);
        const xEnd = Math.min(w, (gx + 1) * gridStep);
        for (let y = gy * gridStep; y < yEnd; y += 2) {
          for (let x = gx * gridStep; x < xEnd; x += 2) {
            const idx = (y * w + x) * 4;
            const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
            if (lum > maxLum) maxLum = lum;
          }
        }
        bgGrid[gy * gw + gx] = maxLum;
      }
    }
  }

  const contrastFactor =
    (259 * (options.contrast * 1.5 + 255)) / (255 * (259 - options.contrast * 1.5));
  const brightOffset = options.brightness * 1.8;

  for (let y = 0; y < h; y++) {
    const gy = Math.min(gh - 1, Math.floor(y / gridStep));
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];

      if (bgGrid) {
        const gx = Math.min(gw - 1, Math.floor(x / gridStep));
        const localBg = bgGrid[gy * gw + gx] || 255;
        const norm = 250 / Math.max(90, localBg);
        r = Math.min(255, r * norm);
        g = Math.min(255, g * norm);
        b = Math.min(255, b * norm);
      }

      if (options.mode === "grayscale" || options.mode === "bw") {
        let lum = 0.299 * r + 0.587 * g + 0.114 * b;
        lum = contrastFactor * (lum - 128) + 128 + brightOffset;
        if (options.mode === "bw") {
          lum = lum > 168 ? 255 : lum < 95 ? 0 : ((lum - 95) / 73) * 255;
        }
        const v = clampByte(lum);
        data[idx] = v;
        data[idx + 1] = v;
        data[idx + 2] = v;
      } else if (options.mode === "magic") {
        r = contrastFactor * (r - 128) + 128 + brightOffset;
        g = contrastFactor * (g - 128) + 128 + brightOffset;
        b = contrastFactor * (b - 128) + 128 + brightOffset;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum > 205) {
          const boost = (lum - 205) * 0.9;
          r += boost;
          g += boost;
          b += boost;
        }
        data[idx] = clampByte(r);
        data[idx + 1] = clampByte(g);
        data[idx + 2] = clampByte(b);
      } else {
        data[idx] = clampByte(contrastFactor * (r - 128) + 128 + brightOffset);
        data[idx + 1] = clampByte(contrastFactor * (g - 128) + 128 + brightOffset);
        data[idx + 2] = clampByte(contrastFactor * (b - 128) + 128 + brightOffset);
      }
    }
  }

  applyUnsharpMask(data, w, h, options.sharpness);
  ctx.putImageData(imageData, 0, 0);

  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.92 });
  return { blob, width: w, height: h };
}

async function processPhoto(file: File, options: PhotoEnhanceOptions) {
  const bitmap = await createImageBitmap(file);
  const maxBase = 2000;
  const baseScale = Math.min(1, maxBase / Math.max(bitmap.width, bitmap.height));
  const baseW = Math.max(1, Math.round(bitmap.width * baseScale));
  const baseH = Math.max(1, Math.round(bitmap.height * baseScale));

  const targetW = baseW * options.scale;
  const targetH = baseH * options.scale;

  const canvas = new OffscreenCanvas(targetW, targetH);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("OffscreenCanvas 2D context unavailable.");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imageData.data;

  applyFastDenoise(data, targetW, targetH, options.denoise);

  let minR = 255, minG = 255, minB = 255;
  let maxR = 0, maxG = 0, maxB = 0;
  if (options.autoEnhance) {
    const step = Math.max(1, Math.floor((targetW * targetH) / 40000));
    for (let i = 0; i < data.length; i += 4 * step) {
      if (data[i] < minR) minR = data[i];
      if (data[i + 1] < minG) minG = data[i + 1];
      if (data[i + 2] < minB) minB = data[i + 2];
      if (data[i] > maxR) maxR = data[i];
      if (data[i + 1] > maxG) maxG = data[i + 1];
      if (data[i + 2] > maxB) maxB = data[i + 2];
    }
    minR = Math.min(minR, 40);
    minG = Math.min(minG, 40);
    minB = Math.min(minB, 40);
    maxR = Math.max(maxR, 215);
    maxG = Math.max(maxG, 215);
    maxB = Math.max(maxB, 215);
  }

  const contrastFactor =
    (259 * (options.contrast * 1.4 + 255)) / (255 * (259 - options.contrast * 1.4));
  const brightOffset = options.brightness * 1.6;
  const vib = options.vibrance / 100;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (options.autoEnhance) {
      r = ((r - minR) / Math.max(1, maxR - minR)) * 255;
      g = ((g - minG) / Math.max(1, maxG - minG)) * 255;
      b = ((b - minB) / Math.max(1, maxB - minB)) * 255;
    }

    r = contrastFactor * (r - 128) + 128 + brightOffset;
    g = contrastFactor * (g - 128) + 128 + brightOffset;
    b = contrastFactor * (b - 128) + 128 + brightOffset;

    if (vib !== 0) {
      const maxC = Math.max(r, g, b);
      const avg = (r + g + b) / 3;
      const amt = ((Math.abs(maxC - avg) * 2) / 255) * vib;
      r += (maxC - r) * -amt + (r - avg) * vib * 0.6;
      g += (maxC - g) * -amt + (g - avg) * vib * 0.6;
      b += (maxC - b) * -amt + (b - avg) * vib * 0.6;
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }

  applyUnsharpMask(data, targetW, targetH, options.sharpness);
  ctx.putImageData(imageData, 0, 0);

  const blob = await canvas.convertToBlob({ type: "image/png" });
  return { blob, width: targetW, height: targetH };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    const result =
      req.kind === "scan"
        ? await processScan(req.file, req.options)
        : await processPhoto(req.file, req.options);
    self.postMessage({ id: req.id, ok: true, ...result });
  } catch (err) {
    self.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : "Worker processing failed.",
    });
  }
};
