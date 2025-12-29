// Resolve a random image path from local images directory at dev time.
// This uses a deterministic pick by hashing the id so that the same id yields the same image across renders.
import { createHash } from 'crypto';

// At dev time with Vite, files under public/ are served at root.
// We'll expect users to put images under /images (project root public path).
// In our repo, images are at mest-demo/images; Vite does not auto-serve that.
// To keep it simple without moving files, we serve via relative path '/images/<file>'
// and require users to run a static server or proxy. For dev with Vite, we can use the /images path
// because the CLI runs from project root; otherwise, users can copy images to public/.

// List of candidate filenames (glob is avoided to keep bundle small). You can expand it as needed.
const CANDIDATES = [
  'image_01.png','image_02.png','image_03.png','image_04.png','image_05.png','image_06.png','image_07.png','image_08.png',
  'landscape_01.jpg','landscape_02.jpg','landscape_03.jpg','landscape_04.jpg','landscape_05.jpg',
  'landscape_06.jpg','landscape_07.jpg','landscape_08.jpg','landscape_09.jpg','landscape_10.jpg',
];

function hash32(s: string): number {
  const h = createHash('sha1').update(s).digest();
  // take first 4 bytes as uint32
  return (h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3];
}

export function pickRandomLocalImage(id: string): string {
  if (!CANDIDATES.length) return '';
  const idx = Math.abs(hash32(id)) % CANDIDATES.length;
  // Assume images are served under /images/<name>
  return `/images/${CANDIDATES[idx]}`;
}

