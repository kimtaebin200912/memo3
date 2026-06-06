/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Note } from './types';

// Detect credentials from environment variables
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('your-supabase-project'));

let supabase: SupabaseClient | null = null;
if (isSupabaseConfigured) {
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
  }
}

// Ensure unique UUID-like IDs for localStorage fallback
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Default initial notes if empty
const DEFAULT_NOTES: Note[] = [
  {
    id: 'intro-note',
    title: '👋 환영합니다! 자동 저장 노트',
    content: `이 메모장은 입력하는 즉시 실시간으로 자동 저장됩니다!

[기능 안내]
1. 📝 작성하는 모든 내용은 0.5초 디바운스를 통해 자동으로 저장됩니다.
2. 🔄 Supabase가 연결되면 클라우드에, 연결되지 않은 상태라면 안전하게 브라우저 LocalStorage에 자동 저장됩니다.
3. 🎨 좌측 사이드바에서 원하는 노트를 선택하거나 삭제할 수 있습니다.
4. ✨ 깔끔한 스타일의 테마가 지원됩니다.

[Supabase 테이블 생성 방법]
연동을 하려면 Supabase SQL Editor에 아래 쿼리를 입력해 편하게 테이블을 만드세요:

\`\`\`sql
CREATE TABLE notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT DEFAULT '새 노트',
  content TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
\`\`\`

그 다음 AI Studio Secrets(설정) 또는 환경 변수에 아래 키들을 기입하시면 됩니다!
- VITE_SUPABASE_URL
- VITE_SUPABASE_ANON_KEY
`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

export async function fetchNotes(): Promise<Note[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('notes')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) {
        throw error;
      }
      if (data) {
        return data as Note[];
      }
    } catch (err) {
      console.warn('Supabase fetch failed, rolling back to client storage:', err);
      // Fallback below
    }
  }

  // LocalStorage fallback
  const cached = localStorage.getItem('autosave_notes');
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as Note[];
      return parsed.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
    } catch {
      return DEFAULT_NOTES;
    }
  }
  localStorage.setItem('autosave_notes', JSON.stringify(DEFAULT_NOTES));
  return DEFAULT_NOTES;
}

export async function createNote(initialTitle?: string, initialContent?: string): Promise<Note> {
  const newNoteData = {
    title: initialTitle || '새 노트',
    content: initialContent || '',
  };

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('notes')
        .insert([newNoteData])
        .select()
        .single();

      if (error) {
        throw error;
      }
      if (data) {
        return data as Note;
      }
    } catch (err) {
      console.warn('Supabase insert failed, creating in local storage:', err);
    }
  }

  // LocalStorage fallback
  const now = new Date().toISOString();
  const newNote: Note = {
    id: generateUUID(),
    title: newNoteData.title,
    content: newNoteData.content,
    created_at: now,
    updated_at: now
  };

  const cached = localStorage.getItem('autosave_notes');
  let current: Note[] = cached ? JSON.parse(cached) : [];
  current.unshift(newNote);
  localStorage.setItem('autosave_notes', JSON.stringify(current));
  return newNote;
}

export async function updateNote(id: string, updates: Partial<Note>): Promise<void> {
  const updatedTime = new Date().toISOString();
  const payload = {
    ...updates,
    updated_at: updatedTime
  };

  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('notes')
        .update(payload)
        .eq('id', id);

      if (error) {
        throw error;
      }
      return;
    } catch (err) {
      console.warn('Supabase update failed, updating in local storage:', err);
    }
  }

  // LocalStorage fallback
  const cached = localStorage.getItem('autosave_notes');
  if (cached) {
    const current: Note[] = JSON.parse(cached);
    const index = current.findIndex(n => n.id === id);
    if (index !== -1) {
      current[index] = {
        ...current[index],
        ...updates,
        updated_at: updatedTime
      };
      localStorage.setItem('autosave_notes', JSON.stringify(current));
    }
  }
}

export async function deleteNote(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('notes')
        .delete()
        .eq('id', id);

      if (error) {
        throw error;
      }
      return;
    } catch (err) {
      console.warn('Supabase delete failed, deleting from local storage:', err);
    }
  }

  // LocalStorage fallback
  const cached = localStorage.getItem('autosave_notes');
  if (cached) {
    const current: Note[] = JSON.parse(cached);
    const filtered = current.filter(n => n.id !== id);
    localStorage.setItem('autosave_notes', JSON.stringify(filtered));
  }
}
