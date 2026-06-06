/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  CheckCircle, 
  Loader2, 
  AlertCircle, 
  CloudLightning,
  Trash2,
  Clock,
  Sparkles,
  Check,
  X,
  ChevronRight,
  Info,
  PanelLeftOpen,
  Copy
} from 'lucide-react';
import { Note, SaveStatus, TypoSuggestion, TypoCheckStatus } from '../types';

interface EditorProps {
  note: Note | null;
  title: string;
  content: string;
  onTitleChange: (value: string) => void;
  onContentChange: (value: string) => void;
  saveStatus: SaveStatus;
  onDeleteNote: (id: string) => void;
  isSynced: boolean;
  
  // Sidebar toggling capabilities
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  
  // Spell check capabilities
  typoSuggestions: TypoSuggestion[];
  typoCheckStatus: TypoCheckStatus;
  onCheckTypos: () => Promise<void>;
  onApplyCorrection: (original: string, suggested: string) => void;
  onApplyAllCorrections: () => void;
  onDismissCorrection: (index: number) => void;
  onClearSuggestions: () => void;
}

export default function Editor({
  note,
  title,
  content,
  onTitleChange,
  onContentChange,
  saveStatus,
  onDeleteNote,
  isSynced,
  isSidebarOpen,
  onToggleSidebar,
  typoSuggestions,
  typoCheckStatus,
  onCheckTypos,
  onApplyCorrection,
  onApplyAllCorrections,
  onDismissCorrection,
  onClearSuggestions
}: EditorProps) {

  const [showSpellCheckPanel, setShowSpellCheckPanel] = useState(true);
  const [isCopied, setIsCopied] = useState(false);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const formatFullDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  const renderStatusBadge = () => {
    switch (saveStatus) {
      case SaveStatus.SAVING:
        return (
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
            <span>저장 중...</span>
          </div>
        );
      case SaveStatus.SAVED:
        return (
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 transition-all duration-300">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
            <span>모든 변경사항이 저장되었습니다</span>
          </div>
        );
      case SaveStatus.ERROR:
        return (
          <div className="flex items-center gap-1.5 text-xs font-medium text-red-600">
            <AlertCircle className="w-3.5 h-3.5 text-red-500" />
            <span>저장 오류 발생</span>
          </div>
        );
      case SaveStatus.IDLE:
      default:
        return (
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
            <span>대기 중</span>
          </div>
        );
    }
  };

  if (!note) {
    return (
      <div id="editor-empty-state" className="flex-1 bg-slate-50 flex flex-col items-center justify-center p-8 select-none relative animate-fade-in">
        {!isSidebarOpen && (
          <button
            onClick={onToggleSidebar}
            className="absolute top-5 left-5 p-2 bg-white hover:bg-slate-50 text-slate-700 rounded-lg border border-slate-200 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold shadow-xs"
            title="노트 목록 열기"
          >
            <PanelLeftOpen className="w-4 h-4 text-slate-800 animate-pulse" />
            <span>노트 목록 열기</span>
          </button>
        )}
        <div className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-8 shadow-xs flex flex-col items-center text-center animate-fade-in">
          <div className="w-14 h-14 bg-slate-100 text-slate-700 rounded-xl flex items-center justify-center mb-6 border border-slate-200/60">
            <CloudLightning className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight mb-2">선택된 노트가 없습니다</h2>
          <p className="text-slate-500 text-xs mb-6 leading-relaxed">
            왼쪽 사이드바에서 기존 노트를 선택하거나 <br />
            <strong className="text-slate-800 font-semibold">[새 노트 추가]</strong> 버튼으로 세분화된 아이디어를 입력하세요.
          </p>

          {!isSynced && (
            <div className="w-full bg-slate-50 border border-slate-200 rounded-lg p-4 text-left">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wide block mb-1">💡 CLOUD SYNC GUIDE</span>
              <p className="text-xs text-slate-500 leading-normal">
                현재 로컬 브라우저 저장소(LocalStorage)를 사용하고 있습니다. 
                Supabase를 연동하려면 데이터베이스 테이블을 만든 후, AI Studio 설정 Secrets 패널에서 Key들을 입력해주세요.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div id="note-editor-wrapper" className="flex-1 bg-white flex flex-col h-full relative overflow-hidden">
      
      {/* Editor Control/Status Header */}
      <div id="editor-header" className="h-16 border-b border-slate-100 px-8 flex items-center justify-between shrink-0 bg-white z-10">
        
        {/* Save Status & Metadata info */}
        <div className="flex items-center gap-4">
          {!isSidebarOpen && (
            <button
              onClick={onToggleSidebar}
              className="p-1 px-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200 bg-white flex items-center gap-1 text-xs font-semibold"
              title="목록 열기"
            >
              <PanelLeftOpen className="w-4 h-4 text-slate-800" />
              <span className="hidden sm:inline">노트 목록</span>
            </button>
          )}

          {renderStatusBadge()}
          
          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="w-3.5 h-3.5 text-slate-350" />
            <span>최종 수정: {formatFullDate(note.updated_at)}</span>
          </div>
        </div>

        {/* Spelling Check & Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Automatic Spell Check status indicator */}
          {content.trim() !== '' && (
            <div
              className={`flex items-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold tracking-tight transition duration-155 border ${
                typoCheckStatus === TypoCheckStatus.LOADING
                  ? 'bg-indigo-50 border-indigo-150 text-indigo-700'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
              title="AI가 입력된 본문의 오타·맞춤법을 항상 실시간으로 자동 분석합니다"
            >
              {typoCheckStatus === TypoCheckStatus.LOADING ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                  <span>AI 자동 분석 중...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                  <span>AI 실시간 오타 진단</span>
                </>
              )}
            </div>
          )}

          {/* Copy Note Content to Clipboard */}
          <button
            id="btn-copy-note-text"
            onClick={handleCopyText}
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium transition duration-150 cursor-pointer hover:bg-slate-50 ${
              isCopied
                ? 'text-emerald-500 font-semibold'
                : 'text-slate-400 hover:text-slate-700'
            }`}
            title="노트 본문 복사하기"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{isCopied ? '복사 완료!' : '본문 복사'}</span>
          </button>

          {/* Delete Note action button */}
          <button
            id="btn-editor-delete-note"
            onClick={() => onDeleteNote(note.id)}
            className="flex items-center gap-1.5 text-slate-400 hover:text-red-500 py-1.5 px-3 rounded-lg text-xs font-medium transition duration-150 cursor-pointer hover:bg-slate-50"
            title="이 노트 삭제"
          >
            <Trash2 className="w-4 h-4" />
            <span>노트 삭제</span>
          </button>
        </div>
      </div>

      {/* Main Container splits into Editor and Spell Checker suggestions */}
      <div className="flex-1 flex flex-row overflow-hidden w-full h-full">
        
        {/* Main Editing Sheet */}
        <div id="editor-body-container" className="flex-1 overflow-y-auto p-12 max-w-4xl mx-auto w-full flex flex-col">
            
            {/* Note Title Input */}
            <input
              id="editor-title-field"
              type="text"
              placeholder="노트 제목을 입력하세요..."
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className="w-full text-4xl font-bold text-slate-900 border-none outline-none focus:ring-0 placeholder-slate-200 mb-8 font-sans tracking-tight"
            />

            {/* Note Content Textarea */}
            <textarea
              id="editor-content-field"
              placeholder="자유롭게 내용을 작성하세요..."
              value={content}
              onChange={(e) => onContentChange(e.target.value)}
              className="w-full flex-1 min-h-[350px] border-none outline-none focus:ring-0 resize-none font-sans text-lg text-slate-700 leading-relaxed placeholder-slate-200"
              style={{ tabSize: 4 }}
            />
        </div>

        {/* AI Typo Spelling correction slide panel */}
        {showSpellCheckPanel && (typoSuggestions.length > 0 || typoCheckStatus === TypoCheckStatus.LOADING) && (
          <aside 
            id="spell-check-panel" 
            className="w-80 border-l border-slate-150 bg-slate-50 flex flex-col h-full shrink-0 z-25 animate-fade-in"
          >
            {/* Panel Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span className="font-semibold text-xs text-slate-800 tracking-tight">AI 오타·맞춤법 교정 제안</span>
                {typoSuggestions.length > 0 && (
                  <span className="bg-indigo-50 text-indigo-700 text-[10px] px-2 py-0.5 rounded-full font-bold">
                    {typoSuggestions.length}
                  </span>
                )}
              </div>
              <button 
                onClick={onClearSuggestions}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 cursor-pointer"
                title="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Panel Suggestions scroll-list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {typoCheckStatus === TypoCheckStatus.LOADING ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400">
                  <Loader2 className="w-8 h-8 animate-spin mb-3 text-indigo-500" />
                  <p className="text-xs">전체 본문을 한 자 한 자 분석하여<br />오타와 부자연스러운 어법을 찾아내고 있습니다.</p>
                </div>
              ) : typoSuggestions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400">
                  <CheckCircle className="w-8 h-8 text-emerald-500 mb-3" />
                  <p className="text-xs font-semibold text-slate-800">오타를 발견하지 못했습니다!</p>
                  <p className="text-[11px] mt-1 text-slate-400">텍스트 상태가 매우 모범적이고 깔끔합니다.</p>
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-center pb-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wide">제안 목록</span>
                    <button 
                      onClick={onApplyAllCorrections}
                      className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer hover:underline"
                    >
                      모두 교정하기
                    </button>
                  </div>

                  {typoSuggestions.map((item, index) => (
                    <div 
                      key={index} 
                      className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5 shadow-xs hover:border-slate-300 transition-colors"
                    >
                      {/* Typo Correction side-by-side comparative path */}
                      <div className="flex items-center flex-wrap gap-1.5 text-xs">
                        <span className="text-red-500 line-through bg-red-50 px-1.5 py-0.5 rounded font-mono">
                          {item.original}
                        </span>
                        <ChevronRight className="w-3 h-3 text-slate-400" />
                        <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded font-mono">
                          {item.suggested}
                        </span>
                      </div>

                      {/* Explanation of rule */}
                      <p className="text-slate-500 text-[11px] leading-relaxed flex items-start gap-1">
                        <Info className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                        <span>{item.explanation}</span>
                      </p>

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                        <button
                          onClick={() => onDismissCorrection(index)}
                          className="px-2 py-1 rounded text-[10px] font-medium text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          제외
                        </button>
                        <button
                          onClick={() => onApplyCorrection(item.original, item.suggested)}
                          className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Check className="w-3 h-3" />
                          <span>적용</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Micro-footer indicator info */}
            <div className="p-3 bg-slate-100 border-t border-slate-200 text-[10px] text-slate-450 text-center select-none font-mono tracking-tight">
              Powered by Google Gemini 3.5
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
