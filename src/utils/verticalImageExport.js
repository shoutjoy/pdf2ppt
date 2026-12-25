/**
 * 슬라이드 배열을 세로로 이어 붙인 하나의 긴 이미지로 내보내기
 * - baseImage + 사용자 요소(텍스트·도형·이미지) 합성
 */
import { drawSlideElements, loadImage } from './slideCanvas';

const VERTICAL_WIDTH = 1080;
const MAX_CANVAS_HEIGHT = 16000;

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = fileName;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

function scaledHeightForSlide(slide, img) {
  const sw = img.naturalWidth || slide?.width || 1000;
  const sh = img.naturalHeight || slide?.height || 562.5;
  const dw = VERTICAL_WIDTH;
  const dh = Math.round((sh / sw) * dw);
  return { sw, sh, dw, dh };
}

function buildHeightChunks(slides, heights) {
  const chunks = [];
  let start = 0;
  let sum = 0;
  for (let i = 0; i < slides.length; i++) {
    const h = heights[i];
    if (sum + h > MAX_CANVAS_HEIGHT && sum > 0) {
      chunks.push({ start, end: i });
      start = i;
      sum = h;
    } else {
      sum += h;
    }
  }
  if (start < slides.length) {
    chunks.push({ start, end: slides.length });
  }
  return chunks;
}

export async function exportSlidesToVerticalImage(slides, baseFileName = `Vertical_Image_${Date.now()}`, onProgress = () => {}) {
  if (!slides?.length) throw new Error('저장할 슬라이드가 없습니다.');

  const baseName = baseFileName.replace(/\.png$/i, '');

  const heights = [];
  const images = [];
  for (const slide of slides) {
    if (!slide?.baseImage) {
      heights.push(0);
      images.push(null);
      continue;
    }
    const img = await loadImage(slide.baseImage);
    const { sw, sh, dw, dh } = scaledHeightForSlide(slide, img);
    heights.push(dh);
    images.push({ img, sw, sh, dw, dh, slide });
    onProgress((images.length / slides.length) * 25, `이미지 준비 ${images.length}/${slides.length}`);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const chunkRanges = buildHeightChunks(slides, heights);
  const totalChunks = chunkRanges.length;

  for (let c = 0; c < chunkRanges.length; c++) {
    const { start, end } = chunkRanges[c];
    let chunkHeight = 0;
    for (let i = start; i < end; i++) chunkHeight += heights[i];

    const canvas = document.createElement('canvas');
    canvas.width = VERTICAL_WIDTH;
    canvas.height = Math.max(1, chunkHeight);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('캔버스를 사용할 수 없습니다.');

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VERTICAL_WIDTH, chunkHeight);

    let y = 0;
    for (let i = start; i < end; i++) {
      const entry = images[i];
      if (!entry) continue;
      const { img, sw, sh, dw, dh, slide } = entry;
      const dx = 0;
      const dy = y;
      ctx.drawImage(img, 0, 0, sw, sh, dx, dy, dw, dh);
      await drawSlideElements(ctx, slide, i, dx, dy, dw, dh);
      y += dh;
      onProgress(25 + ((i + 1) / slides.length) * 70, `슬라이드 합성 ${i + 1}/${slides.length}`);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    onProgress(25 + (end / slides.length) * 70, `PNG 파일 생성 ${c + 1}/${totalChunks}`);
    await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('이미지 생성 실패'));
            return;
          }
          const pageStart = start + 1;
          const pageEnd = end;
          const fileName =
            totalChunks > 1 ? `${baseName}_${pageStart}-${pageEnd}.png` : `${baseName}.png`;
          downloadBlob(blob, fileName);
          resolve();
        },
        'image/png',
        0.92
      );
    });

    canvas.width = 0;
    canvas.height = 0;
    onProgress(25 + (end / slides.length) * 70, `이미지 저장 ${c + 1}/${totalChunks}`);
    if (c < chunkRanges.length - 1) {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  onProgress(100, '세로 이미지 생성 완료');
}
