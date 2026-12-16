#!/usr/bin/env python3
"""
Cylindrical 3D-space Baroque Cumulus & French Academic Salon Sky Synthesizer
for birth-of-venus-gemini4carbon (2172x724, mathematically seamless 360 wrap).
"""
import os
import numpy as np
from PIL import Image, ImageFilter

W, H = 2172, 724


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def hash3_grid(nx, ny, nz, seed):
    return np.random.default_rng(seed).random((nz, ny, nx), dtype=np.float32)


def sample3(grid, x, y, z):
    nz, ny, nx = grid.shape
    x = np.clip(x, 0.0, nx - 1.0001)
    y = np.clip(y, 0.0, ny - 1.0001)
    z = np.clip(z, 0.0, nz - 1.0001)
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    z0 = np.floor(z).astype(np.int32)
    x1 = np.minimum(x0 + 1, nx - 1)
    y1 = np.minimum(y0 + 1, ny - 1)
    z1 = np.minimum(z0 + 1, nz - 1)
    fx, fy, fz = x - x0, y - y0, z - z0
    sx = fx * fx * (3.0 - 2.0 * fx)
    sy = fy * fy * (3.0 - 2.0 * fy)
    sz = fz * fz * (3.0 - 2.0 * fz)
    c00 = grid[z0, y0, x0] + sx * (grid[z0, y0, x1] - grid[z0, y0, x0])
    c10 = grid[z0, y1, x0] + sx * (grid[z0, y1, x1] - grid[z0, y1, x0])
    c01 = grid[z1, y0, x0] + sx * (grid[z1, y0, x1] - grid[z1, y0, x0])
    c11 = grid[z1, y1, x0] + sx * (grid[z1, y1, x1] - grid[z1, y1, x0])
    return (c00 + sy * (c10 - c00)) * (1.0 - sz) + (c01 + sy * (c11 - c01)) * sz


def cyl_fbm(cx, sz, v, freq_r, freq_v, octaves=5, seed=100, gain=0.53):
    val = np.zeros_like(v, dtype=np.float32)
    amp, norm = 1.0, 0.0
    fr, fv = float(freq_r), float(freq_v)
    for i in range(octaves):
        nr = max(6, int(round(fr * 2.2)) + 3)
        nv = max(6, int(round(fv)) + 3)
        g = hash3_grid(nr, nv, nr, seed + i * 257)
        val += sample3(g, (cx * 0.48 + 0.5) * (nr - 1.001), v * (nv - 1.001), (sz * 0.48 + 0.5) * (nr - 1.001)) * amp
        norm += amp
        fr *= 2.0
        fv *= 2.0
        amp *= gain
    return val / norm


def render_cumulus_pass(theta, V, hor_v, sun_theta, sun_v, is_dawn, seed, shelves):
    """Sculpts plush overlapping cumulus banks directly in cylindrical angle theta."""
    rng = np.random.default_rng(seed)
    CX, SZ = np.cos(theta), np.sin(theta)

    w_ang = (cyl_fbm(CX, SZ, V, 3.8, 5.0, octaves=4, seed=seed + 11) - 0.5) * 0.16
    w_v = (cyl_fbm(CX, SZ, V, 3.8, 5.0, octaves=4, seed=seed + 29) - 0.5) * 0.075
    th_w = theta + w_ang
    Vw = np.clip(V + w_v, 0.0, 1.0)
    CXw, SZw = np.cos(th_w), np.sin(th_w)

    cauli = cyl_fbm(CXw, SZw, Vw, 9.0, 12.0, octaves=5, seed=seed + 53, gain=0.55)
    fine = cyl_fbm(CXw, SZw, Vw, 24.0, 28.0, octaves=3, seed=seed + 89, gain=0.50)

    h_acc = np.zeros_like(V, dtype=np.float32)
    nx_acc = np.zeros_like(V, dtype=np.float32)
    ny_acc = np.zeros_like(V, dtype=np.float32)
    wt_acc = np.full_like(V, 1e-4, dtype=np.float32)

    for (c_u, c_v, r_ang, r_v, n_puffs, amp) in shelves:
        c_th = c_u * 2.0 * np.pi
        for p in range(n_puffs):
            t = (p / max(1, n_puffs - 1)) - 0.5
            pth = c_th + t * 1.9 * r_ang + rng.normal(0.0, r_ang * 0.30)
            crown = np.exp(-t * t * 4.2)
            pv = c_v - crown * r_v * rng.uniform(0.18, 0.82) + rng.normal(0.0, r_v * 0.20)
            ra = r_ang * rng.uniform(0.36, 0.66)
            rv = r_v * rng.uniform(0.38, 0.70)

            # Exact smooth cylindrical chord delta
            d_ang = np.sin(0.5 * (th_w - pth)) * 2.0
            dv = Vw - pv
            d2 = (d_ang / ra) ** 2 + (dv / rv) ** 2
            dome = np.maximum(0.0, 1.0 - d2)
            dh = np.sqrt(dome) * amp * (0.72 + 0.56 * cauli)

            m = dome > 0.0
            if np.any(m):
                w = dome * dome
                nx_acc += np.where(m, (d_ang / ra) * w, 0.0)
                ny_acc += np.where(m, (-dv / rv) * w, 0.0)
                wt_acc += np.where(m, w, 0.0)
                k = 0.25
                diff = np.maximum(0.0, k - np.abs(h_acc - dh))
                h_acc = np.maximum(h_acc, dh) + (diff * diff) / (4.0 * k)

    alt = np.clip((hor_v - V) / hor_v, 0.0, 1.0)
    env = smoothstep(0.0, 0.055, alt) * (1.0 - smoothstep(0.75, 0.95, alt))
    dens = (h_acc - 0.18 + (cauli - 0.5) * 0.34 + (fine - 0.5) * 0.13) * env
    alpha = smoothstep(0.02, 0.34, dens)

    gx = np.roll(dens, -5, axis=1) - np.roll(dens, 5, axis=1)
    gy = np.roll(dens, 4, axis=0) - np.roll(dens, -4, axis=0)
    nx = (nx_acc / wt_acc) * 0.65 - gx * 2.5
    ny = (ny_acc / wt_acc) * 0.65 + gy * 2.4
    nz = np.full_like(nx, 0.72)
    nl = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-6)
    nx *= nl; ny *= nl; nz *= nl

    phi = sun_theta - theta
    lx = np.sin(phi)
    ly = (V - sun_v) * 1.35 + 0.35
    lz = 0.55 + 0.45 * np.cos(phi)
    ll = 1.0 / np.sqrt(lx * lx + ly * ly + lz * lz + 1e-6)
    lx *= ll; ly *= ll; lz *= ll

    sun_chord = np.sqrt((2.0 * np.sin(0.5 * phi) / np.pi * 2.85) ** 2 + (V - sun_v) ** 2)
    wrap = np.clip((nx * lx + ny * ly + nz * lz) * 0.56 + 0.50, 0.0, 1.0)
    sh = smoothstep(0.18, 0.85, np.roll(np.roll(dens, -11, axis=0), -9 if is_dawn else 9, axis=1)) * 0.27
    lit = np.clip(
        wrap * 0.54 + smoothstep(-0.25, 0.85, ny) * 0.36
        - smoothstep(0.08, 0.90, dens) * 0.21 - sh
        + np.exp(-sun_chord * (1.75 if is_dawn else 1.15)) * (0.45 if is_dawn else 0.18),
        0.0, 1.0
    )
    rim = (1.0 - smoothstep(0.10, 0.55, dens)) * smoothstep(0.01, 0.22, dens) * np.exp(-sun_chord * 2.0)

    if is_dawn:
        c0 = np.array([0.50, 0.48, 0.65], dtype=np.float32)  # cool slate-lavender mist shadow
        c1 = np.array([0.85, 0.72, 0.76], dtype=np.float32)  # tender rose-lilac body
        c2 = np.array([0.99, 0.89, 0.79], dtype=np.float32)  # warm Naples-cream sunlit shelf
        c3 = np.array([1.00, 0.97, 0.91], dtype=np.float32)  # pearlescent opal highlight
    else:
        c0 = np.array([0.45, 0.49, 0.67], dtype=np.float32)
        c1 = np.array([0.77, 0.72, 0.81], dtype=np.float32)
        c2 = np.array([0.95, 0.85, 0.82], dtype=np.float32)
        c3 = np.array([0.99, 0.95, 0.90], dtype=np.float32)

    L = lit[..., None]
    col = np.where(
        L < 0.36, c0 + (c1 - c0) * (L / 0.36),
        np.where(L < 0.73, c1 + (c2 - c1) * ((L - 0.36) / 0.37), c2 + (c3 - c2) * ((L - 0.73) / 0.27))
    )
    col += rim[..., None] * (np.array([0.44, 0.32, 0.15], dtype=np.float32) if is_dawn else np.array([0.18, 0.14, 0.10], dtype=np.float32))
    return np.clip(alpha, 0.0, 1.0), np.clip(col, 0.0, 1.0)


def synthesize_panorama(out_path, is_dawn=True, seed=2879):
    u = np.linspace(0.0, 1.0, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    U = np.broadcast_to(u, (H, W))
    V = np.broadcast_to(v, (H, W))
    theta = 2.0 * np.pi * U
    CX, SZ = np.cos(theta), np.sin(theta)

    hor_v = 0.82 if is_dawn else 0.855
    alt = np.clip((hor_v - V) / hor_v, 0.0, 1.0)
    sun_u, sun_v = (0.40, 0.70) if is_dawn else (0.85, 0.73)
    sun_theta = sun_u * 2.0 * np.pi
    phi = sun_theta - theta
    du_smooth = 2.0 * np.sin(0.5 * phi) / np.pi
    sun_dist = np.sqrt((du_smooth * 2.85) ** 2 + (V - sun_v) ** 2)

    if is_dawn:
        c_zen = np.array([0.38, 0.52, 0.76], dtype=np.float32)
        c_up  = np.array([0.63, 0.72, 0.86], dtype=np.float32)
        c_mid = np.array([0.89, 0.81, 0.84], dtype=np.float32)
        c_hor = np.array([0.99, 0.90, 0.79], dtype=np.float32)
    else:
        c_zen = np.array([0.34, 0.49, 0.74], dtype=np.float32)
        c_up  = np.array([0.59, 0.69, 0.85], dtype=np.float32)
        c_mid = np.array([0.83, 0.78, 0.85], dtype=np.float32)
        c_hor = np.array([0.93, 0.85, 0.82], dtype=np.float32)

    s1, s2, s3 = smoothstep(0.0, 0.24, alt)[..., None], smoothstep(0.18, 0.56, alt)[..., None], smoothstep(0.50, 1.0, alt)[..., None]
    sky = ((c_hor * (1.0 - s1) + c_mid * s1) * (1.0 - s2) + c_up * s2) * (1.0 - s3) + c_zen * s3

    if is_dawn:
        sky += np.exp(-sun_dist * 1.65)[..., None] * np.array([0.22, 0.14, 0.05], dtype=np.float32)
        sky += np.exp(-sun_dist * 4.4)[..., None] * np.array([0.28, 0.20, 0.08], dtype=np.float32)

    # High feathery silver-rose cirrus
    w0 = (cyl_fbm(CX, SZ, V, 3.0, 4.0, octaves=3, seed=seed + 7) - 0.5) * 0.20
    cir = cyl_fbm(np.cos(theta + w0), np.sin(theta + w0), np.clip(V + w0 * 0.14, 0.0, 1.0), 6.5, 16.0, octaves=4, seed=seed + 19)
    cir_a = smoothstep(0.49, 0.78, cir) * smoothstep(0.28, 0.72, alt) * (1.0 - smoothstep(0.86, 1.0, alt)) * 0.48
    sky = sky * (1.0 - cir_a[..., None]) + np.array([0.98, 0.94, 0.93], dtype=np.float32) * cir_a[..., None]

    # Asymmetric Baroque diagonal cumulus shelves (left misty bank -> radiant right rising cumulus arch)
    if is_dawn:
        far_shelves = [
            (0.06, 0.74, 0.92, 0.26, 22, 0.95),
            (0.24, 0.75, 0.80, 0.21, 18, 0.86),
            (0.55, 0.73, 0.95, 0.28, 24, 0.96),
            (0.73, 0.69, 1.05, 0.35, 28, 1.04),
            (0.90, 0.73, 0.94, 0.26, 22, 0.93),
        ]
        near_shelves = [
            (0.14, 0.78, 0.74, 0.19, 16, 0.88),
            (0.51, 0.78, 0.76, 0.21, 16, 0.88),
            (0.68, 0.76, 0.88, 0.26, 20, 0.94),
            (0.85, 0.78, 0.80, 0.20, 16, 0.88),
        ]
    else:
        far_shelves = [
            (0.08, 0.77, 0.96, 0.26, 22, 0.92),
            (0.30, 0.79, 0.86, 0.21, 18, 0.85),
            (0.56, 0.77, 0.92, 0.24, 20, 0.88),
            (0.79, 0.75, 1.02, 0.29, 24, 0.96),
        ]
        near_shelves = [
            (0.18, 0.81, 0.76, 0.18, 16, 0.86),
            (0.46, 0.82, 0.70, 0.16, 14, 0.80),
            (0.74, 0.80, 0.82, 0.21, 18, 0.90),
        ]

    a1, c1 = render_cumulus_pass(theta, V, hor_v, sun_theta, sun_v, is_dawn, seed + 101, far_shelves)
    sky = sky * (1.0 - a1[..., None] * 0.86) + c1 * (a1[..., None] * 0.86)

    if is_dawn:
        beam = np.exp(-((V - sun_v - np.sin(phi) * 0.34) ** 2) * 15.0) * np.exp(-sun_dist * 2.0)
        sky += beam[..., None] * np.array([0.11, 0.08, 0.04], dtype=np.float32) * smoothstep(0.0, 0.12, alt)[..., None]
        halo = np.exp(-((sun_dist / 0.118) ** 2))
        disc = 1.0 - smoothstep(0.016, 0.031, sun_dist)
        sky = sky * (1.0 - halo[..., None] * 0.44) + np.array([1.0, 0.95, 0.84], dtype=np.float32) * (halo[..., None] * 0.44)
        sky = sky * (1.0 - disc[..., None] * 0.91) + np.array([1.0, 0.985, 0.93], dtype=np.float32) * (disc[..., None] * 0.91)

    a2, c2 = render_cumulus_pass(theta, V, hor_v, sun_theta, sun_v, is_dawn, seed + 309, near_shelves)
    if is_dawn:
        a2 *= (1.0 - 0.55 * np.exp(-((sun_dist / 0.13) ** 2)))
    sky = sky * (1.0 - a2[..., None] * 0.80) + c2 * (a2[..., None] * 0.80)

    mist = np.exp(-alt * 11.5) * smoothstep(-0.02, 0.04, alt)
    sky = sky * (1.0 - mist[..., None] * 0.45) + (np.array([0.99, 0.90, 0.81], dtype=np.float32) if is_dawn else np.array([0.90, 0.84, 0.84], dtype=np.float32)) * (mist[..., None] * 0.45)

    ridge_h = 0.018 * cyl_fbm(CX, SZ, np.zeros_like(V), 4.0, 2.0, octaves=3, seed=seed + 503) + 0.009 * (np.cos(theta * 3.0 - 0.7) ** 2)
    if is_dawn:
        ridge_h *= smoothstep(0.11, 0.32, np.abs(du_smooth))
    r_mask = smoothstep(hor_v - ridge_h - 0.004, hor_v - ridge_h + 0.004, V) * (1.0 - smoothstep(hor_v - 0.003, hor_v + 0.003, V))
    sky = sky * (1.0 - r_mask[..., None] * 0.58) + np.array([0.61, 0.61, 0.74], dtype=np.float32) * (r_mask[..., None] * 0.58)

    sea_t = smoothstep(hor_v - 0.003, hor_v + 0.006, V)
    sd = np.clip((V - hor_v) / (1.0 - hor_v), 0.0, 1.0)
    sea = np.array([0.76, 0.79, 0.82], dtype=np.float32) * (1.0 - sd[..., None] * 0.78) + np.array([0.34, 0.55, 0.61], dtype=np.float32) * (sd[..., None] * 0.78)
    if is_dawn:
        glint = np.exp(-((np.abs(du_smooth * 2.85) / (0.11 + 0.27 * sd)) ** 2))
        rip = 0.72 + 0.28 * np.sin(V * 265.0 + cyl_fbm(CX, SZ, V, 14.0, 28.0, octaves=2, seed=seed + 613) * 8.5)
        sea += (glint * rip)[..., None] * np.array([0.35, 0.27, 0.14], dtype=np.float32)
    sky = sky * (1.0 - sea_t[..., None]) + sea * sea_t[..., None]

    b1 = cyl_fbm(CX, SZ, V, 38.0, 74.0, octaves=2, seed=seed + 733) - 0.5
    b2 = cyl_fbm(CX, SZ, V, 78.0, 40.0, octaves=2, seed=seed + 757) - 0.5
    linen = (np.sin(U * W * 1.18) * np.sin(V * H * 1.18)) * 0.0038
    sky = np.clip(sky + (b1 * 0.023 + b2 * 0.018 + linen)[..., None], 0.0, 1.0)

    rgb = (np.clip(np.power(sky, 0.98), 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)
    img = Image.fromarray(rgb).filter(ImageFilter.GaussianBlur(radius=0.35))
    img.save(out_path, optimize=True)
    print(f"Saved {out_path} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    synthesize_panorama(os.path.join(here, "dawn.png"), is_dawn=True, seed=2879)
    synthesize_panorama(os.path.join(here, "west.png"), is_dawn=False, seed=2889)
