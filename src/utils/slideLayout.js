export function pageNumberSettings(slide) {
  const size = Math.round((slide.width || 1000) * 0.023);
  return {
    enabled: false,
    position: 'bottom-center',
    fontFamily: 'Malgun Gothic',
    fontSize: Math.max(8, Math.min(320, size)),
    color: '#1a1a1a',
    isBold: true,
    ...slide.pageNumbers,
  };
}

export function placeElement(slide, element, position) {
  const width = slide.width || 1000;
  const height = slide.height || 562.5;
  const margin = Math.min(width, height) * 0.04;
  const [vertical, horizontal] = position.split('-');
  const x = horizontal === 'center' ? (width - element.w) / 2 :
    horizontal === 'right' ? width - element.w - margin : margin;
  const y = vertical === 'bottom' ? height - element.h - margin : margin;
  return { x: Math.max(0, x), y: Math.max(0, y) };
}

export function pageNumberElement(slide, index) {
  if (!slide.pageNumbers?.enabled) return null;
  const settings = pageNumberSettings(slide);
  const rgb = settings.color.slice(1).match(/../g).map((part) => parseInt(part, 16));
  const brightness = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
  const content = String(index + 1);
  const element = {
    ...settings,
    outlineColor: brightness > 145 ? '#000000' : '#ffffff',
    type: 'text',
    content,
    w: settings.fontSize * content.length + 8,
    h: settings.fontSize * 1.35 + 4,
    align: settings.position.split('-')[1],
    bgColor: 'transparent',
  };
  return { ...element, ...placeElement(slide, element, settings.position) };
}

export function elementsForExport(slide, index) {
  const number = pageNumberElement(slide, index);
  return number ? [...(slide.elements || []), number] : slide.elements || [];
}

export function isDocumentElement(element) {
  return element.isLogo || element.isDocumentText;
}

// 문서 전체 요소는 짧은 변에 비례해 크기를 맞추고 가까운 모서리와의 간격을 유지한다.
export function documentElementOnSlide(element, from, to) {
  const scale = Math.min(to.width || 1000, to.height || 562.5) /
    Math.min(from.width || 1000, from.height || 562.5);
  const w = element.w * scale;
  const h = element.h * scale;
  const right = (from.width || 1000) - element.x - element.w;
  const bottom = (from.height || 562.5) - element.y - element.h;
  const result = {
    ...element, w, h,
    x: element.x <= right ? element.x * scale : (to.width || 1000) - right * scale - w,
    y: element.y <= bottom ? element.y * scale : (to.height || 562.5) - bottom * scale - h,
  };
  if (element.isDocumentText) result.fontSize = element.fontSize * scale;
  return result;
}

export function inheritOverlays(slide, source) {
  const shared = (source?.elements || []).filter(isDocumentElement);
  return {
    ...slide,
    pageNumbers: source?.pageNumbers,
    elements: [...(slide.elements || []), ...shared.map((el) => documentElementOnSlide(el, source, slide))],
  };
}

export function textFont(element, size = element.fontSize || 24) {
  const style = element.isItalic ? 'italic' : 'normal';
  const weight = element.isBold ? 'bold' : 'normal';
  return `${style} ${weight} ${size}px "${element.fontFamily || 'Malgun Gothic'}"`;
}

let measureContext;
export function textLines(element) {
  measureContext ??= document.createElement('canvas').getContext('2d');
  measureContext.font = textFont(element);
  const maxWidth = Math.max(8, element.w - 8);
  const lines = [];
  for (const paragraph of String(element.content || '').split('\n')) {
    let line = '';
    for (const char of paragraph) {
      if (line && measureContext.measureText(line + char).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
    lines.push(line);
  }
  return lines;
}
