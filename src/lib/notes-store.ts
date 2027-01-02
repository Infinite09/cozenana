// 札记：投资随笔（journal）与投资心得（reflection）
// 云端表 notes：kind / content / weather / entry_time
// 云端不可用时先暂存本机，恢复后自动补同步到云端

export type NoteKind = 'journal' | 'reflection';

export interface Note {
  id: number | string;
  kind: NoteKind;
  content: string;
  weather?: string | null;
  entry_time: string; // 'YYYY-MM-DD HH:mm'
}

const SB_URL = 'https://ioykcfvaqqyjbenfcgus.supabase.co';
const SB_KEY = 'sb_publishable_4G-uvIeHoq79xMX-3NYIhQ_f3xj1KZJ';
const LOCAL_KEY = 'qingsuan_notes_local';

function sbHeaders(): Record<string, string> {
  return {
    apikey: SB_KEY,
    Authorization: 'Bearer ' + SB_KEY,
    'Content-Type': 'application/json',
  };
}

function loadLocal(): Note[] {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') as Note[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveLocal(notes: Note[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(notes));
  } catch {
    // 隐私模式忽略
  }
}

// 写入云端，成功返回记录，失败返回 null
async function post(note: Note): Promise<Note | null> {
  try {
    const res = await fetch(SB_URL + '/rest/v1/notes', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'return=representation' }),
      body: JSON.stringify({ kind: note.kind, content: note.content, weather: note.weather ?? null, entry_time: note.entry_time }),
    });
    if (!res.ok) return null;
    return ((await res.json()) as Note[])[0];
  } catch {
    return null;
  }
}

function byTimeDesc(a: Note, b: Note): number {
  return b.entry_time.localeCompare(a.entry_time);
}

export async function listNotes(): Promise<Note[]> {
  let rows: Note[];
  try {
    const res = await fetch(SB_URL + '/rest/v1/notes?select=*&order=id.desc&limit=2000', {
      headers: sbHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('读取失败：' + res.status);
    rows = (await res.json()) as Note[];
  } catch {
    return loadLocal().sort(byTimeDesc);
  }

  // 云端不可用期间暂存在本机的记录，补同步到云端；同步失败的继续留在本机并照常显示
  for (const local of loadLocal()) {
    const saved = await post(local);
    if (saved) {
      saveLocal(loadLocal().filter((n) => n.id !== local.id));
      rows.push(saved);
    } else {
      rows.push(local);
    }
  }
  return rows.sort(byTimeDesc);
}

export async function addNote(kind: NoteKind, content: string, weather: string | null, entryTime: string): Promise<Note> {
  const saved = await post({ id: 'pending', kind, content, weather, entry_time: entryTime });
  if (saved) return saved;
  const local: Note = { id: 'local_' + Date.now(), kind, content, weather, entry_time: entryTime };
  const arr = loadLocal();
  arr.push(local);
  saveLocal(arr);
  return local;
}

export async function deleteNote(id: number | string): Promise<void> {
  if (typeof id === 'string' && id.startsWith('local_')) {
    saveLocal(loadLocal().filter((n) => n.id !== id));
    return;
  }
  try {
    const res = await fetch(SB_URL + '/rest/v1/notes?id=eq.' + encodeURIComponent(String(id)), {
      method: 'DELETE',
      headers: sbHeaders(),
    });
    if (!res.ok) throw new Error('删除失败：' + res.status);
  } catch {
    throw new Error('删除失败');
  }
}
