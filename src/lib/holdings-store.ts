// 持仓：每次「记录金额」写入一行（name + amount + 时间），按产品名称分组
// 云端表 holdings 复用现有字段：record_id(冗余填 name) / snapshot_time(记录时间) / name / amount

export interface HoldingEntry {
  name: string;
  amount: number;
  time: string; // 'YYYY-MM-DD HH:mm'
}

const SB_URL = 'https://ioykcfvaqqyjbenfcgus.supabase.co';
const SB_KEY = 'sb_publishable_4G-uvIeHoq79xMX-3NYIhQ_f3xj1KZJ';
const LOCAL_KEY = 'qingsuan_holdings_v3';

interface Row {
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

function loadLocal(): HoldingEntry[] {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') as HoldingEntry[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveLocal(entries: HoldingEntry[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(entries));
  } catch {
    // 隐私模式忽略
  }
}

export async function listEntries(): Promise<HoldingEntry[]> {
  try {
    const res = await fetch(
      SB_URL + '/rest/v1/holdings?select=*&order=snapshot_time.asc,id.asc&limit=10000',
      { headers: sbHeaders(), cache: 'no-store' },
    );
    if (!res.ok) throw new Error('读取失败：' + res.status);
    const rows = (await res.json()) as Row[];
    return rows.map((r) => ({ name: r.name, amount: Number(r.amount), time: r.snapshot_time }));
  } catch {
    return loadLocal();
  }
}

export async function addEntry(name: string, amount: number, time: string): Promise<void> {
  const row = { record_id: name, snapshot_time: time, name, amount };
  try {
    const res = await fetch(SB_URL + '/rest/v1/holdings', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'return=representation' }),
      body: JSON.stringify(row),
    });
    if (!res.ok) throw new Error('写入失败：' + res.status);
  } catch {
    const local = loadLocal();
    local.push({ name, amount, time });
    saveLocal(local);
  }
}

export async function deleteProduct(name: string): Promise<void> {
  try {
    const res = await fetch(SB_URL + '/rest/v1/holdings?name=eq.' + encodeURIComponent(name), {
      method: 'DELETE',
      headers: sbHeaders(),
    });
    if (!res.ok) throw new Error('删除失败：' + res.status);
  } catch {
    saveLocal(loadLocal().filter((e) => e.name !== name));
  }
}
