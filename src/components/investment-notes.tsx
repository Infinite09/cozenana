'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { addNote, deleteNote, listNotes, type Note } from '@/lib/notes-store';

const WEATHERS = ['晴', '多云', '阴', '雨', '雪'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function nowTime(): string {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

interface NotesListProps {
  items: Note[];
  empty: string;
  showWeather?: boolean;
  numbered?: boolean;
  onDelete: (note: Note) => void;
}

function NotesList({ items, empty, showWeather, numbered, onDelete }: NotesListProps) {
  if (!items.length) {
    return <p className="py-10 text-center text-sm text-slate-400">{empty}</p>;
  }
  return (
    <div className="divide-y rounded-lg border">
      {items.map((n, i) => (
        <div key={String(n.id)} className="px-3 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            {numbered && <span className="font-medium text-slate-600">{items.length - i}.</span>}
            <span>{n.entry_time}</span>
            {showWeather && n.weather && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{n.weather}</span>
            )}
            <button type="button" className="ml-auto text-red-600 hover:underline" onClick={() => onDelete(n)}>
              删除
            </button>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{n.content}</p>
        </div>
      ))}
    </div>
  );
}

export default function InvestmentNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [journalText, setJournalText] = useState('');
  const [weather, setWeather] = useState('晴');
  const [principleText, setPrincipleText] = useState('');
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

  const journal = notes.filter((n) => n.kind === 'journal');
  const principles = notes.filter((n) => n.kind === 'principle');

  const handleSaveJournal = async () => {
    const c = journalText.trim();
    if (!c) {
      setToast('写点内容再保存');
      return;
    }
    await addNote('journal', c, weather, nowTime());
    setNotes(await listNotes());
    setJournalText('');
    setToast('已记录');
  };

  const handleSavePrinciple = async () => {
    const c = principleText.trim();
    if (!c) {
      setToast('写点内容再保存');
      return;
    }
    await addNote('principle', c, null, nowTime());
    setNotes(await listNotes());
    setPrincipleText('');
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
        <CardTitle>投资笔记</CardTitle>
        <CardDescription>投资随笔像日记一样随手记，投资原则写下自己要遵守的规矩</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="journal">
          <TabsList className="w-full">
            <TabsTrigger value="journal">投资随笔</TabsTrigger>
            <TabsTrigger value="principle">投资原则</TabsTrigger>
          </TabsList>

          <TabsContent value="journal" className="mt-4 space-y-4">
            <div className="space-y-2">
              <Textarea
                placeholder="写下此刻的想法…"
                value={journalText}
                onChange={(e) => setJournalText(e.target.value)}
                className="min-h-28"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-slate-500">天气</span>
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
                <Button className="ml-auto" onClick={handleSaveJournal}>
                  保存随笔
                </Button>
              </div>
            </div>
            <NotesList items={journal} empty="还没有随笔，写下第一条吧。" showWeather onDelete={handleDelete} />
          </TabsContent>

          <TabsContent value="principle" className="mt-4 space-y-4">
            <div className="space-y-2">
              <Textarea
                placeholder="写下一条投资原则…"
                value={principleText}
                onChange={(e) => setPrincipleText(e.target.value)}
                className="min-h-28"
              />
              <div className="flex justify-end">
                <Button onClick={handleSavePrinciple}>保存原则</Button>
              </div>
            </div>
            <NotesList items={principles} empty="还没有原则，写下第一条吧。" numbered onDelete={handleDelete} />
          </TabsContent>
        </Tabs>
      </CardContent>

      {toast && (
        <div className="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </Card>
  );
}
