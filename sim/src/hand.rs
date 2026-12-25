//! Die Hand des Bösen: nimmt bis zu acht Dinge auf und legt sie wieder ab. Wo etwas landet, entscheidet, was damit geschieht.
use crate::ai::*;
use crate::beute::*;
use crate::defs::*;
use crate::gemuet::*;
use crate::save::{Ar, Io};
use crate::wirtschaft::*;
use crate::{io_fields, world::*};

pub const HAND: usize = 8;

/// Ein Griff: Einheit oder Ware. Gold lässt sich nicht greifen, das ist Sache der Wühler.
#[derive(Clone, Copy, Default)]
pub struct Grip {
    pub unit: u32,
    pub drop: Drop,
}
impl Io for Grip {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; unit drop);
    }
}

// Was beim Ablegen geschieht. Texte dazu in web/texte.js (GRIFF_FOLGE), gleiche Nummern.
pub const V_NONE: u8 = 0;
pub const V_PUT: u8 = 1;
pub const V_TRAIN: u8 = 2;
pub const V_STUDY: u8 = 3;
pub const V_FORGE: u8 = 4;
pub const V_CRAFT: u8 = 5;
pub const V_SLEEP: u8 = 6;
pub const V_EAT: u8 = 7;
pub const V_PARTY: u8 = 8;
pub const V_RACK: u8 = 9;
pub const V_DISMISS: u8 = 11;
pub const V_JAIL: u8 = 20;
pub const V_TORTURE: u8 = 21;
pub const V_BUTCHER: u8 = 23;
pub const V_FREE: u8 = 24;
pub const V_LEAVE: u8 = 25;
/// Eigene Leute in die Schlachterei
pub const V_SLAY: u8 = 26;
pub const V_LAY: u8 = 30;
pub const V_STORE: u8 = 31;
pub const V_EQUIP: u8 = 33;
pub const V_FEED: u8 = 34;
// Ab hier geht es nicht
pub const V_FULL: u8 = 40;
pub const V_WRONG: u8 = 41;
pub const V_BROKEN: u8 = 42;
pub const V_CUT: u8 = 43;
/// So lange greift eine ausgezogene Kreatur nicht wieder zu
const BARE: u16 = 20 * 120;
/// So lange steht eine Kreatur nach dem Sturz aus der Hand benommen da
pub const DAZE: u16 = 60;
/// Geschlachtet wird nur in der Schlachterei
pub const V_KITCHEN: u8 = 44;
/// In der Tür steht jemand
pub const V_BLOCKED: u8 = 45;

fn captive(u: &Unit) -> bool {
    hero(u.kind) && u.hp > 0.0 && matches!(u.task, T_JAIL | T_BOUND | T_DOWN)
}

impl World {
    pub fn grab_unit(&mut self, id: u32) -> u32 {
        if self.hand.len() >= HAND || self.finale.n > 0 {
            return 0;
        }
        let n = self.n;
        let Some(k) = self.units.iter().position(|u| u.id == id && !u.held && u.hp > 0.0 && u.kind != LORD && (!hero(u.kind) || captive(u))) else { return 0 };
        let u = &mut self.units[k];
        let at = u.at(n);
        let spot = matches!(u.task, T_JAIL | T_BOUND);
        u.held = true;
        (u.vx, u.vz, u.kx, u.kz, u.act) = (0.0, 0.0, 0.0, 0.0, 0);
        if hero(u.kind) {
            if u.task != T_DOWN {
                u.task = T_JAIL;
            }
        } else if !u.fainted() {
            u.idle();
        }
        if spot && matches!(self.room[at], R_PRISON | R_TORTURE) {
            self.store[at] = 0;
            self.objs = true;
        }
        self.hand.push(Grip { unit: id, ..Default::default() });
        1
    }

    /// Einen Wühler von irgendwo greifen: erst die faulen, dann die mit der unwichtigsten Arbeit
    pub fn grab_worker(&mut self) -> u32 {
        let rank = |u: &Unit| match u.task {
            T_IDLE | T_WANDER => 0,
            T_WALL => 1,
            T_SERVE => 2,
            T_CLAIM => 3,
            T_HARVEST | T_PICK | T_LOOT => 4,
            T_DIG | T_FILL | T_STORE => 5,
            T_BUILD | T_COOK | T_SUPPLY | T_STOW | T_SELL => 6,
            _ => 7,
        } * 4 + (u.local > 0) as u32 * 3 + (u.carry > 0 || !u.pack.is_empty()) as u32;
        let id = self.units.iter().filter(|u| u.kind == WORKER && !u.held && u.hp > 0.0).min_by_key(|u| (rank(u), u.id)).map(|u| u.id);
        id.map_or(0, |id| self.grab_unit(id))
    }

    /// Ware oder Toten bei (x, z) aufheben
    pub fn grab_thing(&mut self, x: f32, z: f32) -> u32 {
        if self.hand.len() >= HAND {
            return 0;
        }
        let near = |a: f32, b: f32| (a - x).hypot(b - z);
        let drop = self.drops.iter().enumerate().map(|(k, d)| (near(d.x, d.z), k)).filter(|d| d.0 < 0.5).min_by(|a, b| a.0.total_cmp(&b.0));
        if let Some((_, k)) = drop {
            let drop = self.drops.remove(k);
            self.hand.push(Grip { drop, ..Default::default() });
            return 1;
        }
        let body = self.corpses.iter().enumerate().map(|(k, c)| (near(c.x, c.z), k)).filter(|c| c.0 < 0.5).min_by(|a, b| a.0.total_cmp(&b.0));
        if let Some((_, k)) = body {
            let c = self.corpses.remove(k);
            self.hand.push(Grip { drop: Drop { kind: G_BODY, n: c.kind as u16, ..Default::default() }, ..Default::default() });
            return 1;
        }
        0
    }

    /// Gerät im selben Raum, das noch frei ist: das Feld selbst oder ein Nachbar
    fn free_device(&self, t: usize) -> Option<usize> {
        let n = self.n;
        [t, t - 1, t + 1, t - n, t + n].into_iter().find(|&j| self.room[j] == self.room[t] && self.device(j) && self.store[j] == 0)
    }
    fn free_cell(&self, t: usize) -> Option<usize> {
        let id = self.room_id[t];
        (0..self.store.len()).filter(|&j| self.room[j] == R_PRISON && self.room_id[j] == id && self.store[j] == 0).min_by_key(|&j| (j % self.n).abs_diff(t % self.n) + (j / self.n).abs_diff(t / self.n))
    }
    /// Feld im selben Raum, auf dem noch Essen Platz hat: das eigene zuerst
    fn free_shelf(&self, t: usize) -> Option<usize> {
        let (id, r) = (self.room_id[t], self.room[t]);
        let cap = PANTRY_CAP;
        let room = |j: usize| {
            let (a, b) = split(self.store[j]);
            a + b < cap
        };
        (0..self.store.len()).filter(|&j| self.room[j] == r && self.room_id[j] == id && room(j)).min_by_key(|&j| (j % self.n).abs_diff(t % self.n) + (j / self.n).abs_diff(t / self.n))
    }
    fn free_jar(&self, t: usize) -> Option<usize> {
        (0..self.jar.len()).find(|&j| self.jar_place(j) && self.room_id[j] == self.room_id[t] && self.jar_room(j) > 0)
    }
    fn customer(&self, t: usize) -> Option<usize> {
        self.units.iter().position(|u| creature(u.kind) && !u.held && u.hp > 0.0 && u.at(self.n) == t)
    }

    /// Was geschieht, wenn das zuletzt Aufgenommene auf Feld t landet?
    pub fn verdict(&self, t: usize) -> u8 {
        let n = self.n;
        let Some(g) = self.hand.last() else { return V_NONE };
        if t < n || t >= n * n - n || t % n == 0 || t % n == n - 1 {
            return V_WRONG;
        }
        let (map, room, store) = (self.map[t], self.room[t], self.store[t]);
        let home = map == CLAIMED && self.dh[t] != u16::MAX;
        if g.unit > 0 {
            let Some(u) = self.units.iter().find(|u| u.id == g.unit) else { return V_WRONG };
            if hero(u.kind) {
                return match (map, room) {
                    (STAIRS, _) if u.task != T_DOWN => V_FREE,
                    _ if !home => if map == CLAIMED { V_CUT } else { V_WRONG },
                    (_, R_PRISON) => if self.free_cell(t).is_some() { V_JAIL } else { V_FULL },
                    (_, R_TORTURE) => if u.usage & BROKEN != 0 { V_BROKEN } else if self.free_device(t).is_some() { V_TORTURE } else { V_FULL },
                    (_, R_BUTCHER) => if self.free_shelf(t).is_some() { V_BUTCHER } else { V_FULL },
                    (_, R_PANTRY | R_TAVERN) => V_KITCHEN,
                    (_, R_NONE) => if u.task == T_DOWN { V_LEAVE } else { V_FREE },
                    _ => V_WRONG,
                };
            }
            if map == PORTAL && creature(u.kind) {
                return V_DISMISS;
            }
            if !home {
                return if map == CLAIMED { V_CUT } else { V_WRONG };
            }
            if room == R_BUTCHER {
                return if self.free_shelf(t).is_some() { V_SLAY } else { V_FULL };
            }
            if u.kind == WORKER {
                return V_PUT;
            }
            if u.fainted() {
                return if room == R_LAIR && (store == 0 || u.bed as usize == t) { V_SLEEP } else { V_PUT };
            }
            let smith = matches!(u.kind, ROSTKNECHT | SCHRAT);
            return match room {
                R_TRAIN if u.level < self.train_cap() && self.gold() > 5 => V_TRAIN,
                R_LIBRARY if matches!(u.kind, HEXER | HEXE) && self.research_open() => V_STUDY,
                R_SMITH if smith && self.forge_ready() && !(self.craft_ready() && self.parts < PARTS_MIN) => V_FORGE,
                R_SMITH if smith && self.craft_ready() => V_CRAFT,
                R_LAIR if store == 0 || u.bed as usize == t => V_SLEEP,
                R_FARM | R_PANTRY if store > 0 && u.hunger > 12.0 => V_EAT,
                R_TAVERN if self.bar[t] == crate::kneipe::B_GUEST && self.stock.meals > 0 && u.hunger > 12.0 => V_EAT,
                R_TAVERN if self.bar[t] == crate::kneipe::B_GUEST && u.purse > 0 => V_PARTY,
                R_TORTURE if self.device(t) && store == 0 => V_RACK,
                _ => V_PUT,
            };
        }
        let ground = matches!(map, CLAIMED | FLOOR);
        if !ground {
            return V_WRONG;
        }
        let who = self.customer(t);
        match g.drop.kind {
            G_ITEM => {
                let better = who.is_some_and(|k| g.drop.item.score() > weakest(self.units[k].gear.iter(), g.drop.item.slot));
                if better { V_EQUIP } else if (room == R_ARMORY && self.stock.rack.get(t).is_some_and(|&k| k < RACK_CAP)) || (self.dh[t] == 1 && self.stock.heart < HEART_RACK) { V_STORE } else { V_LAY }
            }
            G_WET | G_KRAUT => if room == R_DRY { if self.free_shelf(t).is_some() { V_STORE } else { V_FULL } } else if g.drop.kind == G_KRAUT && room == R_TAVERN && self.free_jar(t).is_some() { V_STORE } else { V_LAY },
            G_BODY => if room == R_COMPOST { if store & 255 < crate::kompost::BODIES { V_STORE } else { V_FULL } } else { V_LAY },
            G_DUNG => if self.barren(t) { V_STORE } else { V_LAY },
            _ => if who.is_some_and(|k| self.units[k].hunger > 8.0) { V_FEED } else if room == R_PANTRY || room == R_BUTCHER && g.drop.kind == G_MEAT { if self.free_shelf(t).is_some() { V_STORE } else { V_FULL } } else { V_LAY },
        }
    }

    /// Das zuletzt Aufgenommene ablegen. 0, wenn es dort nicht geht.
    pub fn release_hand(&mut self, x: f32, z: f32) -> u32 {
        let n = self.n;
        if x < 1.0 || z < 1.0 || x >= n as f32 - 1.0 || z >= n as f32 - 1.0 || self.finale.n > 0 {
            return 0;
        }
        let t = z as usize * n + x as usize;
        let v = self.verdict(t);
        if v == V_NONE || v >= V_FULL {
            self.event(E_REFUSE, x, z, v as f32);
            return 0;
        }
        let g = self.hand.pop().unwrap();
        let (cx, cz) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
        self.event(E_PUT, x, z, v as f32);
        if g.unit > 0 {
            let k = self.units.iter().position(|u| u.id == g.unit).unwrap();
            self.settle_unit(k, t, v);
            return 1;
        }
        let who = self.customer(t);
        match v {
            V_FEED => {
                let meat = matches!(g.drop.kind, G_MEAT | G_BODY);
                let u = &mut self.units[who.unwrap()];
                u.hunger = (u.hunger - if meat { 75.0 } else { 40.0 }).max(0.0);
                u.mood = (u.mood + if meat { RAW_MEAT } else { RAW_SHROOM * 0.5 }).clamp(1.0, 100.0);
                self.event(E_EAT, cx, cz, meat as u8 as f32);
                if meat {
                    self.satisfy(who.unwrap(), W_MEAT);
                }
            }
            V_EQUIP => {
                let k = who.unwrap();
                let mut u = std::mem::take(&mut self.units[k]);
                self.stash.push(Item { since: 0, worn: false, at: 0, ..g.drop.item });
                let last = self.stash.len() - 1;
                self.hand_out(&mut u, last);
                self.units[k] = u;
                self.event(E_EQUIP, cx, cz, self.units[k].kind as f32);
                self.satisfy(k, W_GEAR);
            }
            V_STORE => match g.drop.kind {
                G_ITEM => {
                    let rack = self.room[t] == R_ARMORY;
                    self.stash.push(Item { since: self.tick, worn: false, at: if rack { t as u16 } else { 0 }, ..g.drop.item });
                    if rack { self.stock.rack[t] += 1 } else { self.stock.heart += 1 }
                }
                G_KRAUT if self.room[t] == R_TAVERN => {
                    let j = self.free_jar(t).unwrap_or(t);
                    self.jar[j] += (g.drop.n as u8).min(self.jar_room(j)) * if g.drop.item.tier > 0 { 16 } else { 1 };
                }
                G_BODY => {
                    self.store[t] += 1;
                    self.stats.bodies += 1;
                }
                G_DUNG => {
                    self.store[t] += crate::kompost::LASTS << 8;
                    if g.drop.n > 1 {
                        self.drops.push(Drop { x, z, age: 0, n: g.drop.n - 1, ..g.drop });
                    }
                    self.event(E_MANURE, cx, cz, 0.0);
                }
                k => {
                    let t = self.free_shelf(t).unwrap_or(t);
                    let (a, b) = split(self.store[t]);
                    let put = g.drop.n.min(PANTRY_CAP - a - b);
                    self.store[t] += put * if matches!(k, G_SHROOM | G_WET) { 1 } else { 256 };
                    if g.drop.item.tier > 0 && matches!(k, G_WET | G_KRAUT) {
                        self.jar[t] += put as u8 * if k == G_WET { 1 } else { 16 };
                    }
                }
            },
            _ if g.drop.kind == G_BODY => self.corpses.push(Corpse { x, z, age: 0, kind: g.drop.n as u8 }),
            _ => self.drops.push(Drop { x, z, age: 0, dish: false, ..g.drop }),
        }
        self.objs = true;
        1
    }

    /// Zerlegen: Das Fleisch hängt danach an den Haken der Schlachterei
    pub fn carve(&mut self, t: usize, n: u16, x: f32, z: f32, kind: u8) {
        for _ in 0..n {
            let Some(j) = self.free_shelf(t) else { break };
            self.store[j] += 256;
        }
        self.event(E_SLAY, x, z, kind as f32);
        self.objs = true;
    }

    /// Ausziehen: Die Ausrüstung fällt zu Boden, Wühler bringen sie in die Waffenkammer. Eine Weile nimmt er sich nichts Neues.
    pub fn strip(&mut self, k: usize) {
        let u = &mut self.units[k];
        let (x, z, kind) = (u.x, u.z, u.kind);
        let gear = std::mem::take(&mut u.gear);
        let had = !gear.is_empty();
        u.bare = BARE;
        Self::dress(u, crate::beute::Perk::default());
        for (j, i) in gear.into_iter().enumerate() {
            let a = j as f32 * 2.4;
            self.drops.push(Drop { x: x + 0.3 * a.cos(), z: z + 0.3 * a.sin(), item: Item { since: 0, at: 0, worn: false, ..i }, ..Default::default() });
        }
        if had {
            self.event(E_STRIP, x, z, kind as f32);
        }
    }

    fn settle_unit(&mut self, k: usize, t: usize, v: u8) {
        let n = self.n;
        let mid = |t: usize| ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
        let to = match v {
            V_JAIL => self.free_cell(t).unwrap_or(t),
            V_TORTURE => self.free_device(t).unwrap_or(t),
            _ => t,
        };
        let u = &mut self.units[k];
        u.held = false;
        let left = u.timer;
        (u.x, u.z) = mid(to);
        (u.ox, u.oz, u.still, u.timer) = (u.ox * 0.5, u.oz * 0.5, 0, 0);
        let (id, kind, (x, z)) = (u.id, u.kind, mid(to));
        if hero(kind) {
            if v != V_LEAVE && u.task == T_DOWN {
                u.hp = u.hp.max(u.max_hp() * 0.4);
            }
            match v {
                V_JAIL => {
                    (u.task, u.usage) = (T_JAIL, u.usage & (BROKEN | RISEN));
                    self.event(E_JAILED, x, z, kind as f32);
                }
                V_TORTURE => {
                    let bit = USE_RACK;
                    (u.task, u.usage, u.dx, u.dz) = (T_BOUND, (u.usage & (BROKEN | RISEN)) | bit, 0.0, 1.0);
                    self.event(E_BOUND, x, z, kind as f32);
                }
                V_BUTCHER => {
                    self.units.remove(k);
                    self.stats.slain += 1;
                    self.stats.butchered += 1;
                    return self.carve(t, crate::ritual::CUTS, x, z, kind);
                }
                V_FREE => return self.set_free(id),
                _ => return,
            }
            self.store[to] = 1 + kind as u16;
            self.objs = true;
            return;
        }
        if u.fainted() && matches!(v, V_PUT | V_SLEEP) {
            // Bewusstlose bleiben liegen, außer im Bett
            if v == V_PUT {
                u.timer = left;
                return;
            }
            Self::tuck_in(u, t);
            u.bed = t as u16;
            self.store[t] = 1 + kind as u16;
            self.objs = true;
            self.stats.saved += 1;
            return self.event(E_SAVED, x, z, id as f32);
        }
        u.idle();
        if kind == WORKER {
            u.local = 20 * 20;
        }
        if matches!(v, V_SLAY | V_RACK) {
            self.strip(k);
        }
        let u = &mut self.units[k];
        if v == V_SLAY {
            self.units.remove(k);
            self.stats.lost += 1;
            self.betray(id, kind);
            return self.carve(t, match kind { WORKER => 1, DAEMON | SCHRAT | NACHTMAHR => 4, _ => 3 }, x, z, kind);
        }
        if v == V_DISMISS {
            let (px, pz) = [t + n, t + 1, t - 1, t - n].into_iter().find(|&j| walk(self.map[j])).map_or((x, z), mid);
            (u.x, u.z, u.leaving) = (px, pz, true);
            return;
        }
        // Wer Trotz genug angesammelt hat, lässt sich nicht einfach zur Arbeit tragen
        if (V_TRAIN..=V_CRAFT).contains(&v) && u.spite > DEFIANT && !matches!(v, V_TRAIN) {
            u.think = 30;
            return self.event(E_SULK, x, z, id as f32);
        }
        if kind != WORKER && !matches!(v, V_SLEEP | V_RACK) {
            // Der Sturz macht benommen
            self.units[k].daze = DAZE;
        }
        let u = &mut self.units[k];
        let task = match v {
            V_TRAIN => T_TRAIN,
            V_STUDY => T_STUDY,
            V_FORGE => T_FORGE,
            V_CRAFT => T_CRAFT,
            V_SLEEP => T_SLEEP,
            V_EAT => if self.room[t] == R_TAVERN { T_DINE } else { T_EAT },
            V_PARTY => T_PARTY,
            V_RACK => T_BOUND,
            _ => return,
        };
        (u.task, u.tile, u.think) = (task, t as u16, 30);
        if v == V_SLEEP {
            u.bed = t as u16;
        }
        if matches!(v, V_SLEEP | V_RACK) {
            self.store[t] = 1 + kind as u16;
            self.objs = true;
        }
        if v == V_RACK {
            self.event(E_BOUND, x, z, kind as f32);
        }
    }

    /// Respektschelle: tut weh, macht Beine und bringt Streithähne auseinander. Mächtige nehmen sie übel.
    pub fn slap(&mut self, id: u32) -> u32 {
        if self.slap_t > 0 || self.finale.n > 0 {
            return 0;
        }
        let Some(k) = self.units.iter().position(|u| u.id == id && !u.held && u.hp > 0.0 && u.kind != LORD && (!hero(u.kind) || captive(u))) else { return 0 };
        self.slap_t = 6;
        let a = (self.tick.wrapping_mul(37) % 628) as f32 / 100.0;
        let dice = rng(&mut self.rng) % 100;
        let u = &mut self.units[k];
        u.hp = (u.hp - u.max_hp() * 0.05).max((u.max_hp() * 0.05).min(u.hp));
        u.flash = 3;
        let (x, z) = (u.x, u.z);
        if hero(u.kind) {
            // Wer auf dem Gerät liegt, bricht ein bisschen schneller
            if u.task == T_BOUND && u.usage & USE_RACK != 0 {
                u.mood = (u.mood - 3.0).max(0.0);
            }
            self.event(E_SLAP, x, z, id as f32);
            return 1;
        }
        (u.kx, u.kz) = (a.cos() * 0.05, a.sin() * 0.05);
        if matches!(u.task, T_SLEEP | T_QUARREL | T_PARTY | T_IDLE | T_WANDER | T_RALLY) {
            u.idle();
        }
        let proud = u.level >= 7 || u.has(TR_VAIN);
        if creature(u.kind) && proud && dice < 30 + 4 * u.level as u32 && u.kind != DOMINA {
            u.spite = (u.spite + 9.0).min(100.0);
            u.mood = (u.mood - 9.0).max(1.0);
        } else {
            u.zeal = 20 * 30;
            u.spite = (u.spite - 16.0).max(0.0);
            u.mood = if u.kind == DOMINA { (u.mood + 7.0).min(100.0) } else { (u.mood - 3.0).max(1.0) };
        }
        self.event(E_SLAP, x, z, id as f32);
        1
    }
}
