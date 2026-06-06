/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  fetchNotes, 
  createNote, 
  updateNote, 
  deleteNote, 
  isSupabaseConfigured 
} from './supabaseService';
import { Note, SaveStatus, TypoSuggestion, TypoCheckStatus } from './types';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export default function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  
  // Sidebar visibility preference saved in localStorage
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('isSidebarOpen');
    return saved !== 'false';
  });

  const handleToggleSidebar = () => {
    setIsSidebarOpen(prev => {
      const next = !prev;
      localStorage.setItem('isSidebarOpen', String(next));
      return next;
    });
  };

  const handleCloseSidebar = () => {
    setIsSidebarOpen(false);
    localStorage.setItem('isSidebarOpen', 'false');
  };
  
  // Local active editor inputs
  const [editorTitle, setEditorTitle] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(SaveStatus.IDLE);
  
  // Search query
  const [searchQuery, setSearchQuery] = useState('');

  // Custom confirmation modal state
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);

  // AI Spellcheck status
  const [typoSuggestions, setTypoSuggestions] = useState<TypoSuggestion[]>([]);
  const [typoCheckStatus, setTypoCheckStatus] = useState<TypoCheckStatus>(TypoCheckStatus.IDLE);

  // Refs for tracking changes and debounce timer
  const lastSavedState = useRef<{ id: string; title: string; content: string } | null>(null);
  const debounceTimer = useRef<NodeJS.Timeout | undefined>(undefined);
  const typoDebounceTimer = useRef<NodeJS.Timeout | undefined>(undefined);

  // 1. Fetch notes on initial load
  useEffect(() => {
    async function loadInitialNotes() {
      try {
        const loaded = await fetchNotes();
        setNotes(loaded);
        if (loaded.length > 0) {
          setSelectedNoteId(loaded[0].id);
        }
      } catch (err) {
        console.error('Error loading initial notes:', err);
      }
    }
    loadInitialNotes();
  }, []);

  // 2. Select note handler, saves previous outstanding edits immediately
  const handleSelectNote = (id: string) => {
    if (id === selectedNoteId) return;

    // Flush pending changes of previous note if they exist
    if (selectedNoteId && lastSavedState.current) {
      const prevId = lastSavedState.current.id;
      const titleChanged = editorTitle !== lastSavedState.current.title;
      const contentChanged = editorContent !== lastSavedState.current.content;

      if (titleChanged || contentChanged) {
        // Run synchronous-like immediate DB save
        updateNote(prevId, { title: editorTitle, content: editorContent });
        
        // Update Sidebar list state immediately so that the title remains synced
        setNotes(prev => {
          return prev.map(note => {
            if (note.id === prevId) {
              return {
                ...note,
                title: editorTitle,
                content: editorContent,
                updated_at: new Date().toISOString()
              };
            }
            return note;
          }).sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
        });
      }
    }

    // Reset spellcheck recommendations on switching notes
    setTypoSuggestions([]);
    setTypoCheckStatus(TypoCheckStatus.IDLE);

    // Load new note
    setSelectedNoteId(id);
  };

  // 3. Load note properties when selectedNoteId changes
  useEffect(() => {
    // Clear any pending timers
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    if (selectedNoteId) {
      const currentNote = notes.find(n => n.id === selectedNoteId);
      if (currentNote) {
        setEditorTitle(currentNote.title);
        setEditorContent(currentNote.content);
        setSaveStatus(SaveStatus.IDLE);
        
        // Set up fresh baseline for modification comparisons
        lastSavedState.current = {
          id: currentNote.id,
          title: currentNote.title,
          content: currentNote.content
        };
      }
    } else {
      setEditorTitle('');
      setEditorContent('');
      setSaveStatus(SaveStatus.IDLE);
      lastSavedState.current = null;
    }
  }, [selectedNoteId]);

  // 4. Debounced auto-saving hook
  useEffect(() => {
    if (!selectedNoteId || !lastSavedState.current) return;

    // Check if anything has actually been edited by the user
    const titleChanged = editorTitle !== lastSavedState.current.title;
    const contentChanged = editorContent !== lastSavedState.current.content;

    if (titleChanged || contentChanged) {
      setSaveStatus(SaveStatus.SAVING);

      // Clear existing active debounce timers
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }

      // Prepare 600ms debounce
      debounceTimer.current = setTimeout(async () => {
        const idToSave = selectedNoteId;
        const finalTitle = editorTitle;
        const finalContent = editorContent;

        try {
          await updateNote(idToSave, { title: finalTitle, content: finalContent });
          
          // Update baseline representation
          lastSavedState.current = {
            id: idToSave,
            title: finalTitle,
            content: finalContent
          };

          // Synchronize local listed state securely
          setNotes(prev => {
            return prev.map(note => {
              if (note.id === idToSave) {
                return {
                  ...note,
                  title: finalTitle,
                  content: finalContent,
                  updated_at: new Date().toISOString()
                };
              }
              return note;
            }).sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
          });

          setSaveStatus(SaveStatus.SAVED);
        } catch (err) {
          console.error('Debounced save action failed:', err);
          setSaveStatus(SaveStatus.ERROR);
        }
      }, 600);
    }

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [editorTitle, editorContent, selectedNoteId]);

  // 5. Create new note
  const handleCreateNote = async () => {
    try {
      const newNote = await createNote();
      setNotes(prev => [newNote, ...prev]);
      setSelectedNoteId(newNote.id);
      
      // Reset spellcheck suggestions
      setTypoSuggestions([]);
      setTypoCheckStatus(TypoCheckStatus.IDLE);
    } catch (err) {
      console.error('Error creating new note:', err);
    }
  };

  // 6. Sidebar deletion handler
  const handleDeleteTrigger = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const note = notes.find(n => n.id === id);
    if (note) {
      setNoteToDelete(note);
    }
  };

  // 7. Editor deletion handler
  const handleEditorDeleteTrigger = (id: string) => {
    const note = notes.find(n => n.id === id);
    if (note) {
      setNoteToDelete(note);
    }
  };

  // 8. Final delete confirmer
  const handleConfirmDelete = async () => {
    if (!noteToDelete) return;
    
    const id = noteToDelete.id;
    try {
      // Clear current timers immediately
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      
      await deleteNote(id);
      
      setNotes(prev => prev.filter(n => n.id !== id));
      
      // If we deleted the active note, select another
      if (selectedNoteId === id) {
        const remaining = notes.filter(n => n.id !== id);
        if (remaining.length > 0) {
          setSelectedNoteId(remaining[0].id);
        } else {
          setSelectedNoteId(null);
        }
      }
      
      // Clear suggestions if deleted note was selected
      setTypoSuggestions([]);
      setTypoCheckStatus(TypoCheckStatus.IDLE);
      
      setNoteToDelete(null);
    } catch (err) {
      console.error('Error deleting note:', err);
    }
  };

  // 9. Automatic debounced AI typo checking
  useEffect(() => {
    if (!selectedNoteId || !editorContent || editorContent.trim() === "") {
      setTypoSuggestions([]);
      setTypoCheckStatus(TypoCheckStatus.IDLE);
      return;
    }

    // Set checking status to loading when typing starts so we can show a small background indicator
    setTypoCheckStatus(TypoCheckStatus.LOADING);

    if (typoDebounceTimer.current) {
      clearTimeout(typoDebounceTimer.current);
    }

    typoDebounceTimer.current = setTimeout(async () => {
      try {
        const response = await fetch("/api/check-typos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: editorContent }),
        });

        if (!response.ok) {
          throw new Error("서버 통신 중 오류가 발생했습니다.");
        }

        const data = await response.json();
        if (data.success) {
          setTypoSuggestions(data.typos || []);
          setTypoCheckStatus(TypoCheckStatus.SUCCESS);
        } else {
          setTypoCheckStatus(TypoCheckStatus.FAILED);
        }
      } catch (err) {
        console.error("AI Auto Typo analysis failed:", err);
        setTypoCheckStatus(TypoCheckStatus.FAILED);
      }
    }, 1500); // Trigger 1.5 seconds after user stops typing

    return () => {
      if (typoDebounceTimer.current) {
        clearTimeout(typoDebounceTimer.current);
      }
    };
  }, [editorContent, selectedNoteId]);

  // Fallback / manual force check trigger
  const handleCheckTypos = async () => {
    if (!editorContent || editorContent.trim() === "") return;

    setTypoCheckStatus(TypoCheckStatus.LOADING);
    try {
      const response = await fetch("/api/check-typos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editorContent }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setTypoSuggestions(data.typos || []);
          setTypoCheckStatus(TypoCheckStatus.SUCCESS);
          return;
        }
      }
      setTypoCheckStatus(TypoCheckStatus.FAILED);
    } catch (err) {
      console.error("AI Typos check error:", err);
      setTypoCheckStatus(TypoCheckStatus.FAILED);
    }
  };

  // 10. Single correction applicator
  const handleApplyCorrection = (original: string, suggested: string) => {
    // Escape special regex characters in original string to safely replace
    const escapeRegex = (string: string) => string.replace(/[/\-\\^$*+?.()|[\]{}]/g, '\\$&');
    const escaped = escapeRegex(original);
    
    // Perform dynamic string replacement on active editing values
    const nextContent = editorContent.replace(new RegExp(escaped, 'g'), suggested);
    setEditorContent(nextContent);

    // Filter out resolved corrections from list
    setTypoSuggestions(prev => prev.filter(item => item.original !== original));
  };

  // 11. Complete batch corrections applicator
  const handleApplyAllCorrections = () => {
    let nextContent = editorContent;
    
    // Sequential step replacement across all active propositions
    typoSuggestions.forEach(item => {
      const escapeRegex = (string: string) => string.replace(/[/\-\\^$*+?.()|[\]{}]/g, '\\$&');
      const escaped = escapeRegex(item.original);
      nextContent = nextContent.replace(new RegExp(escaped, 'g'), item.suggested);
    });

    setEditorContent(nextContent);
    setTypoSuggestions([]);
  };

  // 12. Decline certain proposition
  const handleDismissCorrection = (index: number) => {
    setTypoSuggestions(prev => prev.filter((_, idx) => idx !== index));
  };

  // 13. Exit suggestion lists
  const handleClearSuggestions = () => {
    setTypoSuggestions([]);
    setTypoCheckStatus(TypoCheckStatus.IDLE);
  };

  const selectedNote = notes.find(n => n.id === selectedNoteId) || null;

  return (
    <div id="app-container" className="flex h-screen bg-white font-sans text-slate-900 antialiased overflow-hidden">
      
      {/* Search and Sidebar list */}
      {isSidebarOpen && (
        <Sidebar
          notes={notes}
          selectedNoteId={selectedNoteId}
          onSelectNote={handleSelectNote}
          onCreateNote={handleCreateNote}
          onDeleteNote={handleDeleteTrigger}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          isSynced={isSupabaseConfigured}
          onCloseSidebar={handleCloseSidebar}
        />
      )}

      {/* Editor component */}
      <Editor
        note={selectedNote}
        title={editorTitle}
        content={editorContent}
        onTitleChange={setEditorTitle}
        onContentChange={setEditorContent}
        saveStatus={saveStatus}
        onDeleteNote={handleEditorDeleteTrigger}
        isSynced={isSupabaseConfigured}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        
        // AI spelling corrections
        typoSuggestions={typoSuggestions}
        typoCheckStatus={typoCheckStatus}
        onCheckTypos={handleCheckTypos}
        onApplyCorrection={handleApplyCorrection}
        onApplyAllCorrections={handleApplyAllCorrections}
        onDismissCorrection={handleDismissCorrection}
        onClearSuggestions={handleClearSuggestions}
      />

      {/* Custom, elegant non-blocking deletion modal (fits iframe restrictions beautifully) */}
      {noteToDelete && (
        <div id="delete-modal-overlay" className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 transition-all animate-fade-in">
          <div 
            id="delete-modal-box" 
            className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 border border-slate-200 transform scale-100 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5 text-red-650">
                <span className="p-2 bg-red-50 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-red-650" />
                </span>
                <h3 className="font-semibold text-slate-900 text-sm">노트 삭제</h3>
              </div>
              <button 
                onClick={() => setNoteToDelete(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer animate-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-500 leading-relaxed">
              노트 <strong className="text-slate-800 font-semibold">"{noteToDelete.title || '제목 없는 노트'}"</strong>를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
            </div>

            <div className="flex items-center justify-end gap-3 mt-2">
              <button
                id="btn-confirm-delete-cancel"
                onClick={() => setNoteToDelete(null)}
                className="py-1.5 px-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs transition duration-150 cursor-pointer"
              >
                취소
              </button>
              <button
                id="btn-confirm-delete-execute"
                onClick={handleConfirmDelete}
                className="py-1.5 px-3.5 rounded-lg bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-medium text-xs flex items-center gap-1.5 transition duration-150 cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>삭제하기</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
