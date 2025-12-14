export type Trait = { key: string; value: string };
export type NFTItem = {
  id: string; // unique id
  image: string; // url or data uri
  contractAddress: string;
  tokenId: string;
  traits: Trait[];
  proof: string; // arbitrary string as proof
  // optional metadata for UI
  name?: string;
  owner?: string;
  price?: string;
};

export type UploadStats = {
  totalContracts: number;
  totalNFTs: number;
};

export type DataState = {
  items: NFTItem[];
  stats: UploadStats;
  // map of keyword -> count (accumulated by search)
  keywordCounts: Record<string, number>;
  // verification state persisted by item id
  verified: Record<string, boolean>;
  // loading flags
  loading: boolean;
};
