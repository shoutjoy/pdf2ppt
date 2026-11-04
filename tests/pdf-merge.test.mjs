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
  const hook = new Function('useCallback', 'useApp', 'pdfToSlides',
    `${source}\nreturn useConvert();`)((fn) => fn, () => ctx, convert);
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
