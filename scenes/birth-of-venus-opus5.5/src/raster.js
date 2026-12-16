// Small raster helpers shared by the relief (browser) and the sculpture build (Node).

// Parse the even-odd paths written by trace.py: "Mx y x y ...Z" repeated.
export function polygons(path) {
  return path.split('Z').filter(Boolean).map(part => {
    const v = part.replace('M', '').trim().split(/\s+/).map(Number), out = [];
    for (let i = 0; i + 1 < v.length; i += 2) out.push([v[i], v[i + 1]]);
    return out;
  });
}

// Even-odd scanline fill. Cell (i, j) samples the point (x0 + i*step, y0 + j*step).
export function fill(polys, nx, ny, x0, y0, step) {
  const mask = new Uint8Array(nx * ny), hits = [];
  for (let j = 0; j < ny; j++) {
    const y = y0 + j * step;
    hits.length = 0;
    for (const p of polys) for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
      const [xa, ya] = p[a], [xb, yb] = p[b];
      if ((ya > y) !== (yb > y)) hits.push(xa + (y - ya) / (yb - ya) * (xb - xa));
    }
    hits.sort((m, n) => m - n);
    for (let h = 0; h + 1 < hits.length; h += 2) {
      const i0 = Math.max(0, Math.ceil((hits[h] - x0) / step)), i1 = Math.min(nx - 1, Math.floor((hits[h + 1] - x0) / step));
      for (let i = i0; i <= i1; i++) mask[j * nx + i] ^= 1;
    }
  }
  return mask;
}

// Exact Euclidean distance to the nearest seed cell (Felzenszwalb and Huttenlocher), in world units.
export function edt(seed, nx, ny, dx, dy = dx) {
  const N = nx * ny, n = Math.max(nx, ny), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const out = new Float64Array(N);
  for (let k = 0; k < N; k++) out[k] = seed(k) ? 0 : 1e12;
  const pass = (count, offset, stride, s) => {
    for (let q = 0; q < count; q++) f[q] = out[offset + q * stride];
    const cut = (q, p) => (f[q] + s * q * q - f[p] - s * p * p) / (2 * s * (q - p));
    let k = 0;
    v[0] = 0; z[0] = -1e30; z[1] = 1e30;
    for (let q = 1; q < count; q++) {
      let x = cut(q, v[k]);
      while (x <= z[k]) x = cut(q, v[--k]);
      v[++k] = q; z[k] = x; z[k + 1] = 1e30;
    }
    for (let q = 0, j = 0; q < count; q++) {
      while (z[j + 1] < q) j++;
      out[offset + q * stride] = s * (q - v[j]) ** 2 + f[v[j]];
    }
  };
  for (let i = 0; i < nx; i++) pass(ny, i, nx, dy * dy);
  for (let j = 0; j < ny; j++) pass(nx, j * nx, 1, dx * dx);
  const d = new Float32Array(N);
  for (let k = 0; k < N; k++) d[k] = Math.sqrt(out[k]);
  return d;
}
