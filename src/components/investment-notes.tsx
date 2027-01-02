'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { addNote, deleteNote, listNotes, type Note, type NoteKind } from '@/lib/notes-store';

const WEATHERS = ['晴', '多云', '阴', '雨', '雪'];

const KINDS: { value: NoteKind; label: string }[] = [
  { value: 'journal', label: '投资随笔' },
  { value: 'reflection', label: '投资心得' },
];

function kindLabel(kind: string): string {
  return KINDS.find((k) => k.value === kind)?.label ?? kind;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function nowTime(): string {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export default function InvestmentNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [weather, setWeather] = useState('晴');
  const [kind, setKind] = useState<NoteKind>('journal');
  const [text, setText] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    let mounted = true;
    listNotes().then((r) => {
      if (mounted) setNotes(r);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const handleSave = async () => {
    const c = text.trim();
    if (!c) {
      setToast('写点内容再保存');
      return;
    }
    await addNote(kind, c, weather, nowTime());
    setNotes(await listNotes());
    setText('');
    setToast('已记录');
  };

  const handleDelete = async (n: Note) => {
    if (!window.confirm('删除这条记录？')) return;
    try {
      await deleteNote(n.id);
      setNotes(await listNotes());
      setToast('已删除');
    } catch {
      setToast('删除失败');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>札记</CardTitle>
        <CardDescription>随手记录投资随笔与投资心得</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 第一行：天气 */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-12 text-sm text-slate-500">天气</span>
          {WEATHERS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWeather(w)}
              className={
                weather === w
                  ? 'rounded-full bg-teal-600 px-3 py-1 text-sm text-white'
                  : 'rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-600'
              }
            >
              {w}
            </button>
          ))}
        </div>

        {/* 第二行：笔记类型 */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-12 text-sm text-slate-500">类型</span>
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              onClick={() => setKind(k.value)}
              className={
                kind === k.value
                  ? 'rounded-full bg-teal-600 px-3 py-1 text-sm text-white'
                  : 'rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-600'
              }
            >
              {k.label}
            </button>
          ))}
        </div>

        {/* 下方：内容 */}
        <div className="space-y-2">
          <Textarea
            placeholder="写下内容…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-28"
          />
          <div className="flex justify-end">
            <Button onClick={handleSave}>保存</Button>
          </div>
        </div>

        {/* 列表 */}
        {notes.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">还没有记录，写下第一条吧。</p>
        ) : (
          <div className="divide-y rounded-lg border">
            {notes.map((n) => (
              <div key={String(n.id)} className="px-3 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>{n.entry_time}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{kindLabel(n.kind)}</span>
                  {n.weather && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{n.weather}</span>
                  )}
                  <button type="button" className="ml-auto text-red-600 hover:underline" onClick={() => handleDelete(n)}>
                    删除
                  </button>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{n.content}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {toast && (
        <div className="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </Card>
  );
}
