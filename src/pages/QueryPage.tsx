import React, { useEffect, useMemo, useState } from 'react';
import { useData } from '@/state/DataContext';
import type { NFTItem } from '@/state/types';
import { Modal } from '@/components/Modal';
import { Skeleton } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { useSearchParams } from 'react-router-dom';
import { BACKEND_URL } from '@/config';

function SearchBar({ onSearch, onVerifyAll, verifiedAll }: { onSearch: (q: string) => void; onVerifyAll: () => void; verifiedAll: boolean }) {
  const [value, setValue] = useState('');
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'nowrap' }}>
      <input
        className="input"
        style={{ flex: 1, width: 'auto' }}
        placeholder="输入关键词..."
        value={value}
        onChange={e => setValue(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') onSearch(value); }}
      />
      <div className="row" style={{ gap: 8, whiteSpace: 'nowrap' }}>
        <button className="btn primary" style={{ whiteSpace: 'nowrap' }} onClick={() => onSearch(value)}>查询</button>
        <button className="btn" style={{ whiteSpace: 'nowrap' }} onClick={() => onVerifyAll()}>
          验证 {verifiedAll && <span aria-hidden style={{ color: 'var(--ok)' }}>✅</span>}
        </button>
      </div>
    </div>
  );
}

function ResultCard({ item, onOpen }: { item: NFTItem; onOpen: () => void }) {
  const priceText = item.price ? `${formatETH(item.price)} ETH` : '-';
  return (
    <div className="card">
      <img className="thumb" src={item.image} alt={`NFT ${item.id}`} onClick={onOpen} />
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 6, alignItems: 'baseline' }}>
        <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 8 }}>
          {item.name || item.tokenId}
        </div>
        <div className="muted" style={{ marginLeft: 'auto' }}>{priceText}</div>
      </div>
    </div>
  );
}

export default function QueryPage() {
  const { state, actions } = useData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<NFTItem | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [results, setResults] = useState<NFTItem[]>([]);
  const toast = useToast();

  // hydrate from URL on mount
  useEffect(() => {
    const q = searchParams.get('q') || '';
    if (q) {
      setQuery(q);
      actions.trackQuery(q);
      runRemoteSearch(q);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback local filter (used when backend unavailable)
  const localFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.items;
    const match = (s: string) => s.toLowerCase().includes(q);
    return state.items.filter(i =>
      match(i.id) || match(i.contractAddress) || match(i.tokenId) || match(i.proof) || i.traits.some(t => match(t.key) || match(t.value))
    );
  }, [state.items, query]);

  const onSearch = async (q: string) => {
    setQuery(q);
    setSearchParams(q ? { q } : {});
    actions.trackQuery(q);
    await runRemoteSearch(q);
  };

  const openDetail = (item: NFTItem) => { setSelected(item); setModalOpen(true); };

  async function runRemoteSearch(q: string) {
    const keyword = q.trim();
    if (!keyword) { setResults([]); return; }
    try {
      setRemoteLoading(true);
      const items = await searchRemoteImpl(keyword);
      setResults(items);
    } catch (e: any) {
      toast(`后端查询失败，已使用本地数据：${e?.message || e}`);
      setResults([]);
    } finally {
      setRemoteLoading(false);
    }
  }

  const displayed = results.length > 0 ? results : localFiltered;
  const verifiedAll = displayed.length > 0 && displayed.every(it => !!state.verified[it.id]);
  const onVerifyAll = async () => {
    if (displayed.length === 0) return;
    displayed.forEach(it => actions.verify(it.id));
    try {
      const res = await fetch(`${BACKEND_URL}/api/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keys: displayed.map(i => i.id) }),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      toast('已验证');
    } catch (e: any) {
      toast(`后端同步验证失败：${e?.message || e}`);
    }
  };

  return (
    <div className="grid cols-1" style={{ gap: 12 }}>
      <SearchBar onSearch={onSearch} onVerifyAll={onVerifyAll} verifiedAll={verifiedAll} />

      {(remoteLoading || state.loading) ? (
        <div className="grid cols-3">
          {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} height={180} />)}
        </div>
      ) : results.length === 0 && localFiltered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center' }}>未找到结果</div>
      ) : results.length > 0 ? (
        <div className="grid cols-3">
          {results.map(item => (
            <ResultCard key={item.id} item={item} onOpen={() => openDetail(item)} />
          ))}
        </div>
      ) : (
        <div className="grid cols-3">
          {localFiltered.map(item => (
            <ResultCard key={item.id} item={item} onOpen={() => openDetail(item)} />
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}>
        {selected && (
          <div className="grid cols-2">
            <img
              className="thumb"
              style={{ aspectRatio: '1/1', width: '100%' }}
              src={selected.image}
              alt={selected.id}
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = PLACEHOLDER_IMG; }}
            />
            <div className="card" style={{ background: 'transparent' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="card-title">详细信息</div>
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>
                <div><span className="muted">Contract</span> <span className="kbd">{selected.contractAddress}</span></div>
                <div><span className="muted">Token ID</span> <span className="kbd">{selected.tokenId}</span></div>
              </div>
              <div style={{ marginTop: 8 }}>
                {selected.owner && (
                  <div style={{ marginBottom: 6 }}><span className="muted">Owner</span> <span className="kbd">{selected.owner}</span></div>
                )}
                {selected.price && (
                  <div style={{ marginBottom: 6 }}><span className="muted">Price</span> <span className="kbd">{formatETH(selected.price)} ETH</span></div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 8, alignItems: 'start' }}>
                  <div className="muted">Traits</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {selected.traits.map((t, i) => <span key={i} className="tag"><b>{t.key}</b>: {t.value}</span>)}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 8 }}>
                <div><span className="muted">Proof</span> <span className="kbd">{selected.proof}</span></div>
              </div>
              <div className="row" style={{ marginTop: 8, justifyContent: 'flex-start' }}>
                <button
                  className="btn"
                  onClick={async () => {
                    if (!selected) return;
                    actions.verify(selected.id);
                    try {
                      const res = await fetch(`${BACKEND_URL}/api/verify`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ keys: [selected.id] }),
                      });
                      if (!res.ok) throw new Error(`${res.status}`);
                      toast('已验证');
                    } catch (e: any) {
                      toast(`后端同步验证失败：${e?.message || e}`);
                    }
                  }}
                  disabled={!!state.verified[selected.id]}
                  title={state.verified[selected.id] ? '已验证' : '验证'}
                >
                  验证 {state.verified[selected.id] && <span aria-hidden style={{ color: 'var(--ok)' }}>✅</span>}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// Remote search via backend /api/search and /api/get
async function fetchKeys(keyword: string): Promise<string[]> {
  const url = `${BACKEND_URL}/api/search?key=${encodeURIComponent(keyword)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`search failed: ${res.status}`);
  const data = await res.json();
  return Array.isArray(data.keys) ? data.keys as string[] : [];
}

async function fetchObject(pk: string): Promise<any | null> {
  const url = `${BACKEND_URL}/api/get?pk=${encodeURIComponent(pk)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  try { return await res.json(); } catch { return null; }
}

function toItemFromBackend(pk: string, obj: any): NFTItem {
  const [contractAddress, tokenId] = splitPk(pk);
  const traitsObj = (obj && typeof obj === 'object' && obj.traits && typeof obj.traits === 'object') ? obj.traits as Record<string, any> : {};
  const traits: { key: string; value: string }[] = [];
  for (const [k, v] of Object.entries(traitsObj)) {
    const kl = String(k).toLowerCase();
    if (kl === 'image' || kl === 'image_url' || kl === 'imageurl' || kl === 'owner' || kl === 'price') continue; // hide image/owner/price in traits
    traits.push({ key: String(k), value: String(v) });
  }
  const owner = obj && obj.owner != null ? String(obj.owner) : undefined;
  const price = obj && obj.price != null ? String(obj.price) : undefined;
  const name = (traitsObj as any).name ? String((traitsObj as any).name) : (obj && obj.name ? String(obj.name) : undefined);
  // Display image: if local-random enabled, pick from /images; otherwise use traits.image
  const image = String((traitsObj as any).image ?? '');
  return {
    id: pk,
    image: image || 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGP4DwQACfsD/ciwJmQAAAAASUVORK5CYII=',
    contractAddress: contractAddress,
    tokenId: tokenId,
    proof: proofFromString(JSON.stringify(obj ?? {})),
    traits,
    owner,
    price,
    name,
  };
}

function splitPk(pk: string): [string, string] {
  const i = pk.indexOf('/');
  if (i < 0) return [pk, pk];
  return [pk.slice(0, i), pk.slice(i + 1)];
}

function proofFromString(s: string): string {
  // Quick non-crypto hash to create a short hex-like proof string for UI
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = (h1 ^ c) * 0x01000193 >>> 0;
    h2 = (h2 ^ (c + i)) * 0x811c9dc5 >>> 0;
  }
  const hex = (n: number) => n.toString(16).padStart(8, '0');
  return '0x' + hex(h1) + hex(h2);
}

async function searchRemoteImpl(q: string): Promise<NFTItem[]> {
  const keys = await fetchKeys(q);
  if (!keys || keys.length === 0) return [];
  // concurrency limit
  const limit = 6;
  const out: NFTItem[] = [];
  let idx = 0;
  await Promise.all(new Array(Math.min(limit, keys.length)).fill(0).map(async () => {
    while (idx < keys.length) {
      const my = idx++;
      const pk = keys[my];
      const obj = await fetchObject(pk);
      if (obj) out.push(toItemFromBackend(pk, obj));
    }
  }));
  return out;
}

// (dead code removed) runRemoteSearch is defined inside the component scope above.

// Format wei string to ETH with up to 6 decimals
function formatETH(wei: string): string {
  try {
    const n = BigInt(wei);
    const base = 10n ** 18n;
    const i = n / base;
    const r = n % base;
    if (r === 0n) return i.toString();
    let frac = r.toString().padStart(18, '0');
    // keep up to 6 decimals for readability
    frac = frac.slice(0, 6).replace(/0+$/g, '');
    return frac ? `${i.toString()}.${frac}` : i.toString();
  } catch {
    return wei; // fallback raw
  }
}

// Normalize image URL for browser rendering, and route certain hosts via backend proxy
// (normalizeImageUrl removed)
