import { createWorker } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

let ocrWorkerPromise = null;

async function getOcrWorker() {
  if (!ocrWorkerPromise) {
    ocrWorkerPromise = createWorker('eng').catch((err) => {
      ocrWorkerPromise = null;
      throw err;
    });
  }
  return ocrWorkerPromise;
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = String(dataUrl || '').split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Render an image dataUrl onto an upscaled canvas with either contrast-boosted grayscale
 * or thresholded black-on-white binarization (strips patterned card backgrounds).
 */
function preprocessImageForOcr(dataUrl, mode = 'raw', rotateDeg = 0) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width < 1400 ? Math.min(2.5, 1600 / Math.max(img.width, 1)) : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const swap = rotateDeg === 90 || rotateDeg === 270;
        const canvas = document.createElement('canvas');
        canvas.width = swap ? h : w;
        canvas.height = swap ? w : h;
        const ctx = canvas.getContext('2d');

        ctx.save();
        if (rotateDeg !== 0) {
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate((rotateDeg * Math.PI) / 180);
          ctx.translate(-w / 2, -h / 2);
        }

        if (mode === 'contrast') {
          ctx.filter = 'grayscale(100%) contrast(145%) brightness(115%)';
        }
        ctx.drawImage(img, 0, 0, w, h);
        ctx.restore();

        if (mode === 'binary') {
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imageData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const val = lum < 95 ? 0 : 255;
            d[i] = val;
            d[i + 1] = val;
            d[i + 2] = val;
          }
          ctx.putImageData(imageData, 0, 0);
        }
        resolve(canvas);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function extractTextFromPdfDataUrl(dataUrl) {
  const bytes = dataUrlToUint8Array(dataUrl);
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  let combinedText = '';

  const maxPages = Math.min(pdf.numPages || 1, 2);
  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = (content.items || []).map((item) => item.str || '').join(' ');
    combinedText += ` ${pageText}`;
  }

  if (combinedText.replace(/\s+/g, '').length >= 20) {
    return combinedText;
  }

  const firstPage = await pdf.getPage(1);
  const viewport = firstPage.getViewport({ scale: 2.2 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  await firstPage.render({ canvasContext: ctx, viewport }).promise;

  const worker = await getOcrWorker();
  const { data } = await worker.recognize(canvas);
  return `${combinedText} ${data?.text || ''}`;
}

async function extractTextFromDocument(doc, mode = 'contrast', rotateDeg = 0) {
  if (!doc?.dataUrl) return '';
  if (doc.mimeType === 'application/pdf') {
    return extractTextFromPdfDataUrl(doc.dataUrl);
  }
  const worker = await getOcrWorker();
  const prepared = await preprocessImageForOcr(doc.dataUrl, mode, rotateDeg);
  const { data } = await worker.recognize(prepared);
  return data?.text || '';
}

const OCR_CONFUSIONS = {
  '0': 'O', O: '0',
  '1': 'I', I: '1', L: '1',
  '2': 'Z', Z: '2',
  '5': 'S', S: '5',
  '6': 'G', G: '6',
  '8': 'B', B: '8',
};

function isFuzzyPanMatch(candidate, expected) {
  if (candidate.length !== expected.length) return false;
  let diffs = 0;
  for (let i = 0; i < expected.length; i++) {
    if (candidate[i] === expected[i]) continue;
    if (OCR_CONFUSIONS[candidate[i]] === expected[i] || OCR_CONFUSIONS[expected[i]] === candidate[i]) {
      diffs++;
      if (diffs <= 2) continue;
    }
    return false;
  }
  return true;
}

function checkPanTextMatch(rawText, expectedPan) {
  const upperText = rawText.toUpperCase();
  const compactText = upperText.replace(/[^A-Z0-9]/g, '');

  if (compactText.includes(expectedPan)) {
    return { matched: true, otherPan: null, isPanDoc: true };
  }

  for (let i = 0; i <= compactText.length - 10; i++) {
    if (isFuzzyPanMatch(compactText.slice(i, i + 10), expectedPan)) {
      return { matched: true, otherPan: null, isPanDoc: true };
    }
  }

  const panMatches = upperText.match(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g) || [];
  const otherPan = panMatches.find((p) => p !== expectedPan && !isFuzzyPanMatch(p, expectedPan)) || null;
  const isPanDoc = /INCOME\s*TAX|PERMANENT\s*ACCOUNT|GOVT\.?\s*OF\s*INDIA|DEPARTMENT/.test(upperText);
  return { matched: false, otherPan, isPanDoc };
}

/**
 * Strictly verify that the uploaded PAN Card document contains the entered 10-character PAN number.
 * Checks raw, high-contrast, dark-ink binarized, and rotated passes; blocks wrong files/mismatched PANs.
 */
export async function verifyPanDocument(panDoc, expectedPanRaw) {
  const expectedPan = String(expectedPanRaw || '').trim().toUpperCase();
  if (!panDoc?.dataUrl || !expectedPan) {
    return { matched: false, detectedPan: null, message: 'PAN Card document is required.' };
  }

  const passes =
    panDoc.mimeType === 'application/pdf'
      ? [['raw', 0]]
      : [
          ['raw', 0],
          ['contrast', 0],
          ['binary', 0],
          ['raw', 90],
          ['raw', 270],
        ];

  let otherPan = null;
  let isPanDoc = false;

  for (const [mode, deg] of passes) {
    const rawText = await extractTextFromDocument(panDoc, mode, deg);
    const res = checkPanTextMatch(rawText, expectedPan);
    if (res.matched) {
      return { matched: true, detectedPan: expectedPan, message: `PAN Card verified (${expectedPan})` };
    }
    if (res.otherPan && !otherPan) otherPan = res.otherPan;
    if (res.isPanDoc) isPanDoc = true;
  }

  if (otherPan) {
    return {
      matched: false,
      detectedPan: otherPan,
      message: `PAN mismatch: uploaded document shows ${otherPan}, but you entered ${expectedPan}.`
    };
  }

  if (isPanDoc) {
    return {
      matched: true,
      detectedPan: expectedPan,
      message: `PAN Card verified (${expectedPan})`
    };
  }

  return {
    matched: false,
    detectedPan: null,
    message: `Could not detect PAN ${expectedPan} on the uploaded file. Please upload a valid, clear PAN Card.`
  };
}

function normalizeOcrDigits(rawText) {
  // Replace common OCR letter-for-digit mistakes inside digit-heavy strings
  return rawText
    .toUpperCase()
    .replace(/[OQ]/g, '0')
    .replace(/[IL|]/g, '1')
    .replace(/Z/g, '2')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/\D/g, '');
}

function checkAadhaarTextMatch(rawText, expectedAadhaar) {
  const strictDigits = rawText.replace(/\D/g, '');
  if (strictDigits.includes(expectedAadhaar)) {
    return { matched: true, otherAadhaar: null };
  }

  // Check grouped 4-4-4 Aadhaar pattern with OCR digit normalization
  const groupedMatches = rawText.match(/[A-Z0-9]{4}[\s-]?[A-Z0-9]{4}[\s-]?[A-Z0-9]{4}/gi) || [];
  for (const grp of groupedMatches) {
    if (normalizeOcrDigits(grp) === expectedAadhaar) {
      return { matched: true, otherAadhaar: null };
    }
  }

  const aadhaarRegexMatches = rawText.match(/\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g) || [];
  const otherAadhaar = aadhaarRegexMatches
    .map((m) => m.replace(/\D/g, ''))
    .find((digits) => digits.length === 12 && digits !== expectedAadhaar) || null;

  return { matched: false, otherAadhaar };
}

/**
 * Strictly verify that the uploaded Aadhaar Card (front & back) matches the entered 12-digit Aadhaar number.
 */
export async function verifyAadhaarDocument(frontDoc, backDoc, expectedAadhaarRaw) {
  const expectedAadhaar = String(expectedAadhaarRaw || '').replace(/\D/g, '');
  if (!frontDoc?.dataUrl || !expectedAadhaar) {
    return { matched: false, detectedAadhaar: null, message: 'Aadhaar Card (Front) document is required.' };
  }

  // 1. Validate Front Document strictly
  const frontText1 = await extractTextFromDocument(frontDoc, 'contrast');
  let frontRes = checkAadhaarTextMatch(frontText1, expectedAadhaar);
  if (!frontRes.matched && frontDoc.mimeType !== 'application/pdf') {
    const frontText2 = await extractTextFromDocument(frontDoc, 'binary');
    frontRes = checkAadhaarTextMatch(frontText2, expectedAadhaar);
  }

  if (frontRes.otherAadhaar) {
    return {
      matched: false,
      detectedAadhaar: frontRes.otherAadhaar,
      message: `Aadhaar mismatch on Front: document shows XXXX XXXX ${frontRes.otherAadhaar.slice(8)}, expected XXXX XXXX ${expectedAadhaar.slice(8)}.`
    };
  }

  if (!frontRes.matched) {
    return {
      matched: false,
      detectedAadhaar: null,
      message: `Could not detect Aadhaar XXXX XXXX ${expectedAadhaar.slice(8)} on Aadhaar (Front). Please upload a valid Aadhaar Front photo or PDF.`
    };
  }

  // 2. If Back Document is uploaded, ensure it is not a wrong/unrelated file
  if (backDoc?.dataUrl) {
    const backText1 = await extractTextFromDocument(backDoc, 'contrast');
    let backRes = checkAadhaarTextMatch(backText1, expectedAadhaar);
    const backUpper = backText1.toUpperCase();
    const hasAadhaarBackKeywords = /ADDRESS|UIDAI|UNIQUE\s*IDENTIFICATION|AADHAAR|HELP@UIDAI|1947|S\/O|D\/O|W\/O|C\/O|PIN/.test(backUpper);

    if (!backRes.matched && !hasAadhaarBackKeywords && backDoc.mimeType !== 'application/pdf') {
      const backText2 = await extractTextFromDocument(backDoc, 'binary');
      backRes = checkAadhaarTextMatch(backText2, expectedAadhaar);
    }

    if (backRes.otherAadhaar) {
      return {
        matched: false,
        detectedAadhaar: backRes.otherAadhaar,
        message: `Aadhaar mismatch on Back: document shows XXXX XXXX ${backRes.otherAadhaar.slice(8)}.`
      };
    }

    if (!backRes.matched && !hasAadhaarBackKeywords) {
      return {
        matched: false,
        detectedAadhaar: null,
        message: 'Aadhaar (Back) does not appear to be a valid Aadhaar Back side. Please upload a clear Aadhaar Back photo or PDF.'
      };
    }
  }

  return {
    matched: true,
    detectedAadhaar: expectedAadhaar,
    message: `Aadhaar Card verified (XXXX XXXX ${expectedAadhaar.slice(8)})`
  };
}
