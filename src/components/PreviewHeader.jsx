import React, { useRef, useState, useMemo, useEffect } from 'react';
import {
  Save,
  FolderOpen,
  Upload,
  Download,
  Play,
  History,
  FileType,
  FileDown,
  X,
  Plus,
  Smartphone,
  FileArchive,
  Send,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePTI } from '../hooks/usePTI';
import { useEditorActions } from '../hooks/useEditorActions';
import { useConvert } from '../hooks/useConvert';
import { MergeAndExport } from '../features/merge/MergeAndExport';
import { exportSlidesToPptx } from '../utils/pptxExport';
import { exportSlidesToPdf } from '../utils/pdfExport';
import { exportSlidesToVerticalImage } from '../utils/verticalImageExport';
import { exportSlidesToZipImage } from '../utils/zipImageExport';
import { sendZipToAI2V } from '../utils/zipToAI2V';

export function PreviewHeader() {
  const fileInputRef = useRef(null);
  const hisFileInputRef = useRef(null);
  const hisMenuRef = useRef(null);
  const hisButtonRef = useRef(null);
  const [hisMenuOpen, setHisMenuOpen] = useState(false);
  const verticalDialogRef = useRef(null);
  const [showVerticalDialog, setShowVerticalDialog] = useState(false);
  const [verticalSourceId, setVerticalSourceId] = useState(null);
  const {
    status,
    projectName,
    setProjectName,
    setStatus,
    setProgress,
    setExportProgress,
    setSlides,
    setUploadedFiles,
    setSourceOrder,
    setSelectedSourceIds,
    slides,
    uploadedFiles,
    sourceOrder,
    displayedSlides,
    addLog,
    setError,
    currentSlideIdx,
    setSlideshowSlideIdx,
    setIsSlideshowActive,
  } = useApp();
  const { addAndConvertFile } = useConvert();
  const {
    savePTIToIndexedDB,
    openLoadModal,
    loadPTIFromFile,
    exportPTIFile,
  } = usePTI();
  const { saveVersion } = useEditorActions();

  useEffect(() => {
    if (!hisMenuOpen) return;
    const closeOutside = (event) => {
      if (!hisMenuRef.current?.contains(event.target)) setHisMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [hisMenuOpen]);

  const hisActions = [
    { icon: Save, label: 'hisSave', action: savePTIToIndexedDB },
    { icon: FolderOpen, label: 'hisOpen · 저장 목록', action: openLoadModal },
    { icon: Upload, label: 'hisOpen · 파일 선택', action: () => hisFileInputRef.current?.click() },
    { icon: Download, label: 'hisExport', action: exportPTIFile },
  ];

  const verticalSources = useMemo(() => {
    const groups = new Map();
    slides.forEach((slide) => {
      const id = slide.sourceFileId ?? null;
      if (!groups.has(id)) {
        groups.set(id, {
          id,
          name: uploadedFiles.find((file) => file.id === id)?.name ||
            (id == null ? '현재 프로젝트 슬라이드' : '불러온 PDF'),
          slides: [],
        });
      }
      groups.get(id).slides.push(slide);
    });
    const orderedIds = [...sourceOrder, ...groups.keys()];
    return [...new Set(orderedIds)].filter((id) => groups.has(id)).map((id) => groups.get(id));
  }, [slides, uploadedFiles, sourceOrder]);

  useEffect(() => {
    if (showVerticalDialog) verticalDialogRef.current?.showModal();
  }, [showVerticalDialog]);

  const openVerticalDialog = () => {
    const currentSourceId = displayedSlides[currentSlideIdx]?.sourceFileId ?? null;
    const source = verticalSources.find((entry) => entry.id === currentSourceId) || verticalSources[0];
    if (!source) return;
    setVerticalSourceId(source.id);
    setShowVerticalDialog(true);
  };

  const runExport = async (label, exportTask) => {
    setError(null);
    setProgress(0);
    setExportProgress({ label, detail: '준비 중...' });
    setStatus('processing');
    const onProgress = (percent, detail) => {
      setProgress(Math.round(percent));
      setExportProgress({ label, detail });
    };
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const result = await exportTask(onProgress);
      onProgress(100, result || '파일 생성 완료 · 다운로드 요청됨');
      await new Promise((resolve) => setTimeout(resolve, 250));
      setStatus('preview');
      addLog(result || `${label} 파일 생성 완료.`);
    } catch (err) {
      setError(err.message);
      setStatus('error');
    } finally {
      setExportProgress(null);
    }
  };

  const handleExportPptx = () => {
    if (!displayedSlides.length) return;
    return runExport('PPTX', (onProgress) =>
      exportSlidesToPptx(displayedSlides, `Slide_Master_${Date.now()}.pptx`, onProgress));
  };

  const handleExportPdf = () => {
    if (!displayedSlides.length) return;
    return runExport('PDF병합', (onProgress) =>
      exportSlidesToPdf(displayedSlides, `Slide_Export_${Date.now()}.pdf`, onProgress));
  };

  const startSlideshow = () => {
    if (!displayedSlides.length) return;
    setSlideshowSlideIdx(currentSlideIdx);
    setIsSlideshowActive(true);
  };

  const handleExportVerticalImage = async () => {
    const source = verticalSources.find((entry) => entry.id === verticalSourceId);
    if (!source?.slides.length) return;
    setShowVerticalDialog(false);
    const baseName = source.name.replace(/\.pdf$/i, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
    return runExport('세로이미지제작', (onProgress) =>
      exportSlidesToVerticalImage(source.slides, `${baseName}_세로이미지_${Date.now()}.png`, onProgress));
  };

  const handleExportZipImage = () => {
    if (!displayedSlides.length) return;
    return runExport('ZIP이미지', (onProgress) =>
      exportSlidesToZipImage(displayedSlides, `Images_${Date.now()}`, onProgress));
  };

  const handleZipToAI2V = () => {
    if (!displayedSlides.length) return;
    const target = new URL('https://audioimage2video.onrender.com/');
    target.searchParams.set('pdf2ppt', window.location.origin);
    // 사용자 클릭 중에 먼저 탭을 열어 팝업 차단을 피한다.
    const tab = window.open(target, '_blank');
    if (!tab) {
      setError('팝업을 허용한 후 zipToAI2V를 다시 눌러 주세요.');
      setStatus('error');
      return;
    }
    return runExport('zipToAI2V', (onProgress) =>
      sendZipToAI2V(tab, target.origin, displayedSlides, onProgress));
  };

  const reset = () => {
    setUploadedFiles([]);
    setStatus('idle');
    setSlides([]);
    setSourceOrder([]);
    setSelectedSourceIds(new Set());
  };

  const handleAddFiles = () => {
    fileInputRef.current?.click();
  };

  if (status !== 'preview') return null;

  return (
    <div className="flex gap-2 flex-wrap items-center justify-end">
      {showVerticalDialog && (
        <dialog
          ref={verticalDialogRef}
          onCancel={() => setShowVerticalDialog(false)}
          onClose={() => setShowVerticalDialog(false)}
          aria-labelledby="vertical-image-title"
          className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-2xl p-6 shadow-2xl backdrop:bg-black/60"
        >
          <h2 id="vertical-image-title" className="text-lg font-black text-slate-800">세로 이미지로 만들 PDF 선택</h2>
          <p className="mt-2 text-sm text-slate-500">선택한 PDF의 슬라이드를 순서대로 세로로 이어 붙입니다.</p>
          <div className="my-4 max-h-[50vh] overflow-y-auto space-y-2">
            {verticalSources.map((source, index) => (
              <label key={index} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-orange-50">
                <input
                  type="radio"
                  name="vertical-pdf"
                  checked={verticalSourceId === source.id}
                  onChange={() => setVerticalSourceId(source.id)}
                  className="accent-orange-500"
                />
                <span className="min-w-0 flex-1 break-words text-sm font-bold">{source.name}</span>
                <span className="shrink-0 text-xs text-slate-500">{source.slides.length}장</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-500">이미지가 길면 여러 PNG 파일로 나누어 저장됩니다.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setShowVerticalDialog(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold">취소</button>
            <button type="button" onClick={handleExportVerticalImage} disabled={!verticalSources.some((source) => source.id === verticalSourceId)} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-50">확인</button>
          </div>
        </dialog>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target?.files;
          if (files?.length) {
            addAndConvertFile(files);
          }
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={handleAddFiles}
        className="flex items-center gap-1 bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-700"
      >
        <Plus size={12} /> 파일추가
      </button>
      <input
        ref={hisFileInputRef}
        type="file"
        accept=".his,.pti,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) loadPTIFromFile(file);
          e.target.value = '';
        }}
      />
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          placeholder="이름.his"
          className="w-24 px-2 py-1 rounded border border-slate-200 text-xs"
        />
        <div
          ref={hisMenuRef}
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setHisMenuOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && hisMenuOpen) {
              setHisMenuOpen(false);
              hisButtonRef.current?.focus();
            }
          }}
        >
          <button
            ref={hisButtonRef}
            type="button"
            aria-expanded={hisMenuOpen}
            aria-controls="his-actions"
            onClick={() => setHisMenuOpen((open) => !open)}
            className="flex items-center gap-1 bg-violet-600 text-white px-2 py-1 rounded-lg text-xs font-bold hover:bg-violet-700"
          >
            <Save size={12} /> HIS <ChevronDown size={14} />
          </button>
          <div
            id="his-actions"
            hidden={!hisMenuOpen}
            className="absolute right-0 top-full z-[100] mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
          >
            {hisActions.map(({ icon: Icon, label, action }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setHisMenuOpen(false);
                  hisButtonRef.current?.focus();
                  action();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-slate-700 hover:bg-violet-50 focus-visible:bg-violet-50"
              >
                <Icon size={14} className="text-violet-600" /> {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={startSlideshow}
        className="flex items-center gap-1 bg-rose-500 text-white px-2 py-1 rounded-lg text-xs font-bold"
      >
        <Play size={12} /> 슬라이드쇼
      </button>
      <button
        type="button"
        onClick={() => saveVersion(displayedSlides, '수동 저장')}
        className="hidden flex items-center gap-1 bg-slate-800 text-white px-2 py-1 rounded-lg text-xs font-bold"
      >
        <History size={12} /> 버전 저장
      </button>
      <button
        type="button"
        onClick={openVerticalDialog}
        disabled={verticalSources.length === 0}
        className="flex items-center gap-1 bg-orange-500 text-white px-2 py-1 rounded-lg text-xs font-bold hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Smartphone size={12} /> 세로이미지제작
      </button>
      <button
        type="button"
        onClick={handleExportZipImage}
        className="flex items-center gap-1 bg-amber-600 text-white px-2 py-1 rounded-lg text-xs font-bold hover:bg-amber-700"
      >
        <FileArchive size={12} /> ZIP이미지
      </button>
      <button
        type="button"
        onClick={handleZipToAI2V}
        title="현재 슬라이드 이미지 ZIP을 Audio2Video의 Image / Video에 추가"
        className="flex items-center gap-1 bg-teal-600 text-white px-2 py-1 rounded-lg text-xs font-bold hover:bg-teal-700"
      >
        <Send size={12} /> zipToAI2V
      </button>
      <button
        type="button"
        onClick={handleExportPptx}
        className="flex items-center gap-1 bg-indigo-600 text-white px-2 py-1 rounded-lg text-xs font-bold"
      >
        <FileType size={12} /> PPTX
      </button>
      <button
        type="button"
        onClick={handleExportPdf}
        title="올려진 슬라이드를 순서대로 하나의 PDF 파일로 저장"
        className="flex items-center gap-1 bg-emerald-600 text-white px-2 py-1 rounded-lg text-xs font-bold hover:bg-emerald-700"
      >
        <FileDown size={12} /> PDF병합
      </button>
      <button
        type="button"
        onClick={reset}
        className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
      >
        <X size={14} />
      </button>
    </div>
  );
}
