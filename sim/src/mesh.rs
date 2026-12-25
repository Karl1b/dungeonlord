//! Chunk-Netze und Licht. Beides läuft parallel im Thread-Pool.
use crate::defs::*;
use crate::halle::{Top, RAW};

pub const CHUNK: usize = 16;
pub const WALL_H: f32 = 1.15;
const LOW: f32 = -0.15;

#[derive(Default)]
pub struct Mesh {
    pub chunk: u32,
    pub verts: Vec<f32>,
}

// Texturebenen, Reihenfolge wie in web/texturen.js
const M_FLOOR: u32 = 0;
const M_EARTH: u32 = 1;
const M_WALL: u32 = 2;
const M_GOLD: u32 = 3;
const M_ROCK: u32 = 4;
const M_GEM: u32 = 5;
const M_DIRT: u32 = 6;
const M_LAVA: u32 = 7;
const M_WATER: u32 = 8;
const M_TOP: u32 = 9; // + Feldtyp ROCK..WALL
const M_ROOM: u32 = 13; // + Raum
const M_CEIL: u32 = 22; // + Bauart der Decke
const M_MASONRY: u32 = 26;
const M_TRIM: u32 = 27;
const M_MORE: u32 = 28; // Räume ab 9
/// Wandbilder, je Ebene zwei: Die Lage des Feldes entscheidet, welches zu sehen ist
const M_ART: u32 = 36;
/// Kennung der oberen Netze: Chunk + UPPER
pub const UPPER: u32 = 1000;

/// Normale als Vielfaches von K auf der Texturebene: +x, -x, +z, -z, Decke. Gegenstück im Shader VS_WORLD.
const K: u32 = 64;
const XP: u32 = K;
const XM: u32 = 2 * K;
const ZP: u32 = 3 * K;
const ZM: u32 = 4 * K;
const DOWN: u32 = 5 * K;
/// Wände sind in drei Reihen geteilt, damit der Verzug im Shader auch senkrechte Kanten krumm macht
const ROW: f32 = WALL_H / 3.0;

/// Was an einer Wand zu sehen ist. Der Raum davor gibt den Ton an, meist bleibt es bei schlichtem Mauerwerk.
fn art(room: u8, h: usize) -> u32 {
    const PLAIN: u32 = M_ART;
    let pick = |l: &[u32]| M_ART + l[h / 100 % l.len()];
    let p = h % 100;
    match room {
        R_LIBRARY if p < 78 => pick(&[11]),
        R_LIBRARY => pick(&[5, 10, 15, 16]),
        R_PRISON if p < 62 => pick(&[2, 8, 9, 18]),
        R_TORTURE if p < 66 => pick(&[8, 9, 3, 1, 18, 20]),
        R_ARMORY | R_TRAIN if p < 60 => pick(&[13, 13, 6, 23]),
        R_BUTCHER if p < 58 => pick(&[9, 8, 1, 19]),
        R_SMITH if p < 42 => pick(&[13, 7]),
        R_TAVERN if p < 72 => pick(&[14, 14, 17, 19, 22, 23]),
        R_PANTRY if p < 66 => pick(&[14, 14, 19]),
        R_TREASURY if p < 60 => pick(&[6, 3, 10, 19]),
        R_FARM | R_GROW | R_COMPOST if p < 55 => pick(&[7, 7, 22]),
        R_LAIR if p < 42 => pick(&[7, 8, 4, 20, 21, 22]),
        R_NONE if p < 44 => PLAIN,
        // Nische und Pfeiler wie bisher, nur seltener
        R_NONE if p < 52 => M_WALL,
        R_NONE => pick(&[7, 10, 3, 4, 5, 6, 1, 2, 9, 15, 15, 16, 16, 17, 18, 18, 19, 20, 21, 22, 23]),
        _ => PLAIN,
    }
}

/// Vertex: x, y, z, Ebene + Normale. Je 4 Vertices ein Quad.
pub fn build(n: usize, map: &[u8], room: &[u8], m: &mut Mesh) {
    let per = n / CHUNK;
    let (cx, cy) = (m.chunk as usize % per * CHUNK, m.chunk as usize / per * CHUNK);
    let v = &mut m.verts;
    // Jede Feldkante hat in Boden, Wand und Decke denselben Mittelpunkt. Sonst entstehen Nähte mit Lücken.
    let mut quad = |p: [[f32; 3]; 4], code: u32| {
        for q in p {
            v.extend([q[0], q[1], q[2], code as f32]);
        }
    };
    let half = |a: [f32; 3], b: [f32; 3]| [(a[0] + b[0]) / 2.0, (a[1] + b[1]) / 2.0, (a[2] + b[2]) / 2.0];
    let flat = |i: usize| match map[i] {
        LAVA => (LOW, M_LAVA),
        WATER => (LOW, M_WATER),
        CLAIMED | HEART if room[i] != R_NONE => (0.0, if room[i] < 9 { M_ROOM + room[i] as u32 } else { M_MORE + room[i] as u32 - 9 }),
        CLAIMED | HEART | DOOR | IRON | FENCE | PALISADE | DOOR_SHUT | IRON_SHUT => (0.0, M_FLOOR),
        FLOOR | PORTAL | STAIRS => (0.0, M_DIRT),
        t => (WALL_H, M_TOP + if t == GOLD { 2 } else if t == GEM { 3 } else if t == WALL { 4 } else { t as u32 }),
    };
    for y in cy..cy + CHUNK {
        let mut x = cx;
        while x < cx + CHUNK {
            let i = y * n + x;
            let f = flat(i);
            let (x0, z0, z1) = (x as f32, y as f32, y as f32 + 1.0);
            // Ein Quad je Feld: Zusammengefasste Quads hätten Nähte mit Lücken (T-Stöße)
            let e = x + 1;
            let h = f.0;
            for (a, b) in [(x0, z0), (x0 + 0.5, z0), (x0, z0 + 0.5), (x0 + 0.5, z0 + 0.5)] {
                quad([[a, h, b], [a, h, b + 0.5], [a + 0.5, h, b + 0.5], [a + 0.5, h, b]], f.1);
            }
            for k in x..e {
                let i = y * n + k;
                if h <= LOW {
                    continue;
                }
                let (a, b) = (k as f32, k as f32 + 1.0);
                let mat = match map[i] {
                    WALL => M_WALL,
                    GOLD => M_GOLD,
                    GEM => M_GEM,
                    ROCK => M_ROCK,
                    EARTH => M_EARTH,
                    _ => M_DIRT,
                };
                // Unterkante der Seitenfläche oder None, wenn der Nachbar gleich hoch ist
                let side = |ok: bool, j: usize| {
                    if !ok || !open(map[j]) { return None; }
                    let low = if matches!(map[j], LAVA | WATER) { LOW } else { 0.0 };
                    (low < h).then_some(low)
                };
                let mut quad = |p: [[f32; 3]; 4], code: u32| {
                    // Von oben nach unten: volle Reihen, bei Wasser und Lava noch der Rand unter null
                    let (hi, lo) = (p[0][1], p[1][1]);
                    let at = |q: [f32; 3], h: f32| [q[0], h, q[2]];
                    let mut up = hi;
                    for low in [2.0 * ROW, ROW, 0.0, lo] {
                        if low >= up || low < lo {
                            continue;
                        }
                        let (a, b) = (half(p[0], p[3]), [p[0], p[3]]);
                        quad([at(b[0], up), at(b[0], low), at(a, low), at(a, up)], code);
                        quad([at(a, up), at(a, low), at(b[1], low), at(b[1], up)], code);
                        up = low;
                    }
                };
                // Jede Seite bekommt ihr eigenes Bild
                let mat = |j: usize, d: usize| if mat == M_WALL { art(room[j], crate::halle::hash(k * 3 + d + 401, y * 5 + 97) as usize) } else { mat };
                if let Some(lo) = side(k + 1 < n, i + 1) {
                    quad([[b, h, z1], [b, lo, z1], [b, lo, z0], [b, h, z0]], mat(i + 1, 0) + XP);
                }
                if let Some(lo) = side(k > 0, i.wrapping_sub(1)) {
                    quad([[a, h, z0], [a, lo, z0], [a, lo, z1], [a, h, z1]], mat(i - 1, 1) + XM);
                }
                if let Some(lo) = side(y + 1 < n, i + n) {
                    quad([[a, h, z1], [a, lo, z1], [b, lo, z1], [b, h, z1]], mat(i + n, 2) + ZP);
                }
                if let Some(lo) = side(y > 0, i.wrapping_sub(n)) {
                    quad([[b, h, z0], [b, lo, z0], [a, lo, z0], [a, h, z0]], mat(i - n, 3) + ZM);
                }
            }
            x = e;
        }
    }
}

/// Gewölbe, hohe Wände und Stürze. Punkte über WALL_H wachsen erst beim Wechsel in die Ego-Ansicht.
pub fn build_top(n: usize, map: &[u8], tops: &[Top], m: &mut Mesh) {
    let per = n / CHUNK;
    let c = (m.chunk - UPPER) as usize;
    let (cx, cy) = (c % per * CHUNK, c / per * CHUNK);
    let v = &mut m.verts;
    let mut quad = |p: [[f32; 3]; 4], code: u32| {
        for q in p {
            v.extend([q[0], q[1], q[2], code as f32]);
        }
    };
    for y in cy..cy + CHUNK {
        for x in cx..cx + CHUNK {
            let t = y * n + x;
            if !open(map[t]) {
                continue;
            }
            let top = &tops[t];
            let mat = M_CEIL + top.look as u32;
            let p = |i: usize| [x as f32 + (i % 3) as f32 * 0.5, top.h[i], y as f32 + (i / 3) as f32 * 0.5];
            for i in [0, 1, 3, 4] {
                quad([p(i), p(i + 1), p(i + 4), p(i + 3)], mat + DOWN);
            }
            // Je Kante: eigene Punkte, Nachbarfeld, dessen Punkte, Normale
            for (mine, j, theirs, k) in [([2, 5, 8], t + 1, [0, 3, 6], XM), ([6, 3, 0], t - 1, [8, 5, 2], XP), ([8, 7, 6], t + n, [2, 1, 0], ZM), ([0, 1, 2], t - n, [6, 7, 8], ZP)] {
                let solid = !open(map[j]);
                // Gesims über der Wand, verdeckt den Übergang zwischen Wand und Gewölbe
                if solid && map[j] == WALL && p(mine[0])[1].max(p(mine[2])[1]) > WALL_H + 0.2 {
                    let (a, b) = (p(mine[0]), p(mine[2]));
                    let (nx, nz) = match k { XM => (-1.0, 0.0), XP => (1.0, 0.0), ZM => (0.0, -1.0), _ => (0.0, 1.0) };
                    for (out, lo, hi) in [(0.06, WALL_H - 0.045, WALL_H + 0.03), (0.03, WALL_H - 0.085, WALL_H - 0.045)] {
                        let at = |q: [f32; 3], d: f32, h: f32| [q[0] + nx * d, h, q[2] + nz * d];
                        quad([at(a, out, hi), at(a, out, lo), at(b, out, lo), at(b, out, hi)], M_TRIM + k);
                        quad([at(a, 0.0, hi), at(a, out, hi), at(b, out, hi), at(b, 0.0, hi)], M_TRIM);
                        quad([at(a, out, lo), at(a, 0.0, lo), at(b, 0.0, lo), at(b, out, lo)], M_TRIM + DOWN);
                    }
                }
                let mat = match map[j] {
                    WALL => M_MASONRY,
                    GOLD => M_GOLD,
                    GEM => M_GEM,
                    ROCK => M_ROCK,
                    EARTH => M_EARTH,
                    _ if top.look == RAW => M_EARTH,
                    _ => M_TRIM,
                };
                for s in 0..2 {
                    let (a, b) = (p(mine[s]), p(mine[s + 1]));
                    let low = |i: usize, h: f32| if solid { WALL_H } else { tops[j].h[theirs[i]].min(h) };
                    let (la, lb) = (low(s, a[1]), low(s + 1, b[1]));
                    if a[1] > la + 1e-4 || b[1] > lb + 1e-4 {
                        quad([a, [a[0], la, a[2]], [b[0], lb, b[2]], b], mat + k);
                    }
                }
            }
        }
    }
}

/// Glättet das Licht auf offenen Feldern. SIMD und skalar rechnen bitgleich.
pub fn diffuse(n: usize, a: &[f32], out: &mut [f32], map: &[u8]) {
    assert!(a.len() == n * n && out.len() == n * n && map.len() == n * n && n % 4 == 0);
    #[cfg(target_feature = "simd128")]
    unsafe {
        use core::arch::wasm32::*;
        let (half, eighth, lim) = (f32x4_splat(0.5), f32x4_splat(0.125), u32x4_splat(FLOOR as u32));
        let p = a.as_ptr();
        let ld = |i: usize| v128_load(p.add(i) as *const v128);
        for i in (n..n * n - n).step_by(4) {
            let sum = f32x4_add(f32x4_add(f32x4_add(ld(i - 1), ld(i + 1)), ld(i - n)), ld(i + n));
            let v = f32x4_add(f32x4_mul(ld(i), half), f32x4_mul(sum, eighth));
            let m = v128_load32_zero(map.as_ptr().add(i) as *const u32);
            let mask = u32x4_ge(u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(m)), lim);
            v128_store(out.as_mut_ptr().add(i) as *mut v128, v128_and(v, mask));
        }
    }
    #[cfg(not(target_feature = "simd128"))]
    for i in n..n * n - n {
        let sum = a[i - 1] + a[i + 1] + a[i - n] + a[i + n];
        let v = a[i] * 0.5 + sum * 0.125;
        out[i] = if open(map[i]) { v } else { 0.0 };
    }
}
