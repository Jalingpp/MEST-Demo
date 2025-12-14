import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import type { DataState, NFTItem } from './types';
import { mockItems } from '@/utils/data';

const LS_KEY = 'nft-demo-state-v1';
const LS_QUERIES = 'nft-demo-queries-v1';
const LS_BACKEND_START = 'nft-demo-backend-start';
const RESET_ON_RELOAD = false; // preserve local state across refresh

const initialState: DataState = {
  items: [],
  stats: { totalContracts: 0, totalNFTs: 0 },
  keywordCounts: {},
  verified: {},
  loading: false,
};

type Action =
  | { type: 'load:start' }
  | { type: 'load:done', items: NFTItem[] }
  | { type: 'verify', id: string }
  | { type: 'hydrate', state: Partial<DataState> }
  | { type: 'track:query', keyword: string }
  | { type: 'loading:set', value: boolean };

function reducer(state: DataState, action: Action): DataState {
  switch (action.type) {
    case 'hydrate':
      return { ...state, ...action.state };
    case 'load:start':
      return { ...state, loading: true };
    case 'loading:set':
      return { ...state, loading: action.value };
    case 'load:done': {
      const items = action.items;
      const contracts = new Set(items.map(i => i.contractAddress));
      const next = { ...state, items, loading: false, stats: { totalContracts: contracts.size, totalNFTs: items.length } };
      persist(next);
      return next;
    }
    case 'verify': {
      const verified = { ...state.verified, [action.id]: true };
      const next = { ...state, verified };
      persist(next);
      return next;
    }
    case 'track:query': {
      const key = action.keyword.trim();
      if (!key) return state;
      const cnt = { ...state.keywordCounts, [key]: (state.keywordCounts[key] || 0) + 1 };
      const next = { ...state, keywordCounts: cnt };
      localStorage.setItem(LS_QUERIES, JSON.stringify(cnt));
      return next;
    }
    default:
      return state;
  }
}

function persist(state: DataState) {
  const toSave = { items: state.items, stats: state.stats, verified: state.verified };
  localStorage.setItem(LS_KEY, JSON.stringify(toSave));
}

const Ctx = createContext<ReturnType<typeof useDataValue> | null>(null);

function useDataValue() {
  const [state, dispatch] = useReducer(reducer, initialState);

  // hydrate once
  useEffect(() => {
    try {
      if (RESET_ON_RELOAD) {
        localStorage.removeItem(LS_KEY);
        localStorage.removeItem(LS_QUERIES);
        localStorage.removeItem(LS_BACKEND_START);
      }
      // detect backend restart; if changed, clear local cache
      fetchBackendStart().then(startAt => {
        const last = localStorage.getItem(LS_BACKEND_START);
        if (!last || last !== String(startAt)) {
          // backend restarted or first connect, clear local cached items/verified/queries
          localStorage.removeItem(LS_KEY);
          localStorage.removeItem(LS_QUERIES);
          localStorage.setItem(LS_BACKEND_START, String(startAt));
        }
        // then hydrate from possibly-cleared storage
        const raw = localStorage.getItem(LS_KEY);
        const saved = raw ? JSON.parse(raw) : null;
        const qraw = localStorage.getItem(LS_QUERIES);
        const q = qraw ? JSON.parse(qraw) : {};
        if (saved) dispatch({ type: 'hydrate', state: { ...saved, keywordCounts: q } });
      }).catch(() => {
        // if backend unreachable, fallback to local-only hydrate
        const raw = localStorage.getItem(LS_KEY);
        const saved = raw ? JSON.parse(raw) : null;
        const qraw = localStorage.getItem(LS_QUERIES);
        const q = qraw ? JSON.parse(qraw) : {};
        if (saved) dispatch({ type: 'hydrate', state: { ...saved, keywordCounts: q } });
      });
      // when not resetting, keep persisted data; do not seed mock data
    } catch (e) {
      console.warn('Failed to hydrate state', e);
    }
  }, []);

  const actions = useMemo(() => ({
    loadItems: (items: NFTItem[]) => dispatch({ type: 'load:done', items }),
    setLoading: (v: boolean) => dispatch(v ? { type: 'load:start' } : { type: 'loading:set', value: false }),
    verify: (id: string) => dispatch({ type: 'verify', id }),
    trackQuery: (keyword: string) => dispatch({ type: 'track:query', keyword }),
  }), []);

  return { state, actions };
}

async function fetchBackendStart(): Promise<number> {
  try {
    const res = await fetch((import.meta as any).env?.VITE_BACKEND_URL ? `${(import.meta as any).env.VITE_BACKEND_URL}/health` : 'http://localhost:8080/health');
    if (!res.ok) return 0;
    const data = await res.json();
    return Number(data.startAt || 0);
  } catch {
    return 0;
  }
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const value = useDataValue();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
