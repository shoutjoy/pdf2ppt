import { inheritOverlays, pageNumberElement } from '../src/utils/slideLayout.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = (await readFile(new URL('../src/hooks/useConvert.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/gm, '')
  .replace('export function useConvert', 'function useConvert');

function setup(convert) {
  const state = {
    uploadedFiles: [{ id: 'old', file: {}, name: 'old.pdf' }],
    slides: [{ sourceFileId: 'old' }],
    sourceOrder: ['old'], selectedSourceIds: new Set(['old']),
    maskSettings: {}, error: 'previous error',
  };
  const ctx = { ...state, addLog() {} };
  for (const key of ['uploadedFiles', 'slides', 'sourceOrder', 'selectedSourceIds',
    'status', 'progress', 'error', 'currentSlideIdx', 'versionHistory']) {
    ctx[`set${key[0].toUpperCase()}${key.slice(1)}`] = (value) => {
      state[key] = typeof value === 'function' ? value(state[key]) : value;
    };
  }
  const hook = new Function('useCallback', 'useApp', 'pdfToSlides', 'inheritOverlays',
    `${source}\nreturn useConvert();`)((fn) => fn, () => ctx, convert, inheritOverlays);
  return { state, hook };
}
const files = [{ type: 'application/pdf', name: 'a.pdf' }, { type: 'application/pdf', name: 'b.pdf' }];

test('failed additional batch preserves existing pages, files and selection', async () => {
  let count = 0;
  const { state, hook } = setup(async () => {
    if (++count === 2) throw new Error('invalid PDF');
    return [{ baseImage: 'a' }];
  });
  await hook.addAndConvertFile(files);
  assert.deepEqual(state.slides, [{ sourceFileId: 'old' }]);
  assert.deepEqual(state.sourceOrder, ['old']);
  assert.deepEqual([...state.selectedSourceIds], ['old']);
  assert.equal(state.uploadedFiles.length, 1);
  assert.equal(state.status, 'error');
});

test('successful additional batch appends all pages in file order', async () => {
  const { state, hook } = setup(async (file) => [{ baseImage: file.name }]);
  await hook.addAndConvertFile(files);
  assert.deepEqual(state.slides.map((s) => s.baseImage), [undefined, 'a.pdf', 'b.pdf']);
  assert.deepEqual(state.sourceOrder, state.uploadedFiles.map((f) => f.id));
  assert.equal(state.selectedSourceIds.size, 3);
  assert.equal(state.progress, 100);
  assert.equal(state.error, null);
  assert.equal(state.status, 'preview');
});

test('full merge resets source order and selection to the converted files', async () => {
  const { state, hook } = setup(async () => [{ baseImage: 'converted' }]);
  await hook.runConvert();
  assert.deepEqual(state.sourceOrder, ['old']);
  assert.deepEqual([...state.selectedSourceIds], ['old']);
  assert.equal(state.slides[0].sourceFileId, 'old');
  assert.equal(state.error, null);
  assert.equal(state.progress, 100);
});

test('new PDF pages inherit document logos and numbering but exclude page-specific text', async () => {
  const { state, hook } = setup(async () => [{ width: 600, height: 900, elements: [] }]);
  const pageNumbers = { enabled: true, position: 'top-center' };
  const logo = { id: 1, type: 'image', isLogo: true, x: 880, y: 20, w: 100, h: 40 };
  state.slides[0] = { width: 1000, height: 500, pageNumbers, elements: [logo, { type: 'text' }] };
  await hook.addAndConvertFile(files);
  for (const slide of state.slides.slice(1)) {
    assert.deepEqual(slide.pageNumbers, pageNumbers);
    assert.deepEqual(slide.elements, [{ ...logo, x: 456, y: 24, w: 120, h: 48 }]);
  }
});

test('a document text overlay scales with the page and page-specific text stays on its own page', () => {
  const source = { width: 1200, height: 600, elements: [
    { id: 1, type: 'text', isDocumentText: true, content: '문서 제목', x: 900, y: 30, w: 270, h: 50, fontSize: 30 },
    { id: 2, type: 'text', content: '수정' },
  ] };
  const slide = inheritOverlays({ width: 800, height: 1600 }, source);
  assert.equal(slide.elements.length, 1);
  const text = slide.elements[0];
  assert.equal(text.content, '문서 제목');
  assert.equal(text.fontSize, 40);
  assert.equal(text.x, 400);
  assert.equal(text.y, 40);
});

test('page numbers use the current order and a readable default size on high-resolution pages', () => {
  const slide = { width: 6800, height: 3800, pageNumbers: { enabled: true } };
  const number = pageNumberElement(slide, 2);
  assert.equal(number.content, '3');
  assert.equal(number.fontSize, 156);
  assert.equal(number.x + number.w / 2, slide.width / 2);
  assert.ok(number.y + number.h < slide.height);
  slide.pageNumbers = { enabled: true, fontSize: 70, position: 'top-right', color: '#ffffff' };
  const changed = pageNumberElement(slide, 0);
  assert.equal(changed.content, '1');
  assert.equal(changed.fontSize, 70);
  assert.equal(changed.outlineColor, '#000000');
  assert.ok(changed.y < number.y && changed.x > number.x);
  slide.pageNumbers.enabled = false;
  assert.equal(pageNumberElement(slide, 0), null);
});
