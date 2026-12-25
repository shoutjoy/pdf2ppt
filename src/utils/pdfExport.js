/**
 * 올려진 슬라이드 배열을 순서대로 하나의 PDF 파일로 묶어서 내보내기
 * @param {Array} slides - 표시 중인 슬라이드 배열 (에디터 순서 그대로)
 * @param {string} fileName - 저장할 파일명
 */
import { drawSlideElements } from './slideCanvas';
import { loadLibrary } from './loadLibrary';
import { LIB_SCRIPTS } from '../constants';

// PDF.js pages are stored as lossless PNGs for editing. Embedding them as raw
// RGB streams makes a multi-page PDF exceed JavaScript's string-size limit.
// Encode one page at a time and release its canvas before processing the next.
export async function pdfPageImage(src, slide, index) {
  const hasOverlays = slide?.elements?.length || slide?.pageNumbers?.enabled;
  if (!hasOverlays && /^data:image\/jpe?g[;,]/i.test(src)) return src;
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
    if (hasOverlays) {
      await drawSlideElements(ctx, slide, index, 0, 0, canvas.width, canvas.height);
    }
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
    const pageImage = await pdfPageImage(s.baseImage, s, i);
    pdf.addImage(pageImage, 'JPEG', 0, 0, sw, sh);
    onProgress(((i + 1) / slides.length) * 90, `페이지 처리 ${i + 1}/${slides.length}`);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  onProgress(95, 'PDF 파일 생성 중...');
  await new Promise((resolve) => setTimeout(resolve, 0));
  await pdf.save(fileName, { returnPromise: true });
  onProgress(100, 'PDF 파일 생성 완료');
}
