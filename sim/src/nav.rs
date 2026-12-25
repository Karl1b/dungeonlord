//! Wegfindung: Breitensuche je Einheit und Distanzfelder zum Herz.
use crate::defs::*;
use std::cell::RefCell;

pub const FAR: u16 = u16::MAX;

#[derive(Default)]
struct Scratch {
    stamp: Vec<u32>,
    from: Vec<u16>,
    dist: Vec<u16>,
    queue: Vec<u16>,
    gen: u32,
}
thread_local! { static SCRATCH: RefCell<Scratch> = RefCell::new(Scratch::default()); }

/// Sucht das begehbare Feld mit kleinstem Weg plus Aufschlag. `f` liefert den Aufschlag oder None.
/// Der Weg steht rückwärts in der Liste, der nächste Schritt ist das letzte Element.
pub fn nearest(n: usize, map: &[u8], start: usize, limit: u16, f: impl FnMut(usize, u16) -> Option<u16>) -> Option<(usize, Vec<u16>)> {
    search(n, map, start, limit, true, f)
}
/// Wie `nearest`; mit `doors = false` gelten Türen und Barrikaden als versperrt.
pub fn search(n: usize, map: &[u8], start: usize, limit: u16, doors: bool, mut f: impl FnMut(usize, u16) -> Option<u16>) -> Option<(usize, Vec<u16>)> {
    SCRATCH.with(|s| {
        let s = &mut *s.borrow_mut();
        if s.stamp.len() != n * n || s.gen == u32::MAX {
            *s = Scratch { stamp: vec![0; n * n], from: vec![0; n * n], dist: vec![0; n * n], queue: Vec::with_capacity(n * n), gen: 0 };
        }
        s.gen += 1;
        s.queue.clear();
        s.queue.push(start as u16);
        s.stamp[start] = s.gen;
        s.dist[start] = 0;
        let (mut head, mut best, mut score) = (0, None, u32::MAX);
        while head < s.queue.len() {
            let i = s.queue[head] as usize;
            head += 1;
            let d = s.dist[i];
            if d as u32 >= score || d > limit {
                break;
            }
            if let Some(p) = f(i, d) {
                if d as u32 + (p as u32) < score {
                    score = d as u32 + p as u32;
                    best = Some(i);
                }
            }
            for j in [i - 1, i + 1, i - n, i + n] {
                if s.stamp[j] != s.gen && walk(map[j]) && (doors || !gate(map[j])) {
                    s.stamp[j] = s.gen;
                    s.dist[j] = d + 1;
                    s.from[j] = i as u16;
                    s.queue.push(j as u16);
                }
            }
        }
        best.map(|goal| {
            let mut path = Vec::with_capacity(s.dist[goal] as usize);
            let mut i = goal;
            while i != start {
                path.push(i as u16);
                i = s.from[i] as usize;
            }
            (goal, path)
        })
    })
}

/// Entfernung aller begehbaren Felder zum Herz. `block` gilt als zugeschüttet.
pub fn heart_field(n: usize, map: &[u8], block: Option<usize>, dist: &mut Vec<u16>) {
    dist.clear();
    dist.resize(n * n, FAR);
    let mut q: Vec<u16> = (0..n * n).filter(|&i| map[i] == HEART).map(|i| i as u16).collect();
    q.iter().for_each(|&i| dist[i as usize] = 0);
    let mut head = 0;
    while head < q.len() {
        let i = q[head] as usize;
        head += 1;
        for j in [i - 1, i + 1, i - n, i + n] {
            if dist[j] == FAR && walk(map[j]) && Some(j) != block {
                dist[j] = dist[i] + 1;
                q.push(j as u16);
            }
        }
    }
}

const MAX_STEP: usize = 41;
pub fn dig_cost(t: u8) -> usize {
    match t {
        ROCK | LAVA | PORTAL => 0,
        EARTH => 10,
        GOLD | GEM => 16,
        WALL => MAX_STEP - 1,
        DOOR | DOOR_SHUT => 14,
        IRON | IRON_SHUT => 30,
        FENCE => 16,
        PALISADE => 32,
        _ => 1,
    }
}

/// Entfernung zum Herz für Helden (Dijkstra mit Eimern). Mit `dig` auch quer durch Erde und Wände. `extra`: Aufschlag je Feld, darf leer sein.
pub fn hero_field(n: usize, map: &[u8], dig: bool, extra: &[u8], dist: &mut Vec<u16>) {
    let dig_cost = |t: u8| if dig || !diggable(t) { dig_cost(t) } else { 0 };
    dist.clear();
    dist.resize(n * n, FAR);
    let mut buckets: Vec<Vec<u16>> = vec![vec![]; MAX_STEP];
    for i in 0..n * n {
        if map[i] == HEART {
            dist[i] = 0;
            buckets[0].push(i as u16);
        }
    }
    let (mut cur, mut empty) = (0usize, 0);
    while empty <= MAX_STEP {
        let mut b = std::mem::take(&mut buckets[cur % MAX_STEP]);
        empty = if b.is_empty() { empty + 1 } else { 0 };
        for &i in &b {
            let i = i as usize;
            if dist[i] as usize != cur {
                continue;
            }
            // Kosten entstehen beim Betreten von i aus Richtung j
            let c = if map[i] == HEART { 1 } else { dig_cost(map[i]) + if map[i] == CLAIMED { extra.get(i).copied().unwrap_or(0) as usize } else { 0 } };
            for j in [i.wrapping_sub(1), i + 1, i.wrapping_sub(n), i + n] {
                if j < n * n && dig_cost(map[j]) > 0 && map[j] != HEART && cur + c < dist[j] as usize {
                    dist[j] = (cur + c) as u16;
                    buckets[(cur + c) % MAX_STEP].push(j as u16);
                }
            }
        }
        b.clear();
        cur += 1;
    }
}

#[inline]
pub fn blocked(n: usize, map: &[u8], x: f32, z: f32, r: f32, doors: bool) -> bool {
    let at = |x: f32, z: f32| {
        let t = map[z as usize * n + x as usize];
        !walk(t) || (!doors && gate(t))
    };
    at(x - r, z - r) || at(x + r, z - r) || at(x - r, z + r) || at(x + r, z + r)
}

pub fn slide(n: usize, map: &[u8], x: &mut f32, z: &mut f32, vx: f32, vz: f32, r: f32, doors: bool) {
    if !blocked(n, map, *x + vx, *z, r, doors) {
        *x += vx;
    }
    if !blocked(n, map, *x, *z + vz, r, doors) {
        *z += vz;
    }
}

/// Freie gerade Strecke ohne Türen für eine Einheit mit Radius r (r = 0: Sichtlinie).
pub fn clear_line(n: usize, map: &[u8], x: f32, z: f32, tx: f32, tz: f32, r: f32) -> bool {
    let (dx, dz) = (tx - x, tz - z);
    let steps = ((dx * dx + dz * dz).sqrt() * 5.0) as i32 + 1;
    (1..=steps).all(|k| {
        let t = k as f32 / steps as f32;
        let (px, pz) = (x + dx * t, z + dz * t);
        if r > 0.0 {
            !blocked(n, map, px, pz, r, false)
        } else {
            let t = map[pz as usize * n + px as usize];
            open(t) && !door(t)
        }
    })
}

/// Steht zwischen zwei Orten eine Barrikade?
pub fn fenced(n: usize, map: &[u8], x: f32, z: f32, tx: f32, tz: f32) -> bool {
    let k = ((tx - x).hypot(tz - z) * 5.0) as i32 + 1;
    (0..=k).any(|i| {
        let t = i as f32 / k as f32;
        fence(map[(z + (tz - z) * t) as usize * n + (x + (tx - x) * t) as usize])
    })
}
