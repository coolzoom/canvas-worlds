#!/usr/bin/env python3
"""
Synthesizes seamless 3:1 (2172x724) 19th-century French Academic oil-painting
sky dome panoramas (dawn.png and west.png) with sweeping Baroque cumulus
decks, pearlescent ivory / champagne-rose highlights, lavender cloud shadows,
smooth periodic lighting (zero seam), and painterly brushwork.
"""
import numpy as np
from PIL import Image, ImageFilter

W, H = 2172, 724


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_grid(gx, gy, seed):
    return np.random.default_rng(seed).random((gy, gx), dtype=np.float32)


def sample_periodic(grid, x, y):
    gy, gx = grid.shape
    x = np.mod(x, gx)
    y = np.clip(y, 0.0, gy - 1.0001)
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    x1 = (x0 + 1) % gx
    y1 = np.minimum(y0 + 1, gy - 1)
    fx = x - x0
    fy = y - y0
    sx = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0)
    sy = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0)
    n00 = grid[y0, x0]
    n10 = grid[y0, x1]
    n01 = grid[y1, x0]
    n11 = grid[y1, x1]
    return (n00 + sx * (n10 - n00)) * (1.0 - sy) + (n01 + sx * (n11 - n01)) * sy


def fbm(U, V, bx, by, octaves=5, seed=1, gain=0.53):
    out = np.zeros_like(U, dtype=np.float32)
    amp = 1.0
    tot = 0.0
    fx, fy = float(bx), float(by)
    for i in range(octaves):
        gx = max(4, int(round(fx)))
        gy = max(4, int(round(fy)) + 2)
        g = make_grid(gx, gy, seed + i * 197)
        out += sample_periodic(g, U * gx, V * (gy - 1.001)) * amp
        tot += amp
        fx *= 2.0
        fy *= 2.0
        amp *= gain
    return out / tot


def paint_cumulus_deck(U, V, horizon_v, sun_u, sun_v, has_sun, seed, banks, warp_scale=1.0):
    """
    Renders wide, sweeping Baroque cumulus cloud banks with smooth periodic
    lighting (using sin/cos azimuth so zero seam exists anywhere around 360 deg).
    """
    rng = np.random.default_rng(seed)

    # Multi-scale domain warp for flowing painted cloud contours
    wx = (fbm(U, V, 8, 5, octaves=4, seed=seed + 13) - 0.5) * 0.048 * warp_scale
    wy = (fbm(U, V, 8, 5, octaves=4, seed=seed + 31) - 0.5) * 0.085 * warp_scale
    Uw = np.mod(U + wx, 1.0)
    Vw = np.clip(V + wy, 0.0, 1.0)

    # Rich painterly billowing detail
    billow = fbm(Uw, Vw, 16, 12, octaves=5, seed=seed + 53, gain=0.56)
    ruffle = fbm(Uw, Vw, 42, 28, octaves=4, seed=seed + 79, gain=0.52)

    height = np.zeros_like(U, dtype=np.float32)
    nx_acc = np.zeros_like(U, dtype=np.float32)
    ny_acc = np.zeros_like(U, dtype=np.float32)
    w_acc = np.full_like(U, 1e-4, dtype=np.float32)

    for (cu, cv, ru, rv, count, strength) in banks:
        for p in range(count):
            # Spread horizontally across wide undulating classical cloud banks
            t = p / max(1, count - 1)
            ang = (t - 0.5) * 2.2
            pu = (cu + ang * ru * 0.85 + rng.normal(0.0, ru * 0.34)) % 1.0
            # Arch higher in the middle of each bank, sloping gently at flanks
            arch = np.exp(-ang * ang * 1.4)
            pv = cv - arch * rv * rng.uniform(0.15, 0.78) + rng.normal(0.0, rv * 0.22)
            # Wide horizontal puff proportions (painterly cumulus shelves, not vertical chimneys)
            r_u = ru * rng.uniform(0.36, 0.68)
            r_v = rv * rng.uniform(0.38, 0.72)

            du = Uw - pu
            du = np.where(du > 0.5, du - 1.0, np.where(du < -0.5, du + 1.0, du))
            dv = Vw - pv
            d2 = (du / r_u) ** 2 + (dv / r_v) ** 2
            dome = np.maximum(0.0, 1.0 - d2)
            dome_h = np.sqrt(dome) * strength * (0.70 + 0.58 * billow)

            mask = dome > 0.0
            if np.any(mask):
                w = dome * dome
                nx_acc += np.where(mask, (du / r_u) * w, 0.0)
                ny_acc += np.where(mask, (-dv / r_v) * w, 0.0)
                w_acc += np.where(mask, w, 0.0)
                k = 0.26
                hd = np.maximum(0.0, k - np.abs(height - dome_h))
                height = np.maximum(height, dome_h) + (hd * hd) / (4.0 * k)

    alt = np.clip((horizon_v - V) / horizon_v, 0.0, 1.0)
    # Keep top ~14% open celestial blue so zenith stays clear & airy
    vert_clip = smoothstep(0.0, 0.06, alt) * (1.0 - smoothstep(0.76, 0.96, alt))
    density = (height - 0.19 + (billow - 0.5) * 0.36 + (ruffle - 0.5) * 0.14) * vert_clip
    alpha = smoothstep(0.02, 0.34, density)

    # Combine puff normals with multi-scale cloud relief gradients
    gx = np.roll(density, -5, axis=1) - np.roll(density, 5, axis=1)
    gy = np.roll(density, 4, axis=0) - np.roll(density, -4, axis=0)
    nx = (nx_acc / w_acc) * 0.65 - gx * 2.6
    ny = (ny_acc / w_acc) * 0.65 + gy * 2.4
    nz = np.full_like(nx, 0.72)
    inv_l = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-6)
    nx *= inv_l
    ny *= inv_l
    nz *= inv_l

    # Smooth C-infinity periodic sun vector (ZERO seam at antipode!)
    phi = 2.0 * np.pi * (sun_u - U)
    lx_raw = np.sin(phi)
    lz_raw = 0.55 + 0.45 * np.cos(phi)
    ly_raw = (V - sun_v) * 1.4 + 0.35
    l_len = np.sqrt(lx_raw * lx_raw + ly_raw * ly_raw + lz_raw * lz_raw + 1e-5)
    lx = lx_raw / l_len
    ly = ly_raw / l_len
    lz = lz_raw / l_len

    # Smooth periodic angular distance to sun
    sun_chord = np.sqrt((2.0 * np.sin(0.5 * phi) / np.pi * 3.0) ** 2 + (V - sun_v) ** 2)

    ndotl = nx * lx + ny * ly + nz * lz
    wrap = np.clip(ndotl * 0.56 + 0.50, 0.0, 1.0)
    top_lit = smoothstep(-0.25, 0.85, ny)
    thick = smoothstep(0.08, 0.90, density)

    # Soft upward-offset self-occlusion (periodic roll, no discontinuity)
    sh_up = np.roll(density, -12, axis=0)
    sh_side = np.roll(sh_up, -10 if has_sun else 10, axis=1)
    self_occ = smoothstep(0.18, 0.85, sh_side) * 0.28

    sun_glow = np.exp(-sun_chord * (1.75 if has_sun else 1.15))
    lit = np.clip(
        wrap * 0.54 + top_lit * 0.36 - thick * 0.22 - self_occ + sun_glow * (0.44 if has_sun else 0.18),
        0.0, 1.0
    )

    # Golden-pearlescent silver lining along sunlit cloud fringes
    rim = (1.0 - smoothstep(0.10, 0.56, density)) * smoothstep(0.01, 0.22, density) * np.exp(-sun_chord * 2.0)

    if has_sun:
        c_deep = np.array([0.52, 0.48, 0.65], dtype=np.float32)    # luminous Bouguereau mauve-lavender
        c_mid = np.array([0.87, 0.72, 0.74], dtype=np.float32)     # blush-rose academic midtone
        c_warm = np.array([0.99, 0.87, 0.77], dtype=np.float32)    # peach-champagne sunlit bank
        c_peak = np.array([1.00, 0.96, 0.89], dtype=np.float32)    # creamy opal ivory crown
    else:
        c_deep = np.array([0.46, 0.49, 0.67], dtype=np.float32)    # soft violet-periwinkle shadow
        c_mid = np.array([0.78, 0.72, 0.80], dtype=np.float32)     # pearlescent lilac body
        c_warm = np.array([0.96, 0.84, 0.81], dtype=np.float32)    # warm apricot-rose rim
        c_peak = np.array([1.00, 0.94, 0.89], dtype=np.float32)    # ivory-pearl top

    L = lit[..., None]
    col = np.where(
        L < 0.36,
        c_deep + (c_mid - c_deep) * (L / 0.36),
        np.where(
            L < 0.72,
            c_mid + (c_warm - c_mid) * ((L - 0.36) / 0.36),
            c_warm + (c_peak - c_warm) * ((L - 0.72) / 0.28)
        )
    )
    if has_sun:
        col += rim[..., None] * np.array([0.46, 0.33, 0.16], dtype=np.float32)
    else:
        col += rim[..., None] * np.array([0.20, 0.14, 0.10], dtype=np.float32)

    return np.clip(alpha, 0.0, 1.0), np.clip(col, 0.0, 1.0)


def render_sky(out_path, has_sun=True, seed=1879):
    u = np.linspace(0.0, 1.0, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    U = np.broadcast_to(u, (H, W))
    V = np.broadcast_to(v, (H, W))

    horizon_v = 0.82 if has_sun else 0.86
    alt = np.clip((horizon_v - V) / horizon_v, 0.0, 1.0)

    if has_sun:
        zenith = np.array([0.36, 0.50, 0.75], dtype=np.float32)
        upper = np.array([0.58, 0.67, 0.84], dtype=np.float32)
        mid = np.array([0.90, 0.79, 0.80], dtype=np.float32)
        hor = np.array([0.99, 0.88, 0.76], dtype=np.float32)
        sun_u, sun_v = 0.38, 0.70
    else:
        zenith = np.array([0.32, 0.48, 0.74], dtype=np.float32)
        upper = np.array([0.56, 0.67, 0.84], dtype=np.float32)
        mid = np.array([0.82, 0.76, 0.83], dtype=np.float32)
        hor = np.array([0.93, 0.84, 0.81], dtype=np.float32)
        sun_u, sun_v = 0.84, 0.72

    t1 = smoothstep(0.0, 0.24, alt)[..., None]
    t2 = smoothstep(0.18, 0.56, alt)[..., None]
    t3 = smoothstep(0.50, 1.0, alt)[..., None]
    sky = hor * (1.0 - t1) + mid * t1
    sky = sky * (1.0 - t2) + upper * t2
    sky = sky * (1.0 - t3) + zenith * t3

    phi = 2.0 * np.pi * (sun_u - U)
    sun_chord = np.sqrt((2.0 * np.sin(0.5 * phi) / np.pi * 3.0) ** 2 + (V - sun_v) ** 2)

    if has_sun:
        sky += np.exp(-sun_chord * 1.65)[..., None] * np.array([0.23, 0.14, 0.05], dtype=np.float32)
        sky += np.exp(-sun_chord * 4.5)[..., None] * np.array([0.30, 0.20, 0.08], dtype=np.float32)

    # High feathery cirrus bands
    cw = (fbm(U, V, 6, 4, octaves=3, seed=seed + 7) - 0.5) * 0.08
    cir = fbm(np.mod(U + cw, 1.0), np.clip(V + cw * 0.35, 0.0, 1.0), 10, 16, octaves=5, seed=seed + 19)
    cir_a = smoothstep(0.49, 0.78, cir) * smoothstep(0.28, 0.72, alt) * (1.0 - smoothstep(0.86, 1.0, alt)) * 0.50
    sky = sky * (1.0 - cir_a[..., None]) + np.array([0.98, 0.93, 0.92], dtype=np.float32) * cir_a[..., None]

    # Sweeping Baroque cumulus decks (broad, horizontal layered banks like French salon skies)
    if has_sun:
        far_banks = [
            (0.08, 0.74, 0.15, 0.25, 22, 0.94),
            (0.24, 0.76, 0.12, 0.18, 16, 0.80),
            (0.54, 0.73, 0.15, 0.27, 24, 0.96),
            (0.71, 0.70, 0.17, 0.33, 28, 1.02),
            (0.89, 0.73, 0.16, 0.26, 22, 0.92),
        ]
        near_banks = [
            (0.02, 0.78, 0.12, 0.19, 16, 0.90),
            (0.17, 0.79, 0.11, 0.17, 14, 0.84),
            (0.50, 0.78, 0.12, 0.20, 16, 0.88),
            (0.66, 0.76, 0.14, 0.25, 20, 0.94),
            (0.83, 0.78, 0.13, 0.20, 16, 0.88),
        ]
    else:
        far_banks = [
            (0.10, 0.77, 0.16, 0.26, 22, 0.92),
            (0.30, 0.79, 0.14, 0.21, 18, 0.84),
            (0.55, 0.78, 0.15, 0.23, 20, 0.86),
            (0.78, 0.75, 0.17, 0.28, 24, 0.95),
            (0.95, 0.77, 0.14, 0.23, 18, 0.88),
        ]
        near_banks = [
            (0.18, 0.81, 0.12, 0.18, 16, 0.86),
            (0.44, 0.82, 0.11, 0.16, 14, 0.80),
            (0.72, 0.80, 0.13, 0.21, 18, 0.90),
            (0.90, 0.81, 0.12, 0.18, 15, 0.85),
        ]

    a1, c1 = paint_cumulus_deck(U, V, horizon_v, sun_u, sun_v, has_sun, seed + 101, far_banks, warp_scale=1.15)
    sky = sky * (1.0 - a1[..., None] * 0.86) + c1 * (a1[..., None] * 0.86)

    # Luminous creamy sun disc & soft atmospheric honey beams (dawn only)
    if has_sun:
        halo = np.exp(-((sun_chord / 0.12) ** 2))
        disc = 1.0 - smoothstep(0.017, 0.032, sun_chord)
        # Soft diagonal honey glow beams streaming down-right like Bouguereau's light
        diag = np.exp(-((V - sun_v - np.sin(phi) * 0.35) ** 2) * 14.0) * np.exp(-sun_chord * 2.1)
        sky += diag[..., None] * np.array([0.11, 0.08, 0.04], dtype=np.float32) * smoothstep(0.0, 0.12, alt)[..., None]
        sky = sky * (1.0 - halo[..., None] * 0.44) + np.array([1.0, 0.94, 0.82], dtype=np.float32) * (halo[..., None] * 0.44)
        sky = sky * (1.0 - disc[..., None] * 0.92) + np.array([1.0, 0.985, 0.92], dtype=np.float32) * (disc[..., None] * 0.92)

    a2, c2 = paint_cumulus_deck(U, V, horizon_v, sun_u, sun_v, has_sun, seed + 307, near_banks, warp_scale=0.88)
    if has_sun:
        a2 *= (1.0 - 0.55 * np.exp(-((sun_chord / 0.13) ** 2)))
    sky = sky * (1.0 - a2[..., None] * 0.80) + c2 * (a2[..., None] * 0.80)

    # Warm pearlescent horizon veil
    haze = np.exp(-alt * 11.5) * smoothstep(-0.02, 0.04, alt)
    haze_col = np.array([0.99, 0.89, 0.80], dtype=np.float32) if has_sun else np.array([0.90, 0.83, 0.83], dtype=np.float32)
    sky = sky * (1.0 - haze[..., None] * 0.46) + haze_col * (haze[..., None] * 0.46)

    # Distant hazy Aegean ridges
    m_h = (
        0.019 * fbm(U, np.zeros_like(U), 8, 4, octaves=4, seed=seed + 503)
        + 0.009 * np.sin(2.0 * np.pi * U * 3.0 + 0.5) ** 2
    )
    if has_sun:
        m_h *= smoothstep(0.10, 0.30, np.abs(np.sin(0.5 * phi)))
    m_mask = smoothstep(horizon_v - m_h - 0.004, horizon_v - m_h + 0.005, V) * (1.0 - smoothstep(horizon_v - 0.003, horizon_v + 0.003, V))
    sky = sky * (1.0 - m_mask[..., None] * 0.60) + np.array([0.62, 0.61, 0.74], dtype=np.float32) * (m_mask[..., None] * 0.60)

    # Tranquil distant turquoise-silver sea below horizon
    sea_t = smoothstep(horizon_v - 0.003, horizon_v + 0.006, V)
    sea_d = np.clip((V - horizon_v) / (1.0 - horizon_v), 0.0, 1.0)
    sea_far = np.array([0.75, 0.78, 0.81], dtype=np.float32)
    sea_near = np.array([0.36, 0.56, 0.62], dtype=np.float32)
    sea = sea_far * (1.0 - sea_d[..., None] * 0.78) + sea_near * (sea_d[..., None] * 0.78)
    if has_sun:
        sin_half = np.abs(2.0 * np.sin(0.5 * phi) / np.pi * 3.0)
        shimmer = np.exp(-((sin_half / (0.12 + 0.28 * sea_d)) ** 2))
        rip = 0.70 + 0.30 * np.sin(V * 270.0 + fbm(U, V, 26, 44, octaves=3, seed=seed + 607) * 9.0)
        sea += (shimmer * rip)[..., None] * np.array([0.36, 0.28, 0.15], dtype=np.float32)
    sky = sky * (1.0 - sea_t[..., None]) + sea * sea_t[..., None]

    # Fine 19th-century oil scumbling & linen weave
    b1 = fbm(U, V, 88, 114, octaves=3, seed=seed + 809) - 0.5
    b2 = fbm(U, V, 184, 66, octaves=2, seed=seed + 827) - 0.5
    canvas = (np.sin(U * W * 1.15) * np.sin(V * H * 1.15)) * 0.004
    sky = np.clip(sky + (b1 * 0.025 + b2 * 0.019 + canvas)[..., None], 0.0, 1.0)

    rgb = (np.clip(np.power(sky, 0.98), 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)
    img = Image.fromarray(rgb).filter(ImageFilter.GaussianBlur(radius=0.35))
    img.save(out_path, optimize=True)
    print(f"Saved {out_path} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    import os
    base = os.path.dirname(os.path.abspath(__file__))
    render_sky(os.path.join(base, "dawn.png"), has_sun=True, seed=1879)
    render_sky(os.path.join(base, "west.png"), has_sun=False, seed=1883)
