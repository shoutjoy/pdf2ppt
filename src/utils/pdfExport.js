/**
 * 올려진 슬라이드 배열을 순서대로 하나의 PDF 파일로 묶어서 내보내기
 * @param {Array} slides - 표시 중인 슬라이드 배열 (에디터 순서 그대로)
 * @param {string} fileName - 저장할 파일명
 */
import { pdfApplyLineDash } from './shapeLineStyle';
import { loadLibrary } from './loadLibrary';
import { LIB_SCRIPTS } from '../constants';

// PDF.js pages are stored as lossless PNGs for editing. Embedding them as raw
// RGB streams makes a multi-page PDF exceed JavaScript's string-size limit.
// Encode one page at a time and release its canvas before processing the next.
export async function pdfPageImage(src) {
  if (/^data:image\/jpe?g[;,]/i.test(src)) return src;
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('PDF에 넣을 페이지 이미지를 불러오지 못했습니다.'));
    if (!src.startsWith('data:') && !src.startsWith('blob:')) image.crossOrigin = 'anonymous';
    image.src = src;
  });
  const canvas = document.createElement('canvas');
  try {
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('PDF 페이지를 변환할 캔버스를 사용할 수 없습니다.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);
    const encoded = canvas.toDataURL('image/jpeg', 0.92);
    if (!encoded.startsWith('data:image/jpeg')) throw new Error('PDF 페이지 이미지 압축에 실패했습니다.');
    return encoded;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    image.src = '';
  }
}

export async function exportSlidesToPdf(slides, fileName = `Slide_Export_${Date.now()}.pdf`, onProgress = () => {}) {
  if (!slides?.length) throw new Error('저장할 슬라이드가 없습니다.');
  await loadLibrary(LIB_SCRIPTS[2], () => Boolean(window.jspdf?.jsPDF));
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) throw new Error('jsPDF가 로드되지 않았습니다.');
  const first = slides[0];
  const fw = first?.width || 1000;
  const fh = first?.height || 562.5;
  const pdf = new jsPDF({
    orientation: fw > fh ? 'landscape' : 'portrait',
    unit: 'px',
    format: [fw, fh],
    compress: true,
  });
  const hexToRgb = (hex) => {
    const h = (hex || '').replace('#', '');
    if (h.length !== 6) return [255, 255, 255];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  };
  const setFill = (el) => {
    const [r, g, b] = hexToRgb(el.bgColor || '#ffffff');
    pdf.setFillColor(r, g, b);
  };
  const setStroke = (el) => {
    const [r, g, b] = hexToRgb(el.borderColor || '#000000');
    pdf.setDrawColor(r, g, b);
    pdf.setLineWidth(Math.min(5, Math.max(0, Number(el.borderWidth) || 0)));
  };
  for (let i = 0; i < slides.length; i++) {
    if (i > 0) {
      const s = slides[i];
      const sw = s.width || 1000;
      const sh = s.height || 562.5;
      pdf.addPage([sw, sh], sw > sh ? 'landscape' : 'portrait');
    }
    const s = slides[i];
    const sw = s.width || 1000;
    const sh = s.height || 562.5;
    if (!s.baseImage) throw new Error(`슬라이드 ${i + 1}번에 이미지가 없습니다.`);
    const pageImage = await pdfPageImage(s.baseImage);
    pdf.addImage(pageImage, 'JPEG', 0, 0, sw, sh);
    (s.elements || []).forEach((el) => {
      if (el.type === 'shape') {
        const x = el.x;
        const y = el.y;
        const w = el.w;
        const h = el.h;
        const bw = Math.max(0, Number(el.borderWidth) || 0);
        const lineStyle = el.borderLineStyle || 'solid';
        const hasFill = el.bgColor !== 'transparent' && el.bgColor;
        if (el.shapeType === 'circle') {
          const r = Math.min(w, h) / 2;
          const cx = x + w / 2;
          const cy = y + h / 2;
          try {
            if (hasFill) {
              setFill(el);
              pdf.ellipse(cx, cy, r, r, 'F');
            }
            if (bw > 0) {
              setStroke(el);
              pdfApplyLineDash(pdf, lineStyle, bw);
              pdf.ellipse(cx, cy, r, r, 'S');
              if (typeof pdf.setLineDashPattern === 'function') pdf.setLineDashPattern([], 0);
            }
          } catch (_) {
            if (hasFill) {
              setFill(el);
              pdf.rect(x, y, w, h, 'F');
            }
            if (bw > 0) {
              setStroke(el);
              pdfApplyLineDash(pdf, lineStyle, bw);
              pdf.rect(x, y, w, h, 'S');
              if (typeof pdf.setLineDashPattern === 'function') pdf.setLineDashPattern([], 0);
            }
          }
        } else {
          if (hasFill) {
            setFill(el);
            pdf.rect(x, y, w, h, 'F');
          }
          if (bw > 0) {
            setStroke(el);
            pdfApplyLineDash(pdf, lineStyle, bw);
            pdf.rect(x, y, w, h, 'S');
            if (typeof pdf.setLineDashPattern === 'function') pdf.setLineDashPattern([], 0);
          }
        }
      }
      if (el.type === 'text' && el.bgColor !== 'transparent' && el.bgColor) {
        setFill(el);
        pdf.rect(el.x, el.y, el.w, el.h, 'F');
      }
      if (el.type === 'image') pdf.addImage(el.src, 'PNG', el.x, el.y, el.w, el.h);
      if (el.type === 'text') {
        const [r, g, b] = hexToRgb(el.color || '#000000');
        pdf.setTextColor(r, g, b);
        pdf.setFontSize((el.fontSize || 24) * 1.5);
        pdf.setFont(undefined, el.isBold ? 'bold' : 'normal', el.isItalic ? 'italic' : 'normal');
        pdf.text(String(el.content || ''), el.x + el.w / 2, el.y + el.h / 2, {
          align: 'center',
          baseline: 'middle',
        });
      }
    });
    onProgress(((i + 1) / slides.length) * 90, `페이지 처리 ${i + 1}/${slides.length}`);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  onProgress(95, 'PDF 파일 생성 중...');
  await new Promise((resolve) => setTimeout(resolve, 0));
  await pdf.save(fileName, { returnPromise: true });
  onProgress(100, 'PDF 파일 생성 완료');
}
