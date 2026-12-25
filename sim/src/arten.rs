//! Eigenheiten der Arten: Furcht, Fluch, Segen, Blutrausch, Schildwall, Auferstehung, dazu Mut und Umsicht der Helden.
use crate::ai::*;
use crate::defs::*;
use crate::nav::*;
use crate::world::*;

/// Dieser Wert in `Unit::fear` heißt: Er hat genug und kommt nicht wieder
pub const ROUTED: u16 = u16::MAX;
/// Fliegt über Fallen und Wasser hinweg
pub fn flies(k: u8) -> bool {
    matches!(k, ANGEL | ARCHANGEL)
}
/// Fällt nicht um, wenn er getroffen wird
pub fn heavy(k: u8) -> bool {
    matches!(k, PALADIN | ROSTKNECHT | RITTER | DUNKELRITTER | ARCHANGEL)
}
/// Kennt keine Furcht
pub fn brave(u: &Unit) -> bool {
    u.bless > 0 || matches!(u.kind, PALADIN | PRIEST | ANGEL | ARCHANGEL | UNICORN)
}
/// Was aus einem Übergelaufenen wird
pub fn turncoat(k: u8) -> u8 {
    match k {
        ANGEL | ARCHANGEL => DAEMON,
        UNICORN => NACHTMAHR,
        PRIEST => HEXER,
        HEALER | MAGE => HEXE,
        RITTER | PALADIN => DUNKELRITTER,
        THIEF | ARCHER => SCHURKE,
        KNIGHT | SOLDIER => ORK,
        _ => ZELLENGEIST,
    }
}
fn far(a: &Unit, b: &Unit) -> f32 {
    (a.x - b.x).hypot(a.z - b.z)
}

impl World {
    /// Mehrweg, den Helden für eine bekannte Falle in Kauf nehmen
    pub fn wary(&self) -> Vec<u8> {
        (0..self.n * self.n).map(|t| if self.known[t] > 0 { crate::fallen::dread(self.trap[t]) } else { 0 }).collect()
    }
    pub fn learn_trap(&mut self, t: usize) {
        if self.known[t] == 0 {
            self.known[t] = 1;
            self.paths_old = true;
        }
    }
    pub fn frighten(&mut self, u: &mut Unit, time: u16) {
        if u.fear > 0 || !u.foe() || brave(u) || u.id == self.nemesis || self.finale.n > 0 {
            return;
        }
        u.fear = time;
        u.act = 0;
        u.idle();
        self.event(E_FEAR, u.x, u.z, u.kind as f32);
    }

    /// Einmal je Tick nach allen Einheiten
    pub fn customs(&mut self) {
        let n = self.n;
        for u in self.units.iter_mut() {
            if u.fear != ROUTED {
                u.fear = u.fear.saturating_sub(1);
            }
            u.hex = u.hex.saturating_sub(1);
            u.bless = u.bless.saturating_sub(1);
            u.spell = u.spell.saturating_sub(1);
            if u.fury > 0 {
                u.fury -= 1;
                if u.fury == 0 {
                    u.rush &= !2;
                }
            }
        }
        if self.tick % 5 == 0 {
            self.look_ahead();
        }
        if self.tick % 10 != 0 {
            return;
        }
        let mut us = std::mem::take(&mut self.units);
        // Trupps, von denen nur noch wenige stehen
        let beaten: Vec<u32> = self.bands.iter().filter(|b| b.size >= 3 && us.iter().filter(|u| u.threat() && u.band == b.no).count() as u32 * 20 + b.rear.len() as u32 * 20 <= b.size * 9).map(|b| b.no).collect();
        for i in 1..us.len() {
            if us[i].hp <= 0.0 || us[i].held {
                continue;
            }
            match us[i].kind {
                SOLDIER => {
                    // Schildwall: Schulter an Schulter deckt es sich besser
                    let k = us.iter().filter(|o| o.kind == SOLDIER && o.id != us[i].id && o.threat() && far(o, &us[i]) < 1.1).count();
                    us[i].pals = k.min(3) as u8;
                }
                NACHTMAHR => {
                    for j in 1..us.len() {
                        if us[j].foe() && us[j].level <= us[i].level + 1 && far(&us[i], &us[j]) < 1.8 && rng(&mut us[j].rng) % 100 < 7 {
                            let mut v = std::mem::take(&mut us[j]);
                            self.frighten(&mut v, 60);
                            us[j] = v;
                        }
                    }
                }
                HEXE if us[i].spell == 0 && !matches!(us[i].task, T_SLEEP | T_BOUND | T_FAINT) => {
                    // Flickt nebenbei zusammen, wer in ihrer Nähe blutet
                    let hurt = (1..us.len()).filter(|&j| creature(us[j].kind) && us[j].hp > 0.0 && !us[j].fainted() && us[j].hp < us[j].max_hp() * 0.7 && far(&us[i], &us[j]) < 4.0).min_by(|&a, &b| us[a].hp.total_cmp(&us[b].hp));
                    if let Some(j) = hurt {
                        us[i].spell = 120;
                        us[j].hp = (us[j].hp + 14.0 * level_factor(us[i].level)).min(us[j].max_hp());
                        self.event(E_HEAL, us[j].x, us[j].z, 1.0);
                    }
                }
                DAEMON if us[i].task == T_FIGHT => {
                    // Wer neben ihm steht, brennt
                    let (id, dmg) = (us[i].id, 3.2 * level_factor(us[i].level));
                    for j in 1..us.len() {
                        if us[j].foe() && far(&us[i], &us[j]) < 0.85 {
                            self.sear(&mut us, j, dmg, id, crate::element::FIRE);
                        }
                    }
                }
                PRIEST if us[i].spell == 0 && us[i].threat() => {
                    let pals: Vec<usize> = (1..us.len()).filter(|&j| us[j].threat() && far(&us[i], &us[j]) < 3.6).collect();
                    let foes = us.iter().any(|o| !hero(o.kind) && o.kind != LORD && o.hp > 0.0 && far(o, &us[i]) < 7.0) || self.lord.state == EGO;
                    if foes && pals.len() > 1 {
                        us[i].spell = 260;
                        for j in pals {
                            us[j].bless = 180;
                            if us[j].fear != ROUTED {
                                us[j].fear = 0;
                            }
                        }
                        self.event(E_BLESS, us[i].x, us[i].z, 0.0);
                    }
                }
                // Das Einhorn nimmt Gefährten in der Nähe Angst und Fluch
                UNICORN if us[i].threat() => {
                    let (x, z) = (us[i].x, us[i].z);
                    us[i].hp = (us[i].hp + 0.4).min(us[i].max_hp());
                    for o in us.iter_mut().filter(|o| o.threat() && (o.x - x).hypot(o.z - z) < 3.0) {
                        (o.fear, o.hex) = (0, 0);
                    }
                }
                ANGEL if us[i].threat() => us[i].hp = (us[i].hp + 0.7).min(us[i].max_hp()),
                ARCHANGEL if us[i].threat() && us[i].spell == 0 => {
                    // Ruft einen Gefallenen zurück, jeden höchstens einmal
                    let j = (1..us.len()).find(|&j| us[j].task == T_DOWN && us[j].hp > 0.0 && us[j].usage & RISEN == 0 && far(&us[i], &us[j]) < 5.0);
                    if let Some(j) = j {
                        us[i].spell = 400;
                        let v = &mut us[j];
                        v.usage |= RISEN;
                        v.hp = v.max_hp() * 0.5;
                        v.fear = 0;
                        v.idle();
                        self.stats.caught = self.stats.caught.saturating_sub(1);
                        self.event(E_RISE, us[j].x, us[j].z, us[j].kind as f32);
                    }
                }
                _ => {}
            }
            // Mut: Wer schwer verletzt ist und fast allein dasteht, will nach Hause
            let u = &us[i];
            if u.threat() && beaten.contains(&u.band) && u.fear == 0 && u.hp < u.max_hp() * 0.4 && !brave(u) && u.kind != RITTER && u.pals == 0 && u.id != self.nemesis && !self.leads(u.id) && u.usage & AVENGER == 0 && rng(&mut us[i].rng) % 100 < 30 {
                let u = &mut us[i];
                u.fear = ROUTED;
                u.act = 0;
                u.idle();
                self.event(E_ROUT, u.x, u.z, u.kind as f32);
            }
        }
        self.units = us;
        let _ = n;
    }

    /// Helden achten auf den Weg vor sich. Erfahrene und Langfinger sehen Fallen eher.
    fn look_ahead(&mut self) {
        let n = self.n;
        let mut found = vec![];
        for u in self.units.iter_mut().filter(|u| u.threat() && !flies(u.kind) && matches!(u.task, T_MARCH | T_STEAL | T_ESCAPE)) {
            let eye = match u.kind { THIEF => 60, DIGGER => 35, SOLDIER | ARCHER => 14, _ => 6 } + 3 * u.level as u32;
            for d in [1.0f32, 2.0] {
                let (x, z) = (u.x + u.dx * d, u.z + u.dz * d);
                if x < 1.0 || z < 1.0 || x >= n as f32 - 1.0 || z >= n as f32 - 1.0 {
                    continue;
                }
                let t = z as usize * n + x as usize;
                if self.trap[t] > 0 && !gate(self.map[t]) && self.trap_t[t] < WRECK && self.known[t] == 0 && rng(&mut u.rng) % 100 < eye {
                    found.push(t);
                }
            }
        }
        found.into_iter().for_each(|t| self.learn_trap(t));
    }

    /// Langfinger und Stollenbrecher entschärfen eine Falle, die sie kennen. Kräftige mit Erfahrung schlagen sie kurz und klein. true, solange daran gearbeitet wird.
    pub fn tinker(&mut self, u: &mut Unit, t: usize) -> bool {
        let brute = u.level >= 3 && u.id % 2 == 0 && matches!(u.kind, KNIGHT | SOLDIER | PALADIN | RITTER);
        if !(brute || matches!(u.kind, THIEF | DIGGER)) || self.known[t] == 0 || gate(self.map[t]) || !self.trap_stands(t) {
            return false;
        }
        let (x, z) = ((t % self.n) as f32 + 0.5, (t / self.n) as f32 + 0.5);
        let l = (x - u.x).hypot(z - u.z).max(0.05);
        (u.dx, u.dz) = ((x - u.x) / l, (z - u.z) / l);
        if l > 0.95 {
            return false;
        }
        u.anim = if brute { A_HIT } else { A_WORK };
        u.still = 0;
        // Was sie heute nicht schaffen, richtet sich bis morgen wieder auf
        if self.hp[t] == 0 {
            self.hp[t] = TRAP_HP;
        }
        self.hp[t] = self.hp[t].saturating_sub(if brute { 3 } else { 5 });
        if self.hp[t] == 0 {
            self.wreck(t);
            self.event(E_DISARM, x, z, self.trap[t] as f32);
        }
        true
    }

    /// Soll dieser Held auf seine Leute warten? Niemand rennt allein vor, Schützen und Heiler schon gar nicht.
    pub fn lagging(&self, us: &[Unit], i: usize) -> bool {
        let u = &us[i];
        let me = self.hh[u.at(self.n)];
        if u.kind == THIEF || u.rank == crate::erzaehler::MOB || self.bands.iter().any(|b| b.no == u.band && b.size > 12) || u.wait > 140 || me == FAR || me < 8 {
            return false;
        }
        let soft = def(u.kind).range > 2.0;
        us.iter().any(|o| {
            o.id != u.id && o.band == u.band && o.threat() && o.kind != THIEF && matches!(o.task, T_MARCH | T_HEAL) && far(u, o) < 13.0 && {
                let h = self.hh[o.at(self.n)];
                h != FAR && (h > me + 5 || (soft && def(o.kind).range < 2.0 && h >= me && o.wait < 140))
            }
        })
    }

    /// Einrichtung, an der man nicht vorbeikommt: Mitte und Radius. Plätze wie setObjects in web/main.js.
    pub fn furniture(&self, t: usize) -> Option<(f32, f32, f32)> {
        let n = self.n;
        let (x, y) = (t % n, t / n);
        let (odd, quad) = ((x + y) % 2 == 1, (x + 2 * y) % 4 == 0);
        let (dx, dz, r) = match self.room[t] {
            R_TRAIN if odd => (0.0, -0.06, 0.2),
            R_LIBRARY if odd => (0.0, 0.09, 0.15),
            R_SMITH if odd => (0.0, 0.0, 0.17),
            R_BUTCHER if odd => (0.0, 0.0, 0.24),
            R_BUTCHER if quad => (0.0, -0.1, 0.16),
            R_SMITH if quad => (0.0, -0.08, 0.3),
            R_ARMORY => (0.0, -0.15, 0.17),
            R_PANTRY => (0.0, -0.17, 0.2),
            R_TAVERN if self.bar[t] & 15 > crate::kneipe::B_PASS => {
                // Der Tresen steht an der Kante zum Schankraum
                let (dx, dz) = [(0.0, 0.32), (0.0, -0.32), (0.32, 0.0), (-0.32, 0.0)][(self.bar[t] >> 4) as usize];
                (dx, dz, 0.24)
            }
            R_TAVERN if odd && self.bar[t] < 2 && (self.bar[t] == 0 || self.counter(t).is_none()) => (0.0, 0.0, 0.25),
            R_COMPOST => (0.0, 0.0, 0.3),
            R_TORTURE if odd => (0.0, 0.0, 0.2),
            R_TORTURE if quad => (0.0, 0.0, 0.13),
            _ => return None,
        };
        Some((x as f32 + 0.5 + dx, y as f32 + 0.5 + dz, r))
    }
    /// Schiebt den Lord aus Möbeln heraus
    pub fn bump(&self, u: &mut Unit) {
        let n = self.n;
        let at = u.at(n);
        for t in [at - n - 1, at - n, at - n + 1, at - 1, at, at + 1, at + n - 1, at + n, at + n + 1] {
            let Some((x, z, r)) = self.furniture(t) else { continue };
            let (ex, ez) = (u.x - x, u.z - z);
            let (l, m) = (ex.hypot(ez), r + 0.07);
            if l < m {
                let k = if l > 1e-3 { (m - l) / l } else { return };
                slide(n, &self.map, &mut u.x, &mut u.z, (ex * k).clamp(-0.12, 0.12), (ez * k).clamp(-0.12, 0.12), 0.07, true);
            }
        }
    }
}
