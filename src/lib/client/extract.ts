"use client";

/**
 * Reads the text of an uploaded medical record on the clinician's own device.
 * PDFs: the text layer is read with PDF.js; scanned pages fall back to OCR.
 * Images: OCR with Tesseract. Both engines are served from this app (/vendor), so the
 * record never leaves the device for reading.
 */

export type Progress = (stage: string, fraction?: number) => void;
export interface Extracted { text: string; method: "pdf-text" | "ocr" | "none"; pages?: number }

const MAX_PDF_PAGES = 40;
const MAX_OCR_PAGES = 8;

type TesseractWorker = { recognize: (img: HTMLCanvasElement | Blob) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> };

async function ocrWorker(onProgress?: Progress): Promise<TesseractWorker> {
  const { createWorker } = await import("tesseract.js");
  return (await createWorker("eng", 1, {
    workerPath: "/vendor/tesseract/worker.min.js",
    corePath: "/vendor/tesseract/core",
    langPath: "/vendor/tesseract/lang",
    gzip: true,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => onProgress?.(m.status === "recognizing text" ? "Reading text" : "Preparing text reader", m.progress),
  })) as unknown as TesseractWorker;
}

export function tidy(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export async function extractFromFile(file: File, onProgress?: Progress): Promise<Extracted> {
  if (file.type === "application/pdf") return extractPdf(file, onProgress);
  if (file.type.startsWith("image/")) {
    onProgress?.("Preparing text reader", 0);
    const w = await ocrWorker(onProgress);
    try {
      const { data } = await w.recognize(file);
      const text = tidy(data.text);
      return { text, method: text ? "ocr" : "none" };
    } finally { await w.terminate(); }
  }
  return { text: "", method: "none" };
}

async function extractPdf(file: File, onProgress?: Progress): Promise<Extracted> {
  onProgress?.("Opening PDF", 0);
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer())}).promise;
  const pages = Math.min(doc.numPages, MAX_PDF_PAGES);
  const parts: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = "";
    const lines: string[] = [];
    for (const item of content.items as { str?: string; hasEOL?: boolean }[]) {
      if (typeof item.str !== "string") continue;
      line += item.str;
      if (item.hasEOL) { lines.push(line); line = ""; } else if (item.str && !item.str.endsWith(" ")) line += " ";
    }
    if (line) lines.push(line);
    parts.push(lines.join("\n"));
    onProgress?.("Reading PDF text", i / pages);
  }
  const text = tidy(parts.join("\n\n"));
  // A scanned PDF has little or no text layer: read the page images instead.
  if (text.replace(/\s/g, "").length >= 40 * pages) return { text, method: "pdf-text", pages: doc.numPages };
  const w = await ocrWorker(onProgress);
  try {
    const ocr: string[] = [];
    const n = Math.min(doc.numPages, MAX_OCR_PAGES);
    for (let i = 1; i <= n; i++) {
      onProgress?.(`Reading scanned page ${i} of ${n}`, (i - 1) / n);
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const { data } = await w.recognize(canvas);
      ocr.push(data.text);
    }
    const t = tidy(ocr.join("\n\n"));
    return { text: t || text, method: t ? "ocr" : text ? "pdf-text" : "none", pages: doc.numPages };
  } finally { await w.terminate(); }
}
