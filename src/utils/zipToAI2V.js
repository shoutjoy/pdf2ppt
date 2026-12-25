import { createSlideImageZip } from './zipImageExport';

export function sendZipToAI2V(tab, origin, slides, onProgress) {
  let ready = false;
  let file;
  let sent = false;
  let finished = false;
  let timeout;

  return new Promise((resolve, reject) => {
    const finish = (error) => {
      if (finished) return;
      finished = true;
      clearInterval(checkTab);
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
      if (error) reject(error);
      else resolve('Audio2Video의 Image / Video에 ZIP을 전달했습니다.');
    };

    const send = () => {
      if (finished || !ready || !file || sent) return;
      sent = true;
      onProgress(99, 'Audio2Video에서 ZIP을 받는 중...');
      tab.postMessage({ type: 'pdf2ppt:zip', file }, origin);
    };

    const receive = (event) => {
      if (event.source !== tab || event.origin !== origin) return;
      if (event.data?.type === 'pdf2ppt:ready') {
        ready = true;
        send();
      } else if (sent && event.data?.type === 'pdf2ppt:received') {
        finish();
      } else if (sent && event.data?.type === 'pdf2ppt:error') {
        finish(new Error('Audio2Video에서 ZIP을 읽지 못했습니다.'));
      }
    };

    window.addEventListener('message', receive);
    const checkTab = setInterval(() => {
      if (tab.closed) finish(new Error('Audio2Video 탭이 닫혔습니다.'));
    }, 500);
    createSlideImageZip(slides, undefined, onProgress).then((zip) => {
      if (finished) return;
      file = zip;
      timeout = setTimeout(() => {
        finish(new Error('Audio2Video 응답이 없습니다. 새 탭에서 인증을 확인한 후 다시 시도해 주세요.'));
      }, 180000);
      if (!ready) onProgress(99, 'Audio2Video 준비 중 · 새 탭에서 인증을 확인해 주세요.');
      send();
    }).catch(finish);
  });
}
