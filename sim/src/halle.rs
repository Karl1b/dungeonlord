//! Decken: Höhe und Bauart je Feld. Rein optisch, die Simulation bleibt zweidimensional.
//! Weite Räume werden hoch, die Wirkung des Raums bestimmt Bauart und Zuschlag.
use crate::defs::*;
use crate::mesh::WALL_H;
use crate::world::Room;

/// Bauart der Decke
pub const RAW: u8 = 0;
pub const WOOD: u8 = 1;
pub const VAULT: u8 = 2;
pub const GRAND: u8 = 3;

/// Neun Deckenhöhen je Feld (3 x 3 Punkte, zeilenweise) und Bauart.
#[derive(Clone, Copy, PartialEq)]
pub struct Top {
    pub h: [f32; 9],
    pub look: u8,
    /// Halbe Breite des größten Quadrats, in dem das Feld liegt. 1 = Gang.
    pub wide: u8,
}
impl Default for Top {
    fn default() -> Top {
        Top { h: [WALL_H; 9], look: RAW, wide: 0 }
    }
}

pub fn hash(x: usize, y: usize) -> u32 {
    let mut h = (x as u32).wrapping_mul(0x9E37_79B1) ^ (y as u32).wrapping_mul(0x85EB_CA77);
    h ^= h >> 15;
    h = h.wrapping_mul(0x2C1B_3C6D);
    h ^ (h >> 13)
}

pub fn compute(n: usize, map: &[u8], room: &[u8], room_id: &[u16], rooms: &[Room]) -> Vec<Top> {
    let free = |t: usize| open(map[t]) && !door(map[t]);
    // Abstand zur nächsten Wand in Feldern
    let mut d = vec![0u8; n * n];
    for t in n..n * n - n {
        if free(t) {
            d[t] = d[t - 1].min(d[t - n]).min(d[t - n - 1]).min(d[t - n + 1]).saturating_add(1);
        }
    }
    for t in (n..n * n - n).rev() {
        if free(t) {
            d[t] = d[t].min(d[t + 1].min(d[t + n]).min(d[t + n + 1]).min(d[t + n - 1]).saturating_add(1));
        }
    }
    let mut wide = vec![0u8; n * n];
    for t in n..n * n - n {
        let r = d[t] as usize;
        if r == 0 || [t - 1, t + 1, t - n, t + n].iter().any(|&j| d[j] > d[t] && d[j] > 1 && r > 1 && wide[j] as usize >= r) {
            continue;
        }
        for y in t / n + 1 - r..t / n + r {
            for x in t % n + 1 - r..t % n + r {
                let w = &mut wide[y * n + x];
                *w = (*w).max(r as u8);
            }
        }
    }
    let c = n / 2;
    let corner = |x: usize, y: usize| {
        let a = |x: usize, y: usize| d[y * n + x];
        a(x, y).min(a(x - 1, y)).min(a(x, y - 1)).min(a(x - 1, y - 1)) as f32
    };
    let mut out = vec![Top::default(); n * n];
    // Bauart und eigene Wunschhöhe je Feld
    let mut rise = vec![0.0f32; n * n];
    for t in n..n * n - n {
        if !open(map[t]) {
            continue;
        }
        let (x, y) = (t % n, t / n);
        let w = wide[t];
        let near_heart = x.abs_diff(c).max(y.abs_diff(c)) <= 8 && w >= 4;
        let (look, q) = match (map[t], room[t]) {
            (HEART, _) => (GRAND, 1.0),
            (CLAIMED, R_NONE) if near_heart => (GRAND, 1.0),
            (CLAIMED, R_NONE) => (if w < 2 { WOOD } else { VAULT }, 0.45),
            (DOOR | IRON | DOOR_SHUT | IRON_SHUT, _) => (WOOD, 0.0),
            (CLAIMED, _) => {
                let eff = rooms.get(room_id[t] as usize).map_or(0.8, |r| r.eff);
                (if near_heart || eff >= 1.05 { GRAND } else if eff >= 0.85 { VAULT } else { WOOD }, if near_heart { 1.0 } else { ((eff - 0.7) / 0.45).clamp(0.0, 1.0) })
            }
            _ => (RAW, 0.0),
        };
        (out[t].look, out[t].wide) = (look, w);
        rise[t] = if look == RAW { 0.0 } else { (w.min(6).max(1) - 1) as f32 * 0.42 * (0.7 + 0.5 * q) };
    }
    // Ein gemeinsames Höhenfeld über den Feldecken: Nachbarräume gehen ohne Stufe ineinander über
    let m = n + 1;
    let mut high = vec![f32::MAX; m * m];
    for y in 1..n {
        for x in 1..n {
            let e = corner(x, y);
            for t in [y * n + x, y * n + x - 1, (y - 1) * n + x, (y - 1) * n + x - 1] {
                if free(t) {
                    let up = match out[t].look {
                        RAW => if e > 0.0 { 0.38 * e.min(3.0) + (hash(x, y) % 100) as f32 * 0.0018 } else { 0.0 },
                        WOOD => rise[t],
                        _ => rise[t] + 0.17 * e.min(4.0),
                    };
                    let h = &mut high[y * m + x];
                    *h = h.min(WALL_H + up);
                }
            }
        }
    }
    // Ecken hängen zusammen, wenn an ihrer Verbindung ein offenes Feld liegt
    let right = |x: usize, y: usize| free(y * n + x) || free((y - 1) * n + x);
    let down = |x: usize, y: usize| free(y * n + x) || free(y * n + x - 1);
    // Zu niedrigen Gängen hin fällt das Gewölbe als Schräge ab
    const SLOPE: f32 = 0.55;
    for _ in 0..2 {
        for y in 1..n - 1 {
            for x in 1..n - 1 {
                let i = y * m + x;
                if right(x, y) {
                    high[i + 1] = high[i + 1].min(high[i] + SLOPE);
                }
                if down(x, y) {
                    high[i + m] = high[i + m].min(high[i] + SLOPE);
                }
            }
        }
        for y in (1..n - 1).rev() {
            for x in (1..n - 1).rev() {
                let i = y * m + x;
                if right(x, y) {
                    high[i] = high[i].min(high[i + 1] + SLOPE);
                }
                if down(x, y) {
                    high[i] = high[i].min(high[i + m] + SLOPE);
                }
            }
        }
    }
    // Knicke ausrunden
    for _ in 0..2 {
        let old = high.clone();
        for y in 1..n {
            for x in 1..n {
                let i = y * m + x;
                if old[i] == f32::MAX {
                    continue;
                }
                let (mut sum, mut k) = (0.0, 0.0);
                for (ok, j) in [(x < n - 1 && right(x, y), i + 1), (x > 1 && right(x - 1, y), i - 1), (y < n - 1 && down(x, y), i + m), (y > 1 && down(x, y - 1), i - m)] {
                    if ok {
                        sum += old[j];
                        k += 1.0;
                    }
                }
                if k > 0.0 {
                    high[i] = old[i] * 0.6 + sum / k * 0.4;
                }
            }
        }
    }
    let bow = |t: usize| -> (f32, f32) { match out[t].look { VAULT => (0.09, 0.17), GRAND => (0.13, 0.27), _ => (0.0, 0.0) } };
    let arcs: Vec<[f32; 5]> = (0..n * n)
        .map(|t| {
            if t < n || t >= n * n - n || !free(t) {
                return [0.0; 5];
            }
            // Kreuzgewölbe: Kantenmitten und Feldmitte liegen höher als die Ecken, gemeinsame Kanten gleich hoch
            let own = bow(t).0;
            let edge = |j: usize| if free(j) { own.min(bow(j).0) } else { own };
            [edge(t - n), edge(t - 1), bow(t).1, edge(t + 1), edge(t + n)]
        })
        .collect();
    for t in n..n * n - n {
        if !free(t) {
            continue;
        }
        let i = t / n * m + t % n;
        let (a, b, e, f) = (high[i], high[i + 1], high[i + m], high[i + m + 1]);
        let k = arcs[t];
        out[t].h = [a, (a + b) / 2.0 + k[0], b, (a + e) / 2.0 + k[1], (a + b + e + f) / 4.0 + k[2], (b + f) / 2.0 + k[3], e, (e + f) / 2.0 + k[4], f];
    }
    out
}
