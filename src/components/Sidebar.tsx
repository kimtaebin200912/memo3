/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Plus, Search, Trash2, Cloud, CloudOff, FileText, PanelLeftClose } from 'lucide-react';
import { Note } from '../types';

interface SidebarProps {
  notes: Note[];
  selectedNoteId: string | null;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onDeleteNote: (id: string, e: React.MouseEvent) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  isSynced: boolean;
  onCloseSidebar: () => void;
}

export default function Sidebar({
  notes,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  onDeleteNote,
  searchQuery,
  onSearchQueryChange,
  isSynced,
  onCloseSidebar
}: SidebarProps) {
  
  // Format dates in a Korean relative format
  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      
      if (diffMins < 1) return '방금 전';
      if (diffMins < 60) return `${diffMins}분 전`;
      if (diffHours < 24) return `${diffHours}시간 전`;
      
      // Standard local date string if older
      return date.toLocaleDateString('ko-KR', {
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return '';
    }
  };

  const filteredNotes = notes.filter(note => {
    const query = searchQuery.toLowerCase();
    return (
      note.title.toLowerCase().includes(query) ||
      note.content.toLowerCase().includes(query)
    );
  });

  return (
    <aside id="notes-sidebar" className="w-80 bg-slate-50 border-r border-slate-200 flex flex-col h-full shrink-0">
      {/* Sidebar Header */}
      <div className="p-5 flex flex-col gap-3.5 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-slate-200 text-slate-800 rounded">
              <FileText className="w-4.5 h-4.5" />
            </span>
            <h1 className="font-semibold text-slate-900 tracking-tight text-base">자동 저장 노트</h1>
          </div>
          
          <div className="flex items-center gap-1.5">
            {/* Supabase connection badge */}
            <div 
              title={isSynced ? 'Supabase Cloud에 연결됨' : '개발자 Secret을 통해 Supabase를 연동하세요 (로컬 저장 중)'}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-all duration-200 border ${
                isSynced 
                  ? 'text-emerald-700 bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50' 
                  : 'text-slate-500 bg-slate-100/50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {isSynced ? (
                <>
                  <Cloud className="w-3 h-3 text-emerald-600 animate-pulse" />
                  <span>연동됨</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3 h-3 text-slate-400" />
                  <span>로컬</span>
                </>
              )}
            </div>

            {/* Close Sidebar button */}
            <button
              onClick={onCloseSidebar}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              title="목록 접기"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            id="sidebar-search-input"
            type="text"
            placeholder="노트 검색..."
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 transition-colors placeholder:text-slate-400 text-slate-800"
          />
        </div>

        {/* "+ Create Note" button */}
        <button
          id="btn-create-note"
          onClick={onCreateNote}
          className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white font-medium py-2 px-4 rounded-lg text-xs transition-all duration-200 group cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4 transition-transform group-hover:scale-105" />
          <span>새 노트 추가</span>
        </button>
      </div>

      {/* Scrollable Note List */}
      <nav id="notes-list-container" className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5 custom-scrollbar">
        {filteredNotes.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            {searchQuery ? '일치하는 노트를 찾을 수 없습니다.' : '노트가 비어 있습니다.'}
          </div>
        ) : (
          filteredNotes.map((note) => {
            const isSelected = note.id === selectedNoteId;
            return (
              <div
                id={`note-item-${note.id}`}
                key={note.id}
                onClick={() => onSelectNote(note.id)}
                className={`group relative p-3 flex flex-col gap-1 cursor-pointer transition-all duration-150 rounded-lg border ${
                  isSelected
                    ? 'bg-white border-slate-200 shadow-sm'
                    : 'bg-transparent border-transparent hover:bg-slate-100'
                }`}
              >
                <div className="flex items-start justify-between pr-5">
                  <h3 className={`font-medium text-xs truncate ${
                    isSelected ? 'text-slate-900 font-semibold' : 'text-slate-700 group-hover:text-slate-900'
                  }`}>
                    {note.title.trim() === '' ? '제목 없는 노트' : note.title}
                  </h3>
                  
                  {/* Delete button (displays on hover) */}
                  <button
                    id={`btn-delete-note-${note.id}`}
                    onClick={(e) => onDeleteNote(note.id, e)}
                    className="absolute right-2 top-2.5 p-1 text-slate-400 hover:text-red-550 hover:bg-slate-100 rounded opacity-0 group-hover:opacity-100 transition-opacity duration-150 cursor-pointer"
                    title="노트 삭제"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 line-clamp-1 leading-normal pr-2">
                  {note.content.trim() === '' ? '내용 없음' : note.content}
                </p>

                <div className="flex items-center justify-between mt-1 pt-1">
                  <span className="text-[9px] font-mono text-slate-450">
                    {formatTime(note.updated_at)}
                  </span>
                  {isSelected && <span className="text-slate-905 w-1 h-1 bg-slate-900 rounded-full"></span>}
                </div>
              </div>
            );
          })
        )}
      </nav>

      {/* Micro-brand watermark instead of generic margin-clutter */}
      <div className="p-3.5 border-t border-slate-200 text-[10px] text-slate-400 flex items-center justify-between bg-slate-50/50">
        <span>Workspace Note App</span>
        <span className="font-mono text-[9px] opacity-75">v1.1</span>
      </div>
    </aside>
  );
}
