import { canvasSetLineDash } from './shapeLineStyle';
import { elementsForExport, textFont, textLines } from './slideLayout';

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (src?.startsWith('data:')) {
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('이미지 로드 실패'));
      img.src = src;
    } else {
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('이미지 로드 실패'));
      img.src = src || '';
    }
  });
}

function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return [0, 0, 0];
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
}

/**
 * 한 슬라이드의 요소들을 캔버스에 그림 (슬라이드 좌표 → 목적지 사각형 dx,dy,dw,dh)
 */
export async function drawSlideElements(ctx, slide, index, dx, dy, dw, dh) {
  const slideW = slide?.width || 1000;
  const slideH = slide?.height || 562.5;
  const scaleX = dw / slideW;
  const scaleY = dh / slideH;
  const elements = elementsForExport(slide, index);
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();

  try {
    for (const el of elements) {
      const left = dx + el.x * scaleX;
      const top = dy + el.y * scaleY;
      const ew = el.w * scaleX;
      const eh = el.h * scaleY;
      const cx = left + ew / 2;
      const cy = top + eh / 2;
      const op = Math.min(1, Math.max(0, Number(el.opacity ?? 1)));
      const rot = ((Number(el.rotation) || 0) * Math.PI) / 180;

      ctx.save();
      ctx.globalAlpha = op;
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.translate(-cx, -cy);

      try {
        if (el.type === 'text') {
          const padX = 4 * scaleX;
          const padY = 2 * scaleY;
          const fontSize = (el.fontSize || 24) * scaleX;
          ctx.font = textFont(el, fontSize);
          if (el.bgColor && el.bgColor !== 'transparent') {
            ctx.fillStyle = el.bgColor;
            ctx.fillRect(left, top, ew, eh);
          }
          ctx.textAlign = el.align || 'left';
          ctx.textBaseline = 'middle';
          const [r, g, b] = hexToRgb(el.color || '#000000');
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          const lines = textLines(el);
          const lineH = fontSize * 1.35;
          const x = el.align === 'center' ? cx : el.align === 'right' ? left + ew - padX : left + padX;
          let ty = top + padY + lineH / 2;
          for (const line of lines) {
            if (el.outlineColor) {
              ctx.strokeStyle = el.outlineColor;
              ctx.lineWidth = fontSize * 0.1;
              ctx.lineJoin = 'round';
              ctx.strokeText(line, x, ty);
            }
            ctx.fillText(line, x, ty);
            if (el.isUnderline) {
              const width = ctx.measureText(line).width;
              const start = el.align === 'center' ? x - width / 2 : el.align === 'right' ? x - width : x;
              ctx.fillRect(start, ty + fontSize * 0.5, width, Math.max(1, fontSize / 18));
            }
            ty += lineH;
          }
        } else if (el.type === 'image' && el.src) {
          const img = await loadImage(el.src);
          const ratio = Math.min(ew / img.naturalWidth, eh / img.naturalHeight);
          const width = img.naturalWidth * ratio;
          const height = img.naturalHeight * ratio;
          ctx.drawImage(img, cx - width / 2, cy - height / 2, width, height);
        } else if (el.type === 'shape' && el.shapeType === 'arrowLine') {
          const span = Math.min(96, Math.max(16, Number(el.arrowLineSpan) || 66));
          const swSvg = Math.min(
            18,
            Math.max(
              1,
              el.arrowStrokeWidth != null
                ? Number(el.arrowStrokeWidth)
                : Math.max(2, (el.borderWidth || 2) * 2.5)
            )
          );
          const hs = Math.min(32, Math.max(4, Number(el.arrowHeadSize) || 10));
          const x1 = 50 - span / 2;
          const x2 = 50 + span / 2;
          const lineCol = el.arrowLineColor?.startsWith('#') ? el.arrowLineColor : el.borderColor || '#000000';
          const headCol = el.arrowHeadColor?.startsWith('#') ? el.arrowHeadColor : lineCol;
          const [lr, lg, lb] = hexToRgb(lineCol);
          const [hr, hg, hb] = hexToRgb(headCol);

          ctx.save();
          ctx.translate(cx, cy);
          const dir = el.arrowDirection || 'right';
          if (dir === 'up') ctx.rotate(-Math.PI / 2);
          else if (dir === 'down') ctx.rotate(Math.PI / 2);
          else if (dir === 'left') ctx.rotate(Math.PI);
          ctx.translate(-cx, -cy);

          const mapX = (x) => left + (x / 100) * ew;
          const mapY = (y) => top + (y / 100) * eh;
          const strokeW = (swSvg / 100) * Math.min(ew, eh);
          const xA = mapX(x1);
          const xB = mapX(x2);
          const yM = mapY(50);

          ctx.strokeStyle = `rgb(${lr},${lg},${lb})`;
          ctx.lineWidth = Math.max(1, strokeW);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(xA, yM);
          ctx.lineTo(xB, yM);
          canvasSetLineDash(ctx, el.borderLineStyle || 'solid', (scaleX + scaleY) / 2);
          ctx.stroke();
          ctx.setLineDash([]);

          const tipX = xB;
          const tipY = yM;
          ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
          const headLen = (hs / 100) * ew;
          const headH = (hs / 100) * eh;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX - headLen, tipY - headH / 2);
          ctx.lineTo(tipX - headLen, tipY + headH / 2);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
        } else if (el.type === 'shape' && el.shapeType === 'triangle') {
          const [br, bg, bb] = hexToRgb(el.bgColor === 'transparent' ? '#ffffff' : el.bgColor || '#ffffff');
          const [sr, sg, sb] = hexToRgb(el.borderColor || '#000000');
          const bw = Math.max(1, (el.borderWidth || 2) * 2 * scaleX);
          const p1x = left + (50 / 100) * ew;
          const p1y = top + (10 / 100) * eh;
          const p2x = left + (90 / 100) * ew;
          const p2y = top + (88 / 100) * eh;
          const p3x = left + (10 / 100) * ew;
          const p3y = top + (88 / 100) * eh;
          ctx.beginPath();
          ctx.moveTo(p1x, p1y);
          ctx.lineTo(p2x, p2y);
          ctx.lineTo(p3x, p3y);
          ctx.closePath();
          if (el.bgColor !== 'transparent') {
            ctx.fillStyle = `rgb(${br},${bg},${bb})`;
            ctx.fill();
          }
          ctx.strokeStyle = `rgb(${sr},${sg},${sb})`;
          ctx.lineWidth = bw;
          canvasSetLineDash(ctx, el.borderLineStyle || 'solid', (scaleX + scaleY) / 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (el.type === 'shape') {
          const [br, bg, bb] = hexToRgb(el.bgColor === 'transparent' ? '#ffffff' : el.bgColor || '#ffffff');
          const [sr, sg, sb] = hexToRgb(el.borderColor || '#000000');
          const bw = Math.max(0, (el.borderWidth || 2) * scaleX);
          const st = el.shapeType;
          ctx.strokeStyle = `rgb(${sr},${sg},${sb})`;
          ctx.lineWidth = bw;
          const dashScale = (scaleX + scaleY) / 2;
          if (st === 'circle') {
            ctx.beginPath();
            ctx.ellipse(cx, cy, ew / 2, eh / 2, 0, 0, Math.PI * 2);
            if (el.bgColor !== 'transparent') {
              ctx.fillStyle = `rgb(${br},${bg},${bb})`;
              ctx.fill();
            }
            if (bw > 0) {
              canvasSetLineDash(ctx, el.borderLineStyle || 'solid', dashScale);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          } else if (st === 'roundedRect') {
            const rr = Math.min(ew, eh) * 0.12;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
              ctx.roundRect(left, top, ew, eh, rr);
            } else {
              const r = rr;
              ctx.moveTo(left + r, top);
              ctx.lineTo(left + ew - r, top);
              ctx.quadraticCurveTo(left + ew, top, left + ew, top + r);
              ctx.lineTo(left + ew, top + eh - r);
              ctx.quadraticCurveTo(left + ew, top + eh, left + ew - r, top + eh);
              ctx.lineTo(left + r, top + eh);
              ctx.quadraticCurveTo(left, top + eh, left, top + eh - r);
              ctx.lineTo(left, top + r);
              ctx.quadraticCurveTo(left, top, left + r, top);
            }
            if (el.bgColor !== 'transparent') {
              ctx.fillStyle = `rgb(${br},${bg},${bb})`;
              ctx.fill();
            }
            if (bw > 0) {
              canvasSetLineDash(ctx, el.borderLineStyle || 'solid', dashScale);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          } else {
            if (el.bgColor !== 'transparent') {
              ctx.fillStyle = `rgb(${br},${bg},${bb})`;
              ctx.fillRect(left, top, ew, eh);
            }
            if (bw > 0) {
              canvasSetLineDash(ctx, el.borderLineStyle || 'solid', dashScale);
              ctx.strokeRect(left, top, ew, eh);
              ctx.setLineDash([]);
            }
          }
        }
      } finally {
        ctx.restore();
      }
    }
  } finally {
    ctx.restore();
  }
}
