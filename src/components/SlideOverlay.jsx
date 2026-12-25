import React from 'react';
import { pageNumberElement, textLines } from '../utils/slideLayout';

export function TextContent({ element, slideWidth }) {
  return (
    <div className="w-full h-full pointer-events-none" style={{
      fontSize: `${(element.fontSize || 24) / slideWidth * 100}cqw`,
      fontWeight: element.isBold ? 'bold' : 'normal',
      fontStyle: element.isItalic ? 'italic' : 'normal',
      textDecoration: element.isUnderline ? 'underline' : 'none',
      color: element.color || '#000',
      backgroundColor: element.bgColor,
      WebkitTextStroke: element.outlineColor ? `0.1em ${element.outlineColor}` : undefined,
      paintOrder: 'stroke fill',
      fontFamily: element.fontFamily || 'Malgun Gothic',
      lineHeight: 1.35,
      textAlign: element.align || 'left',
      whiteSpace: 'pre',
      padding: `${200 / slideWidth}cqw ${400 / slideWidth}cqw`,
    }}>
      {textLines(element).join('\n')}
    </div>
  );
}

export function SlideOverlay({ slide, index, numberOnly = false }) {
  const number = pageNumberElement(slide, index);
  const width = slide.width || 1000;
  const height = slide.height || 562.5;
  const elements = numberOnly ? [] : slide.elements || [];
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-20" style={{ containerType: 'inline-size' }}>
      {[...elements, number].map((el) => el && el.type !== 'shape' && (
        <div key={el.id ?? 'page-number'} style={{
          position: 'absolute',
          left: `${el.x / width * 100}%`,
          top: `${el.y / height * 100}%`,
          width: `${el.w / width * 100}%`,
          height: `${el.h / height * 100}%`,
          transform: `rotate(${el.rotation || 0}deg)`,
          opacity: el.opacity ?? 1,
        }}>
          {el.type === 'text' && <TextContent element={el} slideWidth={width} />}
          {el.type === 'image' && <img src={el.src} alt="" className="w-full h-full object-contain" />}
        </div>
      ))}
    </div>
  );
}
