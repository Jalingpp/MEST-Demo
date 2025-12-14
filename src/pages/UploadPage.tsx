import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useData } from '@/state/DataContext';
import { parseCSV, parseJSON, parseTXT } from '@/utils/data';
import type { NFTItem } from '@/state/types';
import { Skeleton } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { useNavigate } from 'react-router-dom';
import { BACKEND_URL } from '@/config';

function DropdownButton({ onPick }: { onPick: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);

  const pick = (accept: string) => {
    const input = inputRef.current!;
    input.accept = accept;
    input.multiple = false;
    input.click();
    setOpen(false);
  };

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button className="btn" onClick={() => setOpen(x => !x)} aria-haspopup="menu" aria-expanded={open}>选择本地文件 ▾</button>
      {open && (
        <div style={{ position: 'absolute', top: '110%', left: 0, background: '#0b1020', border: '1px solid var(--border)', borderRadius: 8, minWidth: 160, padding: 6, zIndex: 5 }} role="menu">
          <div className="tag" onClick={() => pick('.json,.JSON')} role="menuitem">JSON</div>
          <div style={{ height: 6 }} />
          <div className="tag" onClick={() => pick('.csv,.CSV')} role="menuitem">CSV</div>
          <div style={{ height: 6 }} />
          <div className="tag" onClick={() => pick('.txt,.TXT')} role="menuitem">TXT</div>
        </div>
      )}
      <input ref={inputRef} type="file" style={{ display: 'none' }} onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onPick(f);
        e.currentTarget.value = '';
      }} />
    </div>
  );
}

function FileDrop({ onFile }: { onFile: (file: File) => void }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files?.length) onFile(e.dataTransfer.files[0]); }}
      className="card"
      style={{ borderStyle: 'dashed', background: over ? '#0e1526' : undefined }}
    >
      <div className="row" style={{ justifyContent: 'center', textAlign: 'center', gap: 12 }}>
        <span>拖放文件到此区域，或使用右侧按钮选择（单文件）</span>
        <span className="kbd">JSON/CSV/TXT</span>
      </div>
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="card">
      <div className="card-title">{title}</div>
      <div style={{ fontSize: 24, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

export default function UploadPage() {
  const { state, actions } = useData();
  const [selected, setSelected] = useState<File | null>(null);
  const [parsed, setParsed] = useState<NFTItem[] | null>(null);
  const toast = useToast();
  const navigate = useNavigate();

  const onPick = useCallback((file: File) => {
    setSelected(file);
    setParsed(null);
  }, []);

  const handleLoad = useCallback(async () => {
    if (!selected) return;
    actions.setLoading(true);
    try {
      // Parse locally for preview/state
      const text = await selected.text();
      let items: NFTItem[] = [];
      if (selected.name.endsWith('.json') || selected.type.includes('json')) items = parseJSON(text);
      else if (selected.name.endsWith('.csv')) items = parseCSV(text);
      else items = parseTXT(text);
      if (!items.length) throw new Error('未解析到有效数据');
      setParsed(items);
      // merge with existing items (by id unique)
      const seen = new Set(state.items.map(i => i.id));
      const merged = state.items.concat(items.filter(i => !seen.has(i.id)));
      actions.loadItems(merged);
      // Sync to backend: single file
      const form = new FormData();
      form.append('file', selected, selected.name);
      try {
        const res = await fetch(`${BACKEND_URL}/api/upload-json`, { method: 'POST', body: form });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `后端返回 ${res.status}`);
        }
        toast(`已加载并写入索引：${items.length} 条`);
      } catch (e: any) {
        toast(`已加载本地，但后端写入失败：${e?.message || e}`);
      }
    } catch (e: any) {
      toast('解析失败：' + (e?.message || '未知错误'));
    } finally {
      actions.setLoading(false);
    }
  }, [selected, state.items, actions, toast]);

  const topKeywords = useMemo(() => {
    const entries = Object.entries(state.keywordCounts);
    return entries.sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [state.keywordCounts]);

  // 合约 -> NFT 数量统计
  const contractEntries = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of state.items) {
      map.set(it.contractAddress, (map.get(it.contractAddress) || 0) + 1);
    }
    const arr = Array.from(map.entries());
    arr.sort((a, b) => b[1] - a[1]);
    return arr; // [contract, count]
  }, [state.items]);

  return (
    <div className="grid cols-1" style={{ alignItems: 'start' }}>
      <div className="card">
        <div className="card-title">文件上传</div>
        <div className="row space-between" style={{ marginBottom: 8 }}>
          <DropdownButton onPick={onPick} />
          <button className="btn primary" onClick={handleLoad} disabled={!selected}>上传</button>
        </div>
        <FileDrop onFile={onPick} />
        <div style={{ marginTop: 8 }} className="muted">{selected ? `已选择：${selected.name}` : '未选择文件'}</div>
        {state.loading && <Skeleton height={10} />}
        <div style={{ marginTop: 12 }}>
          <div className="card-title">统计信息</div>
          <div className="grid cols-3">
            {/* 左列：上下两块统计 */}
            <div className="grid cols-1" style={{ gap: 8 }}>
              <StatCard title="当前合约总数" value={state.stats.totalContracts} />
              <StatCard title="当前NFT总数" value={state.stats.totalNFTs} />
            </div>
            {/* 中列：已上传合约及NFT数量 */}
            <div className="card">
              <div className="card-title">已上传合约及其所含NFT数量</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflow: 'auto' }}>
                {contractEntries.length === 0 && <span className="muted">暂无</span>}
                {contractEntries.map(([addr, cnt]) => (
                  <div
                    key={addr}
                    className="row space-between"
                    role="button"
                    tabIndex={0}
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/query?q=${encodeURIComponent(addr)}`)}
                    onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/query?q=${encodeURIComponent(addr)}`); }}
                  >
                    <span className="kbd" title={addr} style={{ maxWidth: '70%', overflow: 'hidden', textOverflow: 'ellipsis' }}>{addr}</span>
                    <span className="tag">{cnt}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* 右列：Top10 关键词 */}
            <div className="card">
              <div className="card-title">查询量前10关键词</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {topKeywords.length === 0 && <span className="muted">暂无</span>}
                {topKeywords.map(([k, c]) => (
                  <span className="tag" key={k} title={`搜索次数：${c}`} onClick={() => navigate(`/query?q=${encodeURIComponent(k)}`)}>
                    {k} <span className="kbd">{c}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
