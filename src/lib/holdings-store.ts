// 持仓记录：Supabase（云端）优先，失败回退本机 localStorage
// 云端表 holdings：record_id / snapshot_time / name / amount
// 一次快照（HoldingRecord）拆成多行，共享同一 record_id + snapshot_time

export interface HoldingEntry {
  name: string;
  amount: number;
}

export interface HoldingRecord {
  id: string; // 即云端 record_id
  time: string; // 即云端 snapshot_time
  entries: HoldingEntry[];
}

const SB_URL = 'https://ioykcfvaqqyjbenfcgus.supabase.co';
const SB_KEY = 'sb_publishable_4G-uvIeHoq79xMX-3NYIhQ_f3xj1KZJ';
const LOCAL_KEY = 'qingsuan_holdings_v2';

interface HoldingRow {
  id: number;
  created_at: string;
  record_id: string;
  snapshot_time: string;
  name: string;
  amount: number;
}

function sbHeaders(): Record<string, string> {
  return {
    apikey: SB_KEY,
    Authorization: 'Bearer ' + SB_KEY,
    'Content-Type': 'application/json',
  };
}

function loadLocal(): HoldingRecord[] {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') as HoldingRecord[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveLocal(records: HoldingRecord[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(records));
  } catch {
    // 隐私模式忽略
  }
}

function groupRows(rows: HoldingRow[]): HoldingRecord[] {
  const map = new Map<string, HoldingRecord>();
  for (const row of rows) {
    let rec = map.get(row.record_id);
    if (!rec) {
      rec = { id: row.record_id, time: row.snapshot_time, entries: [] };
      map.set(row.record_id, rec);
    }
    rec.entries.push({ name: row.name, amount: Number(row.amount) });
  }
  return Array.from(map.values());
}

export async function listHoldings(): Promise<HoldingRecord[]> {
  try {
    const res = await fetch(
      SB_URL + '/rest/v1/holdings?select=*&order=snapshot_time.desc,id.desc&limit=5000',
      { headers: sbHeaders(), cache: 'no-store' },
    );
    if (!res.ok) throw new Error('读取失败：' + res.status);
    return groupRows((await res.json()) as HoldingRow[]);
  } catch {
    return loadLocal();
  }
}

export async function insertHolding(record: HoldingRecord): Promise<HoldingRecord> {
  const rows = record.entries.map((e) => ({
    record_id: record.id,
    snapshot_time: record.time,
    name: e.name,
    amount: e.amount,
  }));

  try {
    const res = await fetch(SB_URL + '/rest/v1/holdings', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'return=representation' }),
      body: JSON.stringify(rows),
    });
    if (!res.ok) throw new Error('写入失败：' + res.status);
    return record;
  } catch {
    const local = loadLocal();
    local.unshift(record);
    saveLocal(local);
    return record;
  }
}

export async function deleteHolding(recordId: string): Promise<void> {
  try {
    const res = await fetch(SB_URL + '/rest/v1/holdings?record_id=eq.' + encodeURIComponent(recordId), {
      method: 'DELETE',
      headers: sbHeaders(),
    });
    if (!res.ok) throw new Error('删除失败：' + res.status);
  } catch {
    saveLocal(loadLocal().filter((r) => r.id !== recordId));
  }
}
