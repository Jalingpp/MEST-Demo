export const BACKEND_URL: string = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:8080';
// Toggle using random local images from project images/ dir for display
export const USE_LOCAL_RANDOM_IMAGES: boolean = (() => {
  const v = (import.meta as any).env?.VITE_LOCAL_RANDOM_IMAGES;
  if (v == null) return false;
  if (v === 1 || v === true) return true as any;
  const s = String(v).toLowerCase();
  return s === '1' || s === 'true' || s === 'yes' || s === 'on';
})();
