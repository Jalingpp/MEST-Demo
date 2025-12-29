import type { NFTItem } from '@/state/types';
import { PLACEHOLDER_IMG } from './placeholder';

// (image normalization removed to strictly rely on traits.image later)

export function parseCSV(text: string): NFTItem[] {
  // naive CSV parser (comma separated, double quotes supported for fields containing commas)
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = splitCSVLine(lines[0]);
  const idx = (h: string) => headers.findIndex(x => x.trim().toLowerCase() === h);
  const idxAliases = (aliases: string[]) => headers.findIndex(x => aliases.includes(x.trim().toLowerCase()));
  const idI = idx('id');
  const imageI = idxAliases(['image']);
  const contractI = headers.findIndex(h => h.toLowerCase().includes('contract'));
  const tokenI = headers.findIndex(h => h.toLowerCase().includes('token'));
  const proofI = idx('proof');
  const traitsI = idx('traits');

  return lines.slice(1).map((line, n) => {
    const cols = splitCSVLine(line);
    const id = cols[idI] || String(n + 1);
    const image = cols[imageI] || PLACEHOLDER_IMG;
    const contractAddress = cols[contractI] || '0x'.padEnd(42, '0');
    const tokenId = cols[tokenI] || String(n + 1);
    const proof = cols[proofI] || randomProof();
    const traits: NFTItem['traits'] = parseTraits(cols[traitsI]);
    return { id, image, contractAddress, tokenId, proof, traits };
  });
}

function splitCSVLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i++; }
      else { quoted = !quoted; }
    } else if (ch === ',' && !quoted) { out.push(cur); cur = ''; }
    else { cur += ch; }
  }
  out.push(cur);
  return out.map(s => s.trim());
}

export function parseTXT(text: string): NFTItem[] {
  // One item per line: id|contract|token|proof|traitKey1:traitVal1;traitKey2:traitVal2|image
  return text.split(/\r?\n/).filter(Boolean).map((line, i) => {
    const [id, contract, token, proof, traitsStr, image] = line.split('|');
    return {
      id: id || String(i + 1),
      contractAddress: contract || '0x'.padEnd(42, '0'),
      tokenId: token || String(i + 1),
      proof: proof || randomProof(),
      traits: parseTraits(traitsStr),
      image: image || PLACEHOLDER_IMG,
    };
  });
}

export function parseJSON(text: string): NFTItem[] {
  const data = JSON.parse(text);
  // Accept 3 forms:
  // 1) Array of objects
  // 2) { items: [...] }
  // 3) Mapping object: { "<contract>/<id>": { owner, price, traits: {...} }, ... }
  if (Array.isArray(data)) {
    return data.map((raw: any, i: number) => normalizeItem(raw, i));
  }
  if (data && typeof data === 'object' && Array.isArray((data as any).items)) {
    return (data as any).items.map((raw: any, i: number) => normalizeItem(raw, i));
  }
  if (data && typeof data === 'object') {
    const out: NFTItem[] = [];
    for (const [pk, val] of Object.entries<any>(data)) {
      if (!val || typeof val !== 'object') continue;
      const [contractAddress, tokenId] = splitPk(pk);
      const traitsObj = val.traits && typeof val.traits === 'object' ? val.traits as Record<string, any> : {};
      const traits: { key: string, value: string }[] = [];
      // include traits object entries
      for (const [k, v] of Object.entries(traitsObj)) {
        const kl = String(k).toLowerCase();
        if (kl === 'image' || kl === 'image_url' || kl === 'imageurl') continue; // remove image link from trait list
        traits.push({ key: String(k), value: String(v) });
      }
      // do NOT include owner/price in traits; they are surfaced separately in UI
      const rawImg = (traitsObj as any).image ?? PLACEHOLDER_IMG;
      out.push({
        id: pk, // keep full pk unique
        image: String(rawImg),
        contractAddress: contractAddress || '0x'.padEnd(42, '0'),
        tokenId: tokenId || pk,
        proof: randomProof(),
        traits,
        name: String(traitsObj.name ?? val.name ?? '' ) || undefined,
        owner: val.owner != null ? String(val.owner) : undefined,
        price: val.price != null ? String(val.price) : undefined,
      });
    }
    return out;
  }
  return [];
}

function splitPk(pk: string): [string, string] {
  // Expect "<addr>/<id>"; fallback gracefully
  const idx = pk.indexOf('/');
  if (idx === -1) return [pk, pk];
  const addr = pk.slice(0, idx);
  const id = pk.slice(idx + 1);
  return [addr, id];
}

function normalizeItem(raw: any, i: number): NFTItem {
  const id = String(raw.id ?? i + 1);
  const traitsObj = raw && typeof raw === 'object' && raw.traits && typeof raw.traits === 'object' ? (raw.traits as Record<string, any>) : {};
  const image = String((traitsObj as any).image ?? PLACEHOLDER_IMG);
  const contractAddress = String(raw.contractAddress ?? raw.contract ?? '0x'.padEnd(42, '0'));
  const tokenId = String(raw.tokenId ?? raw.token ?? i + 1);
  const proof = String(raw.proof ?? randomProof());
  const traits = Array.isArray(raw.traits)
    ? raw.traits.map((t: any) => ({ key: String(t.key ?? t.trait_type ?? 'key'), value: String(t.value ?? 'value') }))
    : Object.entries(raw.traits || {}).map(([k, v]) => ({ key: String(k), value: String(v) }));
  const name = raw.name ?? (raw.traits && (raw.traits.name || raw.traits['Name']));
  const owner = raw.owner;
  const price = raw.price;
  return { id, image, contractAddress, tokenId, proof, traits, name, owner, price } as NFTItem;
}

export function randomProof() {
  const hex = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
  return '0x' + hex;
}

export function parseTraits(traitsStr?: string): { key: string, value: string }[] {
  if (!traitsStr) return [];
  return traitsStr.split(';').map(kv => {
    const [k, v] = kv.split(':');
    return { key: (k || 'key').trim(), value: (v || 'value').trim() };
  });
}

export function mockItems(count = 18): NFTItem[] {
  const arr: NFTItem[] = [];
  for (let i = 1; i <= count; i++) {
    arr.push({
      id: String(i),
      image: PLACEHOLDER_IMG,
      contractAddress: '0x' + String(i).padStart(40, 'a'),
      tokenId: String(i),
      proof: randomProof(),
      traits: [
        { key: 'Background', value: ['Blue', 'Green', 'Red'][i % 3] },
        { key: 'Eyes', value: ['Happy', 'Sad', 'Cool'][i % 3] },
      ],
    });
  }
  return arr;
}
