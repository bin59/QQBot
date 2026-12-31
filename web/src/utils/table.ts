/**
 * 通用表格助手：分页（页大小 10~1000）+ 列排序，排序/页大小存 localStorage。
 * 替代旧 shared.ts 里的 tblReadPref / tblSortRows / tblSlice 系列。
 */
export const TBL_PAGE_SIZES = [10, 20, 50, 100, 200, 500, 1000];

/** 这些列点第一次默认倒序（数字 / 时间），其余默认正序（文本） */
const TBL_DESC_KEYS: Record<string, boolean> = {
  id: true, loginCount: true, javaLimit: true, bedrockLimit: true, boundAt: true, lastSeen: true,
  todayScore: true, lastGainAt: true, delta: true, createdAt: true, received: true, givers: true,
  score: true, totalGiven: true, lastDate: true, level: true,
};

export interface TblState {
  page: number;
  size: number;
  sort: string;
  dir: 'asc' | 'desc';
}

export function readTblPref(key: string, def: Partial<TblState> = {}): TblState {
  const base: TblState = {
    page: 1,
    size: TBL_PAGE_SIZES.indexOf(Number(def.size)) >= 0 ? Number(def.size) : 20,
    sort: def.sort || '',
    dir: def.dir === 'asc' ? 'asc' : 'desc',
  };
  try {
    const saved = JSON.parse(localStorage.getItem('qqbot.tbl.' + key) || 'null') as Partial<TblState> | null;
    if (saved && typeof saved === 'object') {
      const size = Number(saved.size);
      if (TBL_PAGE_SIZES.indexOf(size) >= 0) base.size = size;
      if (saved.sort) base.sort = String(saved.sort);
      if (saved.dir === 'asc' || saved.dir === 'desc') base.dir = saved.dir;
    }
  } catch { /* ignore */ }
  return base;
}

export function saveTblPref(key: string, st: TblState): void {
  try {
    localStorage.setItem('qqbot.tbl.' + key, JSON.stringify({ size: st.size, sort: st.sort, dir: st.dir }));
  } catch { /* ignore */ }
}

function sortValue(value: unknown): number | string {
  if (value == null) return '';
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  if (text !== '' && /^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  return text.toLowerCase();
}

/** 排序：空值永远排最后；数字列按数值，其余按中文拼音序。 */
export function sortRows<T>(rows: T[], st: TblState): T[] {
  const list = (rows || []).slice();
  if (!st.sort) return list;
  const dir = st.dir === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    const av = sortValue(a ? (a as Record<string, unknown>)[st.sort] : '');
    const bv = sortValue(b ? (b as Record<string, unknown>)[st.sort] : '');
    if (av === bv) return 0;
    if (av === '' || av == null) return 1;
    if (bv === '' || bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av).localeCompare(String(bv), 'zh-CN', { numeric: true }) * dir;
  });
  return list;
}

export interface TblView<T> {
  rows: T[];
  total: number;
  pages: number;
  start: number;
}

/** 分页切片（就地修正 page 到合法范围）。 */
export function sliceRows<T>(rows: T[], st: TblState): TblView<T> {
  const total = (rows || []).length;
  const pages = Math.max(1, Math.ceil(total / st.size));
  if (st.page > pages) st.page = pages;
  if (st.page < 1) st.page = 1;
  const start = (st.page - 1) * st.size;
  return { rows: rows.slice(start, start + st.size), total, pages, start };
}

/** 点击表头排序按钮：同列翻转方向，新列按默认方向。记得随后 saveTblPref(key, st)。 */
export function tblSortClick(key: string, st: TblState): void {
  if (st.sort === key) st.dir = st.dir === 'asc' ? 'desc' : 'asc';
  else {
    st.sort = key;
    st.dir = TBL_DESC_KEYS[key] ? 'desc' : 'asc';
  }
  st.page = 1;
}

/** 表头排序箭头：当前列 ↑/↓，其它列 ↕。 */
export function tblArrow(st: TblState, key: string): string {
  if (st.sort !== key) return '↕';
  return st.dir === 'asc' ? '↑' : '↓';
}

/** 表头排序按钮的激活样式。 */
export function tblArrowClass(st: TblState, key: string): string {
  return st.sort === key ? ' active' : '';
}
