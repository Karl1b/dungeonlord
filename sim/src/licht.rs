//! Lampen und Lichtkarte. Jede Lampe wirft Schatten an Wänden und Türen.
//! Gerechnet wird nur bei Änderungen und nur für betroffene Chunks, parallel im Pool.
use crate::defs::*;
use crate::halle::{hash, Top, GRAND, RAW};
use crate::mesh::CHUNK;

/// Lichtzellen je Feldkante
pub const LM: usize = 4;
pub const CELLS: usize = CHUNK * LM;

pub const TORCH: u8 = 0;
pub const RUBY: u8 = 1;
pub const SHROOM: u8 = 2;
pub const CHANDELIER: u8 = 3;
pub const SPIKE: u8 = 4; // Tropfstein, leuchtet nicht
// Schmutz und Reste, leuchten nicht
pub const RUBBLE: u8 = 5;
pub const BONES: u8 = 6;
pub const CHAIN: u8 = 7;
pub const WEB: u8 = 8;

#[derive(Clone, Copy, PartialEq)]
pub struct Lamp {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub dx: f32,
    pub dz: f32,
    pub kind: u8,
    /// Leuchtkraft ab Werk: 0 = erloschen, 1 = kräftig
    pub p: f32,
    /// Was davon gerade brennt, in Vierteln. Fackeln in stillen Gängen brennen herunter.
    pub lv: u8,
}
impl Lamp {
    pub fn new(x: f32, y: f32, z: f32, dx: f32, dz: f32, kind: u8) -> Lamp {
        Lamp { x, y, z, dx, dz, kind, p: 1.0, lv: 4 }
    }
    pub fn power(&self) -> f32 {
        self.p * self.lv as f32 / 4.0
    }
}
#[derive(Clone, Copy, PartialEq)]
pub struct Light {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub c: [f32; 3],
    pub r: f32,
}

/// Verteilt sichtbare Lampen: Fackeln als Normalfall, Rubine in edlen Räumen, Pilze in Wildnis, Garten und Nässe.
pub fn place(n: usize, map: &[u8], room: &[u8], tops: &[Top]) -> Vec<Lamp> {
    let mut out = vec![];
    for t in n..n * n - n {
        let (x, y) = (t % n, t / n);
        let (fx, fz) = (x as f32 + 0.5, y as f32 + 0.5);
        let sides = [(t + n, 0.0, 1.0), (t + 1, 1.0, 0.0), (t - 1, -1.0, 0.0), (t - n, 0.0, -1.0)];
        if map[t] == WALL {
            for (j, dx, dz) in sides {
                if map[j] != CLAIMED {
                    continue;
                }
                let noble = matches!(room[j], R_TREASURY | R_LIBRARY | R_ARMORY) || (tops[j].look == GRAND && room[j] != R_FARM);
                // Entlang der Wand gezählt, damit der Abstand auf jeder Seite stimmt
                let k = if dx == 0.0 { x + y * 2 } else { y + x * 2 };
                let kind = match room[j] {
                    R_FARM | R_GROW | R_COMPOST => continue,
                    _ if noble && room[j] != R_NONE => (k % 4 == 1).then_some(RUBY).or((k % 8 == 3).then_some(TORCH)),
                    _ if noble => (k % 6 == 1).then_some(RUBY).or((k % 12 == 4 && room[j] == R_NONE).then_some(TORCH)),
                    R_TAVERN => (k % 3 == 1).then_some(TORCH),
                    R_PRISON | R_TORTURE => (k % 6 == 0).then_some(TORCH),
                    r if r != R_NONE => (k % 4 == 0).then_some(TORCH),
                    _ => (k % 6 == 0).then_some(TORCH),
                };
                if let Some(kind) = kind {
                    // Kein Licht wie das andere: manche glimmen nur, in Gängen sind einzelne erloschen
                    let h = hash(x + 57, y + 131);
                    let p = match (kind, h % 100) {
                        (TORCH, 0..=17) if room[j] == R_NONE => 0.0,
                        (TORCH, 16..=44) if room[j] == R_NONE => 0.42,
                        (RUBY, 0..=24) if room[j] == R_NONE => 0.35,
                        (_, q) => 0.8 + q as f32 * 0.003,
                    };
                    out.push(Lamp { p, ..Lamp::new(fx + dx * 0.5, 0.0, fz + dz * 0.5, dx, dz, kind) });
                }
            }
        }
        if !matches!(map[t], FLOOR | CLAIMED) {
            continue;
        }
        let h = hash(x, y);
        let wet = [t - 1, t + 1, t - n, t + n].iter().any(|&j| map[j] == WATER);
        let grow = match (map[t], room[t]) {
            (_, R_FARM) => h % 5 == 0,
            (_, R_LAIR) => h % 14 == 0,
            _ if wet => h % 5 == 0,
            (FLOOR, _) => h % if sides.iter().any(|s| !open(map[s.0])) { 9 } else { 23 } == 0,
            _ => false,
        };
        if grow {
            // An die Wand rücken, damit der Weg frei bleibt
            let side = sides.iter().find(|s| !open(map[s.0])).map_or((0.24, 0.24), |s| (s.1 * 0.3, s.2 * 0.3));
            let a = (h >> 8) % 7;
            out.push(Lamp::new(fx + side.0, 0.0, fz + side.1, a as f32 - 3.0, 2.0, SHROOM));
        }
        // Schutt, Knochen und Spinnweben in Ecken und an Wänden, nie mitten im Weg
        if room[t] == R_NONE || room[t] == R_PRISON || room[t] == R_LAIR {
            let g = hash(x + 311, y + 77);
            let (a, b) = (sides.iter().find(|s| s.1 != 0.0 && !open(map[s.0])), sides.iter().find(|s| s.2 != 0.0 && !open(map[s.0])));
            let spin = (g >> 12 & 15) as f32 - 7.5;
            if let (Some(a), Some(b)) = (a, b) {
                if g % 3 == 0 {
                    out.push(Lamp::new(fx + a.1 * 0.48, 0.0, fz + b.2 * 0.48, -a.1, -b.2, WEB));
                }
            }
            if let Some(s) = a.or(b) {
                let slide = ((g >> 4) % 60) as f32 / 100.0 - 0.3;
                let (px, pz) = (fx + s.1 * 0.36 + s.2.abs() * slide, fz + s.2 * 0.36 + s.1.abs() * slide);
                match g % 11 {
                    0 | 1 => out.push(Lamp::new(px, 0.0, pz, spin, 4.0, RUBBLE)),
                    2 | 3 => out.push(Lamp::new(px, 0.0, pz, spin, 3.0, BONES)),
                    4 if map[s.0] == WALL && map[t] == CLAIMED => out.push(Lamp::new(fx + s.1 * 0.5, 0.0, fz + s.2 * 0.5, -s.1, -s.2, CHAIN)),
                    _ => {}
                }
            }
        }
        let top = &tops[t];
        if top.look == GRAND && top.wide >= 3 && x % 3 == 1 && y % 3 == 1 && (x / 3 + y / 3) % 2 == 0 && [t - 1, t + 1, t - n, t + n].iter().all(|&j| tops[j].look == GRAND && tops[j].wide >= 3) {
            out.push(Lamp::new(fx, top.h[4], fz, 0.0, 1.0, CHANDELIER));
        }
        if top.look == RAW && top.h[4] > 1.3 && h % 3 == 0 {
            out.push(Lamp::new(fx, top.h[4], fz, 1.0, (h >> 9) as f32 % 5.0, SPIKE));
        }
    }
    out
}

/// Hier steht ein Kerzenleuchter in der Ecke des Feldes. Gleiche Regel in web/main.js (leuchter).
pub fn candle(n: usize, room: &[u8], t: usize) -> bool {
    matches!(room[t], R_LAIR | R_TRAIN | R_LIBRARY | R_ARMORY | R_PANTRY | R_TREASURY | R_PRISON | R_BUTCHER | R_DRY | R_COMPOST) && (t % n + 3 * (t / n)) % 5 == 0
}

/// Alle Lichtquellen: Lampen sowie Herz, Lava, Spalt, Treppen und Essen in der Werkstatt.
pub fn lights(n: usize, map: &[u8], room: &[u8], lamps: &[Lamp]) -> Vec<Light> {
    let k = |c: [f32; 3], f: f32| [c[0] * f, c[1] * f, c[2] * f];
    let mut out: Vec<Light> = lamps
        .iter()
        .filter_map(|l| {
            if l.power() <= 0.0 {
                return None;
            }
            let (x, z) = (l.x + if l.kind < SHROOM { l.dx * 0.28 } else { 0.0 }, l.z + if l.kind < SHROOM { l.dz * 0.28 } else { 0.0 });
            Some(match l.kind {
                TORCH => Light { x, y: 0.95, z, c: k([1.0, 0.49, 0.17], 1.36 * l.power()), r: 6.2 },
                RUBY => Light { x, y: 0.75, z, c: k([1.0, 0.16, 0.2], 0.52 * l.power()), r: 4.4 },
                SHROOM => Light { x, y: 0.25, z, c: k([0.13, 0.68, 0.52], 0.56), r: 3.8 },
                CHANDELIER => Light { x, y: l.y - 0.7, z, c: k([1.0, 0.61, 0.31], 0.68 * l.power()), r: 6.5 },
                _ => return None,
            })
        })
        .collect();
    let c = n as f32 / 2.0 + 0.5;
    out.push(Light { x: c, y: 2.2, z: c, c: k([1.0, 0.3, 0.23], 0.8), r: 7.5 });
    for t in n..n * n - n {
        let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
        match map[t] {
            LAVA => out.push(Light { x, y: 0.1, z, c: k([1.0, 0.31, 0.06], 0.74), r: 4.8 }),
            PORTAL => out.push(Light { x, y: 0.5, z, c: k([0.56, 0.24, 1.0], 1.05), r: 5.0 }),
            STAIRS => out.push(Light { x, y: 1.1, z, c: k([0.72, 0.8, 1.0], 0.9), r: 5.5 }),
            _ if room[t] == R_GROW && (t % n + t / n) % 2 == 1 => out.push(Light { x, y: 0.85, z, c: k([0.95, 0.35, 1.0], 0.62), r: 3.6 }),
            _ if room[t] == R_TAVERN && (t % n + t / n) % 2 == 1 => out.push(Light { x, y: 0.42, z, c: k([1.0, 0.6, 0.26], 0.42), r: 3.4 }),
            _ if candle(n, room, t) => out.push(Light { x: x + 0.36, y: 0.5, z: z - 0.36, c: k([1.0, 0.54, 0.21], 0.68), r: 4.4 }),
            _ if room[t] == R_SMITH && (t % n + t / n) % 2 == 1 => out.push(Light { x, y: 0.5, z, c: k([1.0, 0.36, 0.07], 0.6), r: 3.2 }),
            // Bottiche und Kohlebecken, Plätze wie in web/main.js
            _ if room[t] == R_TORTURE && (t % n + 2 * (t / n)) % 4 == 0 => out.push(Light { x, y: 0.4, z, c: k([1.0, 0.3, 0.08], 0.65), r: 3.5 }),
            _ => {}
        }
    }
    out
}

/// Freie Sicht zwischen zwei Punkten, Feld für Feld. Das Zielfeld selbst zählt nicht.
fn sees(n: usize, map: &[u8], x0: f32, z0: f32, x1: f32, z1: f32) -> bool {
    let (dx, dz) = (x1 - x0, z1 - z0);
    let (mut x, mut z) = (x0 as i32, z0 as i32);
    let (ex, ez) = (x1 as i32, z1 as i32);
    let (sx, sz) = (if dx > 0.0 { 1 } else { -1 }, if dz > 0.0 { 1 } else { -1 });
    let (ax, az) = (1.0 / dx.abs().max(1e-6), 1.0 / dz.abs().max(1e-6));
    let mut tx = if dx > 0.0 { x as f32 + 1.0 - x0 } else { x0 - x as f32 } * ax;
    let mut tz = if dz > 0.0 { z as f32 + 1.0 - z0 } else { z0 - z as f32 } * az;
    for _ in 0..24 {
        if x == ex && z == ez {
            return true;
        }
        if tx < tz {
            tx += ax;
            x += sx;
        } else {
            tz += az;
            z += sz;
        }
        let t = map[z as usize * n + x as usize];
        if (!open(t) || door(t)) && !(x == ex && z == ez) {
            return false;
        }
    }
    false
}

/// Lichtzellen eines Chunks: Farbe und mittlere Höhe (RGBA), mittlere Richtung (RG).
#[derive(Default)]
pub struct Block {
    pub chunk: u32,
    pub rgba: Vec<u8>,
    pub dir: Vec<u8>,
    /// Mittel je Feld für das indirekte Licht
    pub mean: Vec<[f32; 3]>,
}
/// Farbwerte werden als Wurzel gespeichert, 1.0 entspricht diesem Wert
pub const PEAK: f32 = 2.5;

pub fn bake(n: usize, map: &[u8], lights: &[Light], b: &mut Block) {
    let per = n / CHUNK;
    let (cx, cz) = (b.chunk as usize % per * CHUNK, b.chunk as usize / per * CHUNK);
    b.rgba = vec![0; CELLS * CELLS * 4];
    b.dir = vec![128; CELLS * CELLS * 2];
    b.mean = vec![[0.0; 3]; CHUNK * CHUNK];
    let reach = |l: &&Light, x0: f32, z0: f32, x1: f32, z1: f32| {
        let (dx, dz) = (l.x - l.x.clamp(x0, x1), l.z - l.z.clamp(z0, z1));
        dx * dx + dz * dz < (l.r + 0.8) * (l.r + 0.8)
    };
    let edge = CHUNK as f32;
    let near: Vec<Light> = lights.iter().filter(|l| reach(l, cx as f32, cz as f32, cx as f32 + edge, cz as f32 + edge)).copied().collect();
    if near.is_empty() {
        return;
    }
    for tz in cz..cz + CHUNK {
        for tx in cx..cx + CHUNK {
            let t = tz * n + tx;
            let is_open = open(map[t]);
            // Geschlossene Felder zeigen das Licht der Nachbarn, zur Mitte hin schwächer
            let mut around = [(0i32, 0i32); 8];
            let mut k = 0;
            if !is_open {
                for (dx, dz) in [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)] {
                    let (x, z) = (tx as i32 + dx, tz as i32 + dz);
                    if x >= 0 && z >= 0 && x < n as i32 && z < n as i32 && open(map[z as usize * n + x as usize]) {
                        around[k] = (x, z);
                        k += 1;
                    }
                }
                if k == 0 {
                    continue;
                }
            }
            let here: Vec<&Light> = near.iter().filter(|l| reach(l, tx as f32, tz as f32, tx as f32 + 1.0, tz as f32 + 1.0)).collect();
            for i in 0..LM * LM {
                let (mut px, mut pz) = (tx as f32 + (i % LM) as f32 / LM as f32 + 0.5 / LM as f32, tz as f32 + (i / LM) as f32 / LM as f32 + 0.5 / LM as f32);
                let mut fade = 1.0;
                if !is_open {
                    let mut best = (9.0f32, px, pz);
                    for &(x, z) in &around[..k] {
                        let (qx, qz) = (px.clamp(x as f32 + 0.06, x as f32 + 0.94), pz.clamp(z as f32 + 0.06, z as f32 + 0.94));
                        let q = (qx - px) * (qx - px) + (qz - pz) * (qz - pz);
                        if q < best.0 {
                            best = (q, qx, qz);
                        }
                    }
                    fade = (1.05 - best.0.sqrt() * 0.95).max(0.0);
                    (px, pz) = (best.1, best.2);
                }
                let (mut c, mut d, mut h, mut sum) = ([0.0f32; 3], [0.0f32; 2], 0.0f32, 0.0f32);
                for l in &here {
                    let (dx, dz) = (l.x - px, l.z - pz);
                    let q = dx * dx + dz * dz;
                    let f = 1.0 - q / (l.r * l.r);
                    if f <= 0.0 || !sees(n, map, px, pz, l.x, l.z) {
                        continue;
                    }
                    // Steiler Abfall: Lichtinseln mit Dunkel dazwischen statt gleichmäßiger Helle
                    let f = f * f / (1.0 + 0.5 * q);
                    let s = f * (l.c[0] + l.c[1] + l.c[2]);
                    let inv = s / (q + 0.12).sqrt();
                    for k in 0..3 {
                        c[k] += l.c[k] * f;
                    }
                    d[0] += dx * inv;
                    d[1] += dz * inv;
                    h += l.y * s;
                    sum += s;
                }
                if sum <= 0.0 {
                    continue;
                }
                let o = (((tz - cz) * LM + i / LM) * CELLS) + (tx - cx) * LM + i % LM;
                for k in 0..3 {
                    b.rgba[o * 4 + k] = ((c[k] * fade / PEAK).min(1.0).sqrt() * 255.0) as u8;
                    if is_open {
                        b.mean[(tz - cz) * CHUNK + tx - cx][k] += c[k] / (LM * LM) as f32;
                    }
                }
                b.rgba[o * 4 + 3] = (h / sum * 63.0).min(255.0) as u8;
                b.dir[o * 2] = (128.0 + d[0] / sum * 127.0) as u8;
                b.dir[o * 2 + 1] = (128.0 + d[1] / sum * 127.0) as u8;
            }
        }
    }
}
