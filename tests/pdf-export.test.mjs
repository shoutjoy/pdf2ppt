import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = (await readFile(new URL('../src/utils/pdfExport.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/gm, '').replaceAll('export async function', 'async function');
function setup({ fail = false } = {}) {
  const canvases = [], calls = [];
  class Image {
    naturalWidth = 3000;
    naturalHeight = 2000;
    set src(value) { if (value) queueMicrotask(() => fail ? this.onerror() : this.onload()); }
  }
  const document = { createElement() {
    const canvas = {
      getContext: () => ({ fillRect() {}, drawImage() {} }),
      toDataURL(type, quality) {
        assert.equal(type, 'image/jpeg');
        assert.equal(quality, 0.92);
        assert.equal(canvas.width, 3000);
        return 'data:image/jpeg;base64,compressed';
      },
    };
    canvases.push(canvas);
    return canvas;
  } };
  class jsPDF {
    constructor(options) { calls.push(['options', options]); }
    addPage(...args) { calls.push(['page', ...args]); }
    addImage(...args) { calls.push(['image', ...args]); }
    save(name) { calls.push(['save', name]); }
  }
  const api = new Function('loadLibrary', 'LIB_SCRIPTS', 'window', 'Image', 'document',
    `${source}\nreturn {pdfPageImage, exportSlidesToPdf};`)(async () => {}, [], { jspdf: { jsPDF } }, Image, document);
  return { ...api, canvases, calls };
}
test('PDF export compresses each PNG page, preserves page order and sizes, releases canvases', async () => {
  const { exportSlidesToPdf, calls, canvases } = setup();
  const updates = [];
  await exportSlidesToPdf([
    { baseImage: 'data:image/png;base64,a', width: 3000, height: 2000 },
    { baseImage: 'data:image/png;base64,b', width: 1000, height: 2000 },
  ], 'merged.pdf', (percent, detail) => updates.push({ percent, detail }));
  assert.deepEqual(updates.map((u) => u.percent), [45, 90, 95, 100]);
  assert.match(updates[0].detail, /1\/2/);
  assert.equal(calls[0][1].compress, true);
  assert.deepEqual(calls.filter((c) => c[0] === 'image').map((c) => c.slice(2)),
    [['JPEG', 0, 0, 3000, 2000], ['JPEG', 0, 0, 1000, 2000]]);
  assert.deepEqual(calls.find((c) => c[0] === 'page'), ['page', [1000, 2000], 'portrait']);
  assert.ok(canvases.every((c) => c.width === 0 && c.height === 0));
  assert.deepEqual(calls.at(-1), ['save', 'merged.pdf']);
});
test('JPEG pages avoid recompression', async () => {
  const { pdfPageImage, canvases } = setup();
  assert.equal(await pdfPageImage('data:image/jpeg;base64,a'), 'data:image/jpeg;base64,a');
  assert.equal(canvases.length, 0);
});
test('image load failure prevents saving an incomplete PDF', async () => {
  const { exportSlidesToPdf, calls } = setup({ fail: true });
  await assert.rejects(exportSlidesToPdf([{ baseImage: 'invalid' }]), /페이지 이미지/);
  assert.equal(calls.some((c) => c[0] === 'save'), false);
});
