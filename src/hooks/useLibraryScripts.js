import { useEffect } from 'react';
import { LIB_SCRIPTS } from '../constants';
import { loadLibrary } from '../utils/loadLibrary';

export function useLibraryScripts() {
  useEffect(() => {
    LIB_SCRIPTS.forEach((src) => { loadLibrary(src).catch(() => {}); });
  }, []);
}
