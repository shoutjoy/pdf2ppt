import React, { useState } from 'react';
import { FONT_FAMILIES } from '../../constants';
import { pageNumberSettings } from '../../utils/slideLayout';

const positions = [
  ['top-left', '상단 왼쪽'], ['top-center', '상단 가운데'], ['top-right', '상단 오른쪽'],
  ['bottom-left', '하단 왼쪽'], ['bottom-center', '하단 가운데'], ['bottom-right', '하단 오른쪽'],
];

export function PositionPicker({ value, onChange, cornersOnly = false, label }) {
  return (
    <select aria-label={label || (cornersOnly ? '요소 위치' : '페이지 번호 위치')}
      className="w-full rounded-lg border p-2 text-sm" value={value}
      onChange={(event) => onChange(event.target.value)}>
      {cornersOnly && <option value="" disabled>모서리로 이동</option>}
      {positions.map(([key, label]) => cornersOnly && key.endsWith('center') ? null :
        <option key={key} value={key}>{label}</option>)}
    </select>
  );
}

export function FontControls({ value, onChange, prefix = '' }) {
  const [editingSize, setEditingSize] = useState(null);
  return (
    <div className="space-y-2 text-xs font-bold text-slate-600">
      <label className="block">폰트
        <select aria-label={prefix + '폰트'} className="w-full border rounded-lg p-2 text-sm font-normal"
          value={value.fontFamily || 'Malgun Gothic'}
          onChange={(event) => onChange({ fontFamily: event.target.value })}>
          {FONT_FAMILIES.map(({ label, value: family }) =>
            <option key={family} value={family}>{label}</option>)}
        </select>
      </label>
      <div className="flex items-end gap-2">
        <label className="flex-1 min-w-0">글자 크기
          <input aria-label={prefix + '글자 크기'} className="w-full border rounded-lg p-2 text-sm"
            type="number" min="8" max="320" value={editingSize ?? Math.round(value.fontSize ?? 24)}
            onBlur={() => setEditingSize(null)}
            onChange={(event) => {
              setEditingSize(event.target.value);
              const size = event.target.valueAsNumber;
              if (Number.isFinite(size)) onChange({ fontSize: Math.min(320, Math.max(8, size)) });
            }} />
        </label>
        <label>글자 색
          <input aria-label={prefix + '글자 색'} type="color" value={value.color || '#000000'}
            className="block h-10 w-14 rounded-lg border bg-white p-1 cursor-pointer"
            onChange={(event) => onChange({ color: event.target.value })} />
        </label>
      </div>
      <div className="flex gap-1">
        {[['isBold', '굵게'], ['isItalic', '기울임'], ['isUnderline', '밑줄']].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={Boolean(value[key])}
            onClick={() => onChange({ [key]: !value[key] })}
            className={`flex-1 rounded-lg py-2 ${value[key] ? 'bg-indigo-600 text-white' : 'bg-slate-100'}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PageNumberControls({ slide, onChange, onOpen, compact }) {
  const value = pageNumberSettings(slide);
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
          <input type="checkbox" checked={value.enabled}
            onChange={(event) => {
              onChange({ enabled: event.target.checked });
              if (event.target.checked) onOpen();
            }} />
          페이지 번호 표시
        </label>
        {compact && value.enabled && (
          <button className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
            type="button" onClick={onOpen}>번호 설정</button>
        )}
      </div>
      {value.enabled && !compact && <>
        <PositionPicker value={value.position} onChange={(position) => onChange({ position })} />
        <FontControls prefix="페이지 번호 " value={value} onChange={onChange} />
      </>}
    </section>
  );
}
