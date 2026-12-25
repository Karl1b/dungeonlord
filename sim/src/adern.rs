//! Adern: Vom Herz aus durchziehen sie den beanspruchten Dungeon. Sie folgen den Wegen zum Herz,
//! werden zum Herz hin dicker und tragen den Abstand mit, damit die Anzeige Pulse nach außen schicken kann.
use crate::defs::*;
use crate::halle::hash;
use crate::nav::FAR;

/// Werte je Eckpunkt: Mitte (3), Seite (3), Aufwärts (3), Abstand zum Herz, Dicke, Querlage -1..1
pub const STRIDE: usize = 12;

/// Glattes Rauschen, damit benachbarte Stücke nahtlos aneinander passen
fn wave(x: f32, z: f32, s: f32) -> (f32, f32) {
    let v = |x: f32, z: f32| {
        let (ix, iz) = (x.floor(), z.floor());
        let (fx, fz) = (x - ix, z - iz);
        let h = |a: f32, b: f32| (hash((ix + a) as i32 as usize & 0xffff, (iz + b) as i32 as usize & 0xffff) % 1000) as f32 / 500.0 - 1.0;
        let (u, w) = (fx * fx * (3.0 - 2.0 * fx), fz * fz * (3.0 - 2.0 * fz));
        (h(0.0, 0.0) * (1.0 - u) + h(1.0, 0.0) * u) * (1.0 - w) + (h(0.0, 1.0) * (1.0 - u) + h(1.0, 1.0) * u) * w
    };
    (v(x * 1.7 + s, z * 1.7), v(x * 1.7 + 91.0, z * 1.7 + s))
}
pub fn width(d: f32) -> f32 {
    0.022 + 0.15 * (-d / 11.0).exp()
}

struct Path<'a> {
    out: &'a mut Vec<f32>,
}
impl Path<'_> {
    /// Schlauch entlang der Punkte. `up` zeigt von der Unterlage weg.
    fn tube(&mut self, p: &[[f32; 3]], up: &[[f32; 3]], d: &[f32], w: &[f32]) {
        let n = p.len();
        if n < 2 {
            return;
        }
        let ring: Vec<[f32; 11]> = (0..n)
            .map(|i| {
                let (a, b) = (p[i.saturating_sub(1)], p[(i + 1).min(n - 1)]);
                let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
                let u = up[i];
                let s = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
                let l = (s[0] * s[0] + s[1] * s[1] + s[2] * s[2]).sqrt().max(1e-4);
                [p[i][0], p[i][1], p[i][2], s[0] / l, s[1] / l, s[2] / l, u[0], u[1], u[2], d[i], w[i]]
            })
            .collect();
        for i in 0..n - 1 {
            for (l, r) in [(-1.0, 0.0), (0.0, 1.0)] {
                for (k, s) in [(i, l), (i, r), (i + 1, r), (i + 1, l)] {
                    self.out.extend(ring[k]);
                    self.out.push(s);
                }
            }
        }
    }
}

/// Netz samt Weg jedes Feldes zum Herz, damit sich ein Reiz entlang der Adern verfolgen lässt
#[derive(Default)]
pub struct Net {
    pub verts: Vec<f32>,
    /// Nächstes Feld Richtung Herz, 0 = keins
    pub next: Vec<u16>,
    /// Hier läuft eine Ader
    pub on: Vec<bool>,
}
impl Net {
    /// Färbt den Weg von Feld t bis ins Herz
    pub fn trace(&self, n: usize, map: &[u8], t: usize, want: &mut [u8]) {
        if self.on.len() != n * n {
            return;
        }
        // Die nächste Ader liegt höchstens zwei Felder entfernt
        let (x, y) = ((t % n) as i32, (t / n) as i32);
        let near = (-2..=2i32).flat_map(|b| (-2..=2i32).map(move |a| (a, b))).filter(|(a, b)| {
            let (p, q) = (x + a, y + b);
            p > 0 && q > 0 && p < n as i32 - 1 && q < n as i32 - 1 && self.on[q as usize * n + p as usize]
        }).min_by_key(|(a, b)| a * a + b * b);
        let Some((a, b)) = near else { return };
        let mut t = (y + b) as usize * n + (x + a) as usize;
        while want[t] == 0 {
            want[t] = 255;
            let p = self.next[t] as usize;
            if p == 0 || p == t {
                return;
            }
            t = p;
            if map[t] == HEART {
                // Über die Stufen bis zur Mitte
                let c = n / 2;
                let (mut x, mut y) = (t % n, t / n);
                loop {
                    want[y * n + x] = 255;
                    if (x, y) == (c, c) {
                        return;
                    }
                    if x.abs_diff(c) >= y.abs_diff(c) { x = if x < c { x + 1 } else { x - 1 } } else { y = if y < c { y + 1 } else { y - 1 } }
                }
            }
        }
    }
}

pub fn build(n: usize, map: &[u8], dh: &[u16], busy: &[bool]) -> Net {
    let own = |t: usize| (map[t] == CLAIMED || gate(map[t])) && dh[t] != FAR;
    let parent = |t: usize| {
        let mut best = t;
        for j in [t - 1, t + 1, t - n, t + n] {
            if (own(j) || map[j] == HEART) && (dh[j] < dh[best] || (dh[j] == dh[best] && best != t && hash(j % n, j / n) < hash(best % n, best / n))) {
                best = j;
            }
        }
        best
    };
    // Äste setzen, bis jedes Feld höchstens zwei Felder von einer Ader entfernt ist. Ferne Felder zuerst.
    let mut order: Vec<usize> = (n..n * n - n).filter(|&t| own(t)).collect();
    order.sort_by_key(|&t| (std::cmp::Reverse(dh[t]), t));
    let mut on = vec![false; n * n];
    let mut near = vec![false; n * n];
    for &leaf in &order {
        if near[leaf] {
            continue;
        }
        let mut t = leaf;
        loop {
            if on[t] || map[t] == HEART {
                break;
            }
            on[t] = true;
            let (x, y) = (t % n, t / n);
            for b in y.saturating_sub(2)..=(y + 2).min(n - 1) {
                for a in x.saturating_sub(2)..=(x + 2).min(n - 1) {
                    near[b * n + a] = true;
                }
            }
            let p = parent(t);
            if p == t {
                break;
            }
            t = p;
        }
    }
    let mut out = vec![];
    let mut path = Path { out: &mut out };
    let c = n as f32 / 2.0 + 0.5;
    let node = |t: usize, s: f32| {
        let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
        let (a, b) = wave(x, z, s);
        (x + a * 0.2, z + b * 0.2)
    };
    const SUB: usize = 6;
    // Hauptzufluss je Feld: gibt der Kurve ihre Richtung, Nebenäste münden darin ein
    let mut feed = vec![0usize; n * n];
    for &t in order.iter().filter(|&&t| on[t]) {
        let p = parent(t);
        if p != t && (feed[p] == 0 || hash(t % n, t / n) < hash(feed[p] % n, feed[p] / n)) {
            feed[p] = t;
        }
    }
    for t in n..n * n - n {
        if !on[t] {
            continue;
        }
        let p = parent(t);
        if p == t {
            continue;
        }
        let d = dh[t] as f32 + 2.0;
        // Nahe am Herz laufen mehrere Stränge nebeneinander
        let strands = 1 + (dh[t] < 18) as usize + (dh[t] < 9) as usize;
        let sub = if dh[t] < 18 { SUB } else { SUB / 2 };
        for s in 0..strands {
            let seed = s as f32 * 37.0;
            let (a, b) = (node(t, seed), node(p, seed));
            let dir = |t: usize| {
                let next = if map[t] == HEART { t } else { parent(t) };
                let (u, v) = (node(if feed[t] > 0 { feed[t] } else { t }, seed), node(next, seed));
                ((v.0 - u.0) * 0.5, (v.1 - u.1) * 0.5)
            };
            let (da, db) = (dir(t), dir(p));
            let mut pts = [[0.0f32; 3]; SUB + 1];
            let (mut ds, mut ws) = ([0.0; SUB + 1], [0.0; SUB + 1]);
            for i in 0..=sub {
                let f = i as f32 / sub as f32;
                let (f2, f3) = (f * f, f * f * f);
                let k = [2.0 * f3 - 3.0 * f2 + 1.0, f3 - 2.0 * f2 + f, 3.0 * f2 - 2.0 * f3, f3 - f2];
                let (x, z) = (a.0 * k[0] + da.0 * k[1] + b.0 * k[2] + db.0 * k[3], a.1 * k[0] + da.1 * k[1] + b.1 * k[2] + db.1 * k[3]);
                // Feine Windungen, an den Enden null, damit die Stücke anschließen
                let (wx, wz) = wave(x * 2.3, z * 2.3, seed + 11.0);
                let k = 16.0 * f2 * (1.0 - f) * (1.0 - f) * 0.16;
                pts[i] = [x + wx * k, 0.004, z + wz * k];
                ds[i] = d - f;
                ws[i] = width(d - f) * if s == 0 { 1.0 } else { 0.55 } * if feed[t] == 0 { 0.15 + 0.85 * f } else { 1.0 } * if busy[pts[i][2] as usize * n + pts[i][0] as usize] { 0.38 } else { 1.0 };
            }
            path.tube(&pts[..=sub], &[[0.0, 1.0, 0.0]; SUB + 1], &ds, &ws);
        }
        // Ausläufer kriechen die Wände hinauf
        if dh[t] < 40 && hash(t % n + 7, t / n) % 3 == 0 {
            for (j, dx, dz) in [(t - 1, -1.0f32, 0.0f32), (t + 1, 1.0, 0.0), (t - n, 0.0, -1.0), (t + n, 0.0, 1.0)] {
                if open(map[j]) {
                    continue;
                }
                let a = node(t, 0.0);
                let (ex, ez) = ((t % n) as f32 + 0.5 + dx * 0.492, (t / n) as f32 + 0.5 + dz * 0.492);
                let side = if dx != 0.0 { a.1 - ez } else { a.0 - ex } * 0.8;
                let (bx, bz) = if dx != 0.0 { (ex, ez + side) } else { (ex + side, ez) };
                let w0 = width(d) * 0.6;
                let floor: Vec<[f32; 3]> = (0..=3).map(|i| { let f = i as f32 / 3.0; [a.0 + (bx - a.0) * f, 0.004, a.1 + (bz - a.1) * f] }).collect();
                let ds: Vec<f32> = (0..=3).map(|i| d + i as f32 * 0.2).collect();
                path.tube(&floor, &[[0.0, 1.0, 0.0]; 4], &ds, &[w0; 4]);
                let tall = 0.45 + 0.65 * (-(dh[t] as f32) / 14.0).exp();
                let wall: Vec<[f32; 3]> = (0..=5)
                    .map(|i| {
                        let f = i as f32 / 5.0;
                        let k = wave(bx + bz, f * 2.0, 5.0).0 * 0.16 * f;
                        [bx + if dx == 0.0 { k } else { 0.0 }, f * tall, bz + if dx != 0.0 { k } else { 0.0 }]
                    })
                    .collect();
                let ds: Vec<f32> = (0..=5).map(|i| d + 0.6 + i as f32 * 0.2 * tall).collect();
                let ws: Vec<f32> = (0..=5).map(|i| w0 * (1.0 - i as f32 / 5.6)).collect();
                path.tube(&wall, &[[-dx, 0.0, -dz]; 6], &ds, &ws);
                break;
            }
        }
    }
    // Wurzeln am Altar: vom Rand über die Stufen hinauf zum Herz
    for i in 0..14 {
        let ang = (i as f32 + 0.5) / 14.0;
        // Quadratischer Umlauf ohne Winkelfunktionen: Punkt auf dem Rand eines Quadrats
        let (sx, sz) = {
            let q = ang * 4.0;
            let f = (q.fract() * 2.0 - 1.0) * 0.9;
            match q as u32 {
                0 => (f, 1.0),
                1 => (1.0, -f),
                2 => (-f, -1.0),
                _ => (-1.0, f),
            }
        };
        let mut pts = vec![];
        let (mut ds, mut ws, mut ups) = (vec![], vec![], vec![]);
        // Radius, Höhe, Lage an einer Stufenkante (dann zeigt der Schlauch schräg nach außen)
        const LINE: [(f32, f32, f32); 16] = [(2.95, 0.0, 0.0), (2.65, 0.0, 0.0), (2.4, 0.0, 0.8), (2.37, 0.12, 1.0), (2.31, 0.16, 0.3), (2.1, 0.16, 0.0), (1.95, 0.16, 0.8), (1.92, 0.28, 1.0), (1.86, 0.32, 0.3),
            (1.65, 0.32, 0.0), (1.5, 0.32, 0.8), (1.47, 0.44, 1.0), (1.41, 0.48, 0.3), (1.15, 0.48, 0.0), (0.85, 0.48, 0.0), (0.5, 0.48, 0.0)];
        for (r, y, tilt) in LINE {
            let f = (2.95 - r) / 2.45;
            let (wx, wz) = wave(sx * r * 1.5 + 40.0, sz * r * 1.5 + 40.0, i as f32);
            // Zur Mitte hin schmaler Fuß, vor dem Thron nach hinten gezogen
            pts.push([c + sx * r + if sx.abs() == 1.0 { 0.0 } else { wx * 0.2 }, y + 0.01, c + sz * r + if sx.abs() == 1.0 { wz * 0.2 } else { 0.0 } - (f - 0.65).max(0.0) * 1.4]);
            ds.push(2.6 - f * 1.6);
            ws.push(0.045 + 0.075 * f);
            let l = (1.0 + tilt * tilt).sqrt();
            ups.push(if sx.abs() == 1.0 { [sx * tilt / l, 1.0 / l, 0.0] } else { [0.0, 1.0 / l, sz * tilt / l] });
        }
        path.tube(&pts, &ups, &ds, &ws);
        let e = *pts.last().unwrap();
        let (dx, dz) = (c - e[0], c - 0.12 - e[2]);
        let l = (dx * dx + dz * dz).sqrt().max(0.01);
        let rise: Vec<[f32; 3]> = (0..=8)
            .map(|k| {
                let f = k as f32 / 8.0;
                let g = f * f * (3.0 - 2.0 * f);
                let (wx, wz) = wave(f * 3.0, i as f32, 3.0);
                [e[0] + dx * g + wx * 0.3 * f * (1.0 - f) * 4.0, e[1] + f * 1.66, e[2] + dz * g + wz * 0.3 * f * (1.0 - f) * 4.0]
            })
            .collect();
        let ds: Vec<f32> = (0..=8).map(|k| 1.0 - k as f32 / 8.0).collect();
        let ws: Vec<f32> = (0..=8).map(|k| 0.105 - 0.055 * k as f32 / 8.0).collect();
        path.tube(&rise, &[[-dx / l, 0.0, -dz / l]; 9], &ds, &ws);
    }
    let next = (0..n * n).map(|t| if on[t] { parent(t) as u16 } else { 0 }).collect();
    Net { verts: out, next, on }
}
