// Smooth the original calligraphy at its native resolution, then sample
// the resulting coverage at HD pixel centers.
export function lettering(coverage: (i: number) => number) {
  const mask = new Float32Array(640 * 480);
  for (let i = 641; i < mask.length - 641; i++) {
    const center = coverage(i) * 4;
    const sides = coverage(i - 1) + coverage(i + 1) + coverage(i - 640) + coverage(i + 640);
    const corners = coverage(i - 641) + coverage(i - 639) + coverage(i + 639) + coverage(i + 641);
    mask[i] = (center * 3 + sides * 2 + corners) / 24;
  }
  return (u: number, v: number) => {
    const i = Math.floor(v) * 640 + Math.floor(u);
    const x = u % 1,
      y = v % 1;
    const value =
      (mask[i] * (1 - x) + mask[i + 1] * x) * (1 - y) +
      (mask[i + 640] * (1 - x) + mask[i + 641] * x) * y;
    return Math.min(1, Math.max(0, (value - 0.17) * 4.5));
  };
}
