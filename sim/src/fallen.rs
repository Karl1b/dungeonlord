//! Fallen: Platten lösen aus, wenn Helden darauftreten, Geschütze feuern in gerader Linie. Zerstörtes wird neu gekauft und aufgebaut.
use crate::arten::flies;
use crate::defs::*;
use crate::element::*;
use crate::kampf::*;
use crate::nav::*;
use crate::world::*;

/// Geschosse der Geschütze und der Klingenkünste, Nummern in Shot::kind
pub const S_BALL: u8 = 30;
pub const S_CANNON: u8 = 31;
pub const S_WAVE: u8 = 40;
pub const S_QUAKE: u8 = 41;

pub fn is_door(k: u8) -> bool {
    matches!(k, TR_DOOR | TR_IRON)
}
pub fn is_fence(k: u8) -> bool {
    matches!(k, TR_FENCE | TR_PALISADE)
}
pub fn plate(k: u8) -> bool {
    matches!(k, TR_SPIKE | TR_FIRE | TR_GLUE | TR_ICE)
}
pub fn turret(k: u8) -> bool {
    matches!(k, TR_BALL | TR_BOLT | TR_CANNON)
}
/// Umweg, den Helden für eine bekannte Falle in Kauf nehmen
pub fn dread(k: u8) -> u8 {
    match k { TR_SPIKE => 10, TR_FIRE => 16, TR_GLUE | TR_ICE => 7, TR_BALL | TR_BOLT | TR_CANNON => 8, _ => 0 }
}

impl World {
    /// Steht, geladen oder nicht. Weder Baustelle noch Trümmer.
    pub fn trap_stands(&self, t: usize) -> bool {
        self.trap[t] > 0 && self.trap_t[t] < WRECK
    }
    /// Fertig aufgebaut: Türen und Barrikaden werden zu eigenen Feldern
    pub fn finish_trap(&mut self, t: usize) {
        self.trap_t[t] = 0;
        match self.trap[t] {
            TR_DOOR => self.set_tile(t, DOOR),
            TR_IRON => self.set_tile(t, IRON),
            TR_FENCE => self.set_tile(t, FENCE),
            TR_PALISADE => self.set_tile(t, PALISADE),
            _ => (self.hp[t], self.objs) = (TRAP_HP, true),
        }
    }
    /// Fallen, Türen und Barrikaden richten sich langsam wieder auf
    pub fn mend(&mut self) {
        if self.tick % 10 != 0 {
            return;
        }
        for t in 0..self.trap.len() {
            if self.trap[t] > 0 && self.trap_t[t] < WRECK {
                let (cap, k) = if gate(self.map[t]) { (tile_hp(self.map[t]), 2) } else { (TRAP_HP, 1) };
                if self.hp[t] < cap {
                    self.hp[t] = (self.hp[t] + k).min(cap);
                }
            }
        }
    }
    /// Was die Falle diesem Helden antut, nach Abzug seines Schutzes
    fn bite(&mut self, u: &Unit) -> f32 {
        if u.ward_trap >= 0.5 {
            self.event(E_WARD, u.x, u.z, (u.ward_trap * 100.0).round());
        }
        1.0 - u.ward_trap
    }
    /// Trümmer zurücklassen. Sie werden von selbst neu gekauft, sobald alles dafür da ist.
    pub fn wreck(&mut self, t: usize) {
        self.trap_t[t] = WRECK;
        self.work[t] = 0;
        self.known[t] = 0;
        self.paths_old = true;
        self.objs = true;
    }
    /// Zerstörte Fallen und Türen neu bezahlen. Der Preis fällt jedes Mal voll an.
    pub fn rebuy(&mut self) {
        if self.tick % 20 != 0 {
            return;
        }
        let n = self.n;
        for t in 0..self.trap.len() {
            if self.trap[t] == 0 || self.trap_t[t] != WRECK {
                continue;
            }
            let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
            // Solange dort gekämpft wird, wartet der Aufbau
            if self.units.iter().any(|u| u.threat() && (u.x - x).abs().max((u.z - z).abs()) < 5.0) {
                continue;
            }
            let (gold, parts) = TRAP_COST[self.trap[t] as usize];
            if self.parts < parts || !self.spend(gold) {
                self.notice(7, E_LACK, x, z);
                continue;
            }
            self.parts -= parts;
            self.trap_t[t] = UNBUILT;
            self.objs = true;
            self.event(E_REBUY, x, z, self.trap[t] as f32);
        }
    }

    pub fn spring_traps(&mut self, us: &mut [Unit]) {
        let n = self.n;
        for t in self.trap_t.iter_mut().filter(|t| **t < WRECK) {
            *t = t.saturating_sub(1);
        }
        if !us.iter().any(|u| u.foe()) {
            return;
        }
        for i in 1..us.len() {
            if !us[i].foe() || flies(us[i].kind) {
                continue;
            }
            let t = us[i].at(n);
            let k = self.trap[t];
            if !plate(k) || self.trap_t[t] != 0 {
                continue;
            }
            self.trap_t[t] = TRAP_WAIT[k as usize];
            // Wer die Falle kennt, tritt vorsichtiger auf
            let wise = self.known[t] > 0 && us[i].level >= 3;
            self.learn_trap(t);
            let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
            self.event(E_TRAP, x, z, k as f32);
            let near = |o: &Unit, r: f32| (o.x - x).abs().max((o.z - z).abs()) < r;
            match k {
                TR_SPIKE => {
                    let k = self.bite(&us[i]);
                    self.hurt(us, i, if wise { 22.0 } else { 42.0 } * k, 0);
                }
                TR_GLUE => {
                    for j in 1..us.len() {
                        if us[j].foe() && !flies(us[j].kind) && near(&us[j], 1.0) {
                            let k = self.bite(&us[j]);
                            us[j].slow = us[j].slow.max((130.0 * k) as u16);
                        }
                    }
                }
                TR_ICE => {
                    // Das Eis unterscheidet nicht zwischen Freund und Feind, nur der Schaden trifft allein Helden
                    for j in 0..us.len() {
                        if self.zappable(&us[j]) && !flies(us[j].kind) && near(&us[j], 1.7) && clear_line(n, &self.map, x, z, us[j].x, us[j].z, 0.0) {
                            let k = if hero(us[j].kind) { self.bite(&us[j]) } else { 1.0 };
                            us[j].slow = us[j].slow.max((if us[j].kind == LORD { 60.0 } else { 130.0 } * k) as u16);
                            us[j].chill = us[j].chill.max((130.0 * k) as u16);
                            if hero(us[j].kind) {
                                self.sear(us, j, 14.0 * k, 0, ICE);
                            }
                        }
                    }
                }
                _ => {
                    for j in 1..us.len() {
                        if us[j].foe() && near(&us[j], 1.6) && clear_line(n, &self.map, x, z, us[j].x, us[j].z, 0.0) {
                            let k = self.bite(&us[j]);
                            self.sear(us, j, 30.0 * k, 0, FIRE);
                        }
                    }
                }
            }
        }
        for t in 0..self.trap.len() {
            if turret(self.trap[t]) && self.trap_t[t] == 0 {
                self.fire_turret(us, t);
            }
        }
    }

    fn fire_turret(&mut self, us: &mut [Unit], t: usize) {
        let n = self.n;
        let k = self.trap[t];
        let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
        let sees = |me: &World, o: &Unit| clear_line(n, &me.map, x, z, o.x, o.z, 0.0);
        if k == TR_BOLT {
            let first = (1..us.len()).filter(|&j| us[j].foe() && (us[j].x - x).hypot(us[j].z - z) < 3.6 && sees(self, &us[j])).min_by(|&a, &b| (us[a].x - x).hypot(us[a].z - z).total_cmp(&(us[b].x - x).hypot(us[b].z - z)));
            let Some(mut j) = first else { return };
            self.trap_t[t] = TRAP_WAIT[k as usize];
            self.learn_trap(t);
            self.event(E_TRAP, x, z, k as f32);
            // Kette über bis zu fünf Helden, jeder Sprung etwas schwächer
            let (mut px, mut pz, mut dmg) = (x, z, 34.0);
            let mut hit: Vec<u32> = vec![];
            for _ in 0..5 {
                let (tx, tz) = (us[j].x, us[j].z);
                self.event(E_ARC, px, pz, pack_spot(tx, tz) + if hit.is_empty() { 0.5 } else { 0.0 });
                hit.push(us[j].id);
                let k = self.bite(&us[j]);
                let d = dmg * us[j].weak(BOLT) * k;
                self.hurt(us, j, d, 0);
                us[j].shock = 10;
                if k > 0.5 && us[j].hp > 0.0 && !crate::arten::heavy(us[j].kind) && us[j].id != self.nemesis {
                    us[j].begin(C_STAGGER, 10);
                }
                dmg *= 0.8;
                (px, pz) = (tx, tz);
                let next = (1..us.len()).filter(|&m| us[m].foe() && !hit.contains(&us[m].id) && (us[m].x - px).hypot(us[m].z - pz) < 2.2 && clear_line(n, &self.map, px, pz, us[m].x, us[m].z, 0.0)).min_by(|&a, &b| (us[a].x - px).hypot(us[a].z - pz).total_cmp(&(us[b].x - px).hypot(us[b].z - pz)));
                match next { Some(m) => j = m, None => break }
            }
            return;
        }
        // Kanonen drehen sich selbst in eine der vier Richtungen
        let range = if k == TR_BALL { 7.0 } else { 9.0 };
        let mut best: Option<(f32, usize)> = None;
        for o in us.iter().filter(|o| o.foe()) {
            let (ex, ez) = (o.x - x, o.z - z);
            let (d, off, dir) = if ex.abs() > ez.abs() { (ex.abs(), ez.abs(), if ex > 0.0 { 1 } else { 3 }) } else { (ez.abs(), ex.abs(), if ez > 0.0 { 2 } else { 0 }) };
            if d < range && d > 0.5 && off < 0.45 && best.is_none_or(|b| d < b.0) && sees(self, o) {
                best = Some((d, dir));
            }
        }
        let Some((_, dir)) = best else { return };
        let (dx, dz) = [(0.0, -1.0), (1.0, 0.0), (0.0, 1.0), (-1.0, 0.0)][dir];
        self.trap_t[t] = TRAP_WAIT[k as usize];
        self.learn_trap(t);
        self.event(E_TRAP, x, z, k as f32 + 10.0 * dir as f32);
        let (kind, v, dmg) = if k == TR_BALL { (S_BALL, 0.36, 40.0) } else { (S_CANNON, 0.75, 58.0) };
        self.shots.push(Shot { x: x + dx * 0.3, z: z + dz * 0.3, dx: dx * v, dz: dz * v, dmg, life: (range / v) as u16 + 1, kind, ..Default::default() });
    }

    /// Große Geschosse: Feuerball, Kanonenkugel, Klingenwelle. false, wenn es verbraucht ist.
    pub fn fly_big(&mut self, us: &mut [Unit], s: &mut Shot) -> bool {
        let n = self.n;
        let l = s.dx.hypot(s.dz).max(1e-3);
        let (ux, uz) = (s.dx / l, s.dz / l);
        for _ in 0..4 {
            s.x += s.dx * 0.25;
            s.z += s.dz * 0.25;
            let m = self.map[s.z as usize * n + s.x as usize];
            if !open(m) || door(m) || s.life == 0 {
                match s.kind {
                    S_BALL => self.burst_ball(us, s),
                    S_CANNON => self.event(E_SMASH, s.x - ux * 0.2, s.z - uz * 0.2, 100.0),
                    _ => {}
                }
                return false;
            }
            for j in 1..us.len() {
                if !us[j].foe() || us[j].fling > 0 || s.seen.contains(&us[j].id) {
                    continue;
                }
                let (ex, ez) = (us[j].x - s.x, us[j].z - s.z);
                // Wellen sind breit und flach, Kugeln rund
                let (along, side) = ((ex * ux + ez * uz).abs(), (ex * uz - ez * ux).abs());
                let near = match s.kind { S_BALL => along.hypot(side) < 0.22, S_CANNON => along < 0.24 && side < 0.36, S_WAVE => along < 0.2 && side < 0.55, _ => along < 0.24 && side < 0.4 };
                if !near {
                    continue;
                }
                if s.kind == S_BALL {
                    self.burst_ball(us, s);
                    return false;
                }
                if let Some(p) = s.seen.iter().position(|&q| q == 0) {
                    s.seen[p] = us[j].id;
                }
                if s.kind == S_CANNON {
                    self.event(E_IMPACT, us[j].x, us[j].z, 3.0);
                    us[j].hold = 2;
                    let k = self.bite(&us[j]);
                    self.hurt(us, j, s.dmg * k, s.owner);
                    if self.finale.n > 0 {
                        return false;
                    }
                    if us[j].hp > 0.0 && k > 0.5 {
                        let mut u = std::mem::take(&mut us[j]);
                        self.hurl(&mut u, ux, uz);
                        us[j] = u;
                    }
                    continue;
                }
                let hit = self.strike(us, j, s.dmg, if s.kind == S_QUAKE { 90.0 } else { 46.0 }, None, (s.x - ux, s.z - uz), s.owner);
                if self.finale.n > 0 {
                    return false;
                }
                if hit && us[j].hp > 0.0 {
                    (us[j].kx, us[j].kz) = (ux * 0.12, uz * 0.12);
                    self.sear(us, j, s.dmg * s.pow, s.owner, s.el);
                    if s.kind == S_QUAKE && !crate::arten::heavy(us[j].kind) && us[j].id != self.nemesis && us[j].hp > 0.0 && self.finale.n == 0 {
                        us[j].begin(C_DOWN, 30);
                    }
                }
            }
        }
        true
    }
    fn burst_ball(&mut self, us: &mut [Unit], s: &Shot) {
        let (x, z) = (s.x - s.dx * 0.3, s.z - s.dz * 0.3);
        self.event(E_BOOM, x, z, 0.0);
        for j in 1..us.len() {
            let q = (us[j].x - x).hypot(us[j].z - z);
            if us[j].foe() && q < 1.05 {
                let w = if s.owner == 0 { self.bite(&us[j]) } else { 1.0 };
                self.sear(us, j, s.dmg * w * if q < 0.4 { 1.0 } else { 0.6 }, s.owner, FIRE);
                if us[j].hp > 0.0 {
                    let k = 0.1 / q.max(0.1);
                    (us[j].kx, us[j].kz) = ((us[j].x - x) * k, (us[j].z - z) * k);
                }
            }
        }
    }
}
