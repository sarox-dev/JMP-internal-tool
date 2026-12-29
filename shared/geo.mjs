import boundary from "./latvia.json" with { type: "json" };
function decode(s) {
  let i = 0,
    x = 0,
    y = 0,
    out = [];
  const read = () => {
    let n = 0,
      shift = 0,
      b;
    do {
      b = s.charCodeAt(i++) - 63;
      n |= (b & 31) << shift;
      shift += 5;
    } while (b >= 32);
    return n & 1 ? ~(n >> 1) : n >> 1;
  };
  while (i < s.length) {
    x += read();
    y += read();
    out.push([x / 1e6, y / 1e6]);
  }
  return out;
}
export const latvia = {
  type: "MultiPolygon",
  coordinates: boundary.rings.map((p) => p.map(decode)),
};
export const bounds = [
  [20.962119, 55.674681],
  [28.241494, 58.085569],
];
const rings = latvia.coordinates;
const cell = (lat) => Math.floor(lat * 100);
const indexed = rings.map((p) =>
  p.map((r) => {
    const buckets = new Map();
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1],
        b = r[i];
      const low = cell(Math.min(a[1], b[1])),
        high = cell(Math.max(a[1], b[1]));
      for (let k = low; k <= high; k++) {
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push([a, b]);
      }
    }
    return buckets;
  }),
);
function inRing(lon, lat, r) {
  let yes = false;
  for (const [[a, b], [x, y]] of r.get(cell(lat)) || []) {
    if (y > lat !== b > lat && lon < ((a - x) * (lat - y)) / (b - y) + x)
      yes = !yes;
  }
  return yes;
}
export function insideLatvia(lon, lat) {
  return (
    Number.isFinite(lon) &&
    Number.isFinite(lat) &&
    lon >= bounds[0][0] &&
    lon <= bounds[1][0] &&
    lat >= bounds[0][1] &&
    lat <= bounds[1][1] &&
    indexed.some(
      (p) =>
        inRing(lon, lat, p[0]) && !p.slice(1).some((r) => inRing(lon, lat, r)),
    )
  );
}
export function closestLatvia(lon, lat) {
  if (insideLatvia(lon, lat)) return [lon, lat];
  let best = [24.55, 56.9],
    distance = Infinity;
  const scale = Math.cos((lat * Math.PI) / 180);
  for (const p of rings)
    for (let i = 1; i < p[0].length; i++) {
      const [x, y] = p[0][i - 1],
        [a, b] = p[0][i],
        dx = (a - x) * scale,
        dy = b - y;
      const t = Math.max(
          0,
          Math.min(
            1,
            ((lon - x) * scale * dx + (lat - y) * dy) / (dx * dx + dy * dy) ||
              0,
          ),
        ),
        px = x + (a - x) * t,
        py = y + (b - y) * t,
        d = ((px - lon) * scale) ** 2 + (py - lat) ** 2;
      if (d < distance) {
        distance = d;
        best = [px, py];
      }
    }
  return best;
}
const orient = (r, positive) => {
  let a = 0;
  for (let i = 1; i < r.length; i++)
    a += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1];
  return a > 0 === positive ? r : [...r].reverse();
};
export const outside = {
  type: "MultiPolygon",
  coordinates: [
    [
      orient(
        [
          [-30, 35],
          [60, 35],
          [60, 75],
          [-30, 75],
          [-30, 35],
        ],
        true,
      ),
      ...rings.map((p) => orient(p[0], false)),
    ],
    ...rings.flatMap((p) => p.slice(1).map((r) => [orient(r, true)])),
  ],
};
