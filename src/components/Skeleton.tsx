export function Skeleton({ height = 16, width = '100%', radius = 8 }: { height?: number; width?: number | string; radius?: number; }) {
  return <div className="skeleton" style={{ height, width, borderRadius: radius }} />;
}
