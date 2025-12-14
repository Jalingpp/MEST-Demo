// tiny 1x1 PNG blue-ish placeholder, upscaled by object-fit
export const PLACEHOLDER_IMG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGP4DwQACfsD/ciwJmQAAAAASUVORK5CYII=';

// Create a deterministic color hash for given id to tint placeholder via CSS filter overlay (simple, optional)
export function colorFromId(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return `hsl(${hue} 60% 50%)`;
}
