import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eraser, PenTool, RotateCcw } from 'lucide-react';

/**
 * HTML5 Canvas Digital Signature Pad (Mouse & Touch)
 * Exports PNG Data URL when the user draws & saves/updates strokes.
 */
export const SignaturePad = ({ value, onChange }) => {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const strokesRef = useRef([]);
  const currentStrokeRef = useRef([]);
  const [hasInk, setHasInk] = useState(Boolean(value?.dataUrl && value?.signatureMode === 'digital'));

  const setupCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(130, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#0F172A';
    redrawAll();
  };

  const redrawAll = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Subtle baseline guide
    ctx.save();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(16, rect.height - 24);
    ctx.lineTo(rect.width - 16, rect.height - 24);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([]);

    for (const stroke of strokesRef.current) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i].x, stroke[i].y);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    setupCanvas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const exportSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) {
      setHasInk(false);
      onChange(null);
      return;
    }

    // Export onto crisp white-background canvas so transparent PNG looks legible everywhere
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const eCtx = exportCanvas.getContext('2d');
    eCtx.fillStyle = '#FFFFFF';
    eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    eCtx.drawImage(canvas, 0, 0);

    const dataUrl = exportCanvas.toDataURL('image/png');
    const approxBytes = Math.round((dataUrl.length - 'data:image/png;base64,'.length) * 0.75);
    setHasInk(true);
    onChange({
      fileName: 'digital-signature.png',
      mimeType: 'image/png',
      sizeBytes: approxBytes,
      dataUrl,
      signatureMode: 'digital'
    });
  };

  const handleStart = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore if pointer capture is unsupported
    }
    isDrawingRef.current = true;
    const pt = getCoords(e);
    currentStrokeRef.current = [pt, pt];
    strokesRef.current.push(currentStrokeRef.current);
    redrawAll();
  };

  const handleMove = (e) => {
    if (!isDrawingRef.current) return;
    const pt = getCoords(e);
    currentStrokeRef.current.push(pt);
    redrawAll();
  };

  const handleEnd = (e) => {
    if (!isDrawingRef.current) return;
    try {
      if (e?.pointerId !== undefined && e.currentTarget?.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    isDrawingRef.current = false;
    exportSignature();
  };

  const handleClear = () => {
    strokesRef.current = [];
    currentStrokeRef.current = [];
    redrawAll();
    setHasInk(false);
    onChange(null);
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    redrawAll();
    exportSignature();
  };

  return (
    <div className="space-y-2">
      <div className="relative rounded-xl border border-dashed border-slate-300 bg-slate-50/70 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handleStart}
          onPointerMove={handleMove}
          onPointerUp={handleEnd}
          onPointerCancel={handleEnd}
          className="w-full h-[132px] block cursor-crosshair touch-none bg-white"
        />
        {!hasInk && strokesRef.current.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400">
            <PenTool className="w-4 h-4 mb-1 opacity-70" />
            <span className="text-[11px] font-medium">Sign inside the box using mouse or touch</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {hasInk ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
              <CheckCircle2 className="w-3 h-3" />
              Signature captured
            </span>
          ) : (
            <span className="text-[11px] text-slate-500">White-background PNG auto-generated</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokesRef.current.length === 0}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <RotateCcw className="w-3 h-3" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
          >
            <Eraser className="w-3 h-3" />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
};
