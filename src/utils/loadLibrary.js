const pendingScripts = new Map();

export function loadLibrary(src, isReady = () => false) {
  if (isReady()) return Promise.resolve();
  if (pendingScripts.has(src)) return pendingScripts.get(src);
  const promise = new Promise((resolve, reject) => {
    let script = document.querySelector(`script[src="${src}"]`);
    const cleanup = () => {
      clearTimeout(timeout);
      script.removeEventListener('load', loaded);
      script.removeEventListener('error', failed);
    };
    const loaded = () => {
      cleanup();
      resolve();
    };
    const failed = () => {
      cleanup();
      script.remove();
      reject(new Error('PDF 처리 라이브러리를 불러오지 못했습니다. 네트워크 연결을 확인하고 다시 시도해 주세요.'));
    };
    const timeout = setTimeout(failed, 30000);
    const isNew = !script;
    if (isNew) {
      script = document.createElement('script');
      script.src = src;
      script.async = true;
    }
    script.addEventListener('load', loaded, { once: true });
    script.addEventListener('error', failed, { once: true });
    if (isNew) document.head.appendChild(script);
  });
  pendingScripts.set(src, promise);
  promise.catch(() => pendingScripts.delete(src));
  return promise;
}
