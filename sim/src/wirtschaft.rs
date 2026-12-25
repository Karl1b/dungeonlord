//! Warenwege: Pilze und Fleisch in die Speisekammer, gekocht in die Wirtschaft, Ausrüstung aus der Schmiede in die Waffenkammer.
//! Alles liegt oder wird getragen, nichts springt von Ort zu Ort.
use crate::ai::*;
use crate::beute::*;
use crate::defs::*;
use crate::nav::*;
use crate::save::{Ar, Io};
use crate::{io_fields, world::*};

// Art eines Gegenstands am Boden oder in den Händen eines Wühlers
pub const G_ITEM: u8 = 0;
pub const G_SHROOM: u8 = 1;
pub const G_MEAT: u8 = 2;
pub const G_BODY: u8 = 3;
/// Edelsteine, Güte steht in item.tier
/// Kraut, frisch geschnitten und getrocknet
pub const G_WET: u8 = 5;
pub const G_KRAUT: u8 = 6;
/// Dünger aus dem Kompost, Krug auf dem Tablett der Bedienung
pub const G_DUNG: u8 = 7;
pub const G_MUG: u8 = 8;

pub const PANTRY_CAP: u16 = 6;
/// Portionen je Feld hinter dem Tresen
pub const MEAL_CAP: u16 = 12;
pub const RACK_CAP: u8 = 4;
/// So viele Stücke passen ohne Waffenkammer an den Fuß des Herzens
pub const HEART_RACK: u32 = 14;
/// Nahrung am Boden verdirbt nach dieser Zeit
pub const ROT: u16 = 20 * 90;
/// Ein paar Bauteile sind immer zuerst dran, sonst wird nie eine Tür fertig
pub const PARTS_MIN: f32 = 6.0;
pub const FORGE_COST: [u32; 6] = [0, 40, 110, 220, 380, 600];
/// Schmiedeauftrag: 0 = was die Truppe braucht, 1 bis 9 = Platzart + 1, 255 = kalt
pub const FORGE_OFF: u8 = 255;

#[derive(Clone, Copy, Default)]
pub struct Drop {
    pub x: f32,
    pub z: f32,
    pub item: Item,
    pub kind: u8,
    /// Menge, bei Toten die Art der Einheit
    pub n: u16,
    pub age: u16,
    /// Unterwegs in die Küche statt ins Lager
    pub dish: bool,
}
impl Io for Drop {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; x z item kind n age dish);
    }
}

/// Vorrat, alle paar Ticks gezählt. Zwei Nahrungsarten je Feld: unteres Byte Pilze, oberes Fleisch.
#[derive(Clone, Default)]
pub struct Stock {
    pub shrooms: u32,
    pub meat: u32,
    pub meals: u32,
    /// Portionen Heldenfleisch, die auf dem Tisch stehen
    pub roast: u32,
    pub pantry_free: u32,
    /// Freie Haken in der Schlachterei
    pub hooks: u32,
    pub rack: Vec<u8>,
    pub heart: u32,
    pub rack_free: u32,
    pub want_meal: bool,
    /// Gefangene, die umziehen müssen: Feld, Kennung, Ziel
    pub leads: Vec<(usize, u32, usize)>,
    /// Dieser Wühler kümmert sich immer zuerst um Gefangene, auch wenn nur wenige übrig sind
    pub usher: u32,
    /// Foltergeräte, auf denen jemand liegt
    pub racks: Vec<usize>,
    /// Was der Truppe fehlt, je Schmiedestufe
    pub need: [Option<u8>; 6],
    /// Bedienung in der Wirtschaft und offene Bestellungen: Feld, Gast
    pub waiters: Vec<u32>,
    pub orders: Vec<(usize, u32)>,
    /// Kraut: getrocknet auf den Leinen, freie Leinen, in der Wirtschaft, freie Dosen
    pub dry: u32,
    pub dry_free: u32,
    pub jars: u32,
    pub jar_free: u32,
    /// Am Eingang der Helden kann gerade verkauft werden
    pub market: bool,
    /// Wühler, die gerade trainieren
    pub drill: u32,
    /// Sold der ganzen Truppe am nächsten Zahltag
    pub payroll: u32,
    /// Platz im Kompost und Beete, die Dünger brauchen
    pub heap: u32,
    pub barren: u32,
    /// Es gibt Kraut, aber keinen Weg nach draußen
    pub stuck: bool,
}
pub fn split(s: u16) -> (u16, u16) {
    (s & 255, s >> 8)
}

impl World {
    pub fn count_stock(&mut self) {
        let mut s = std::mem::take(&mut self.stock);
        s.rack.clear();
        s.rack.resize(self.n * self.n, 0);
        s.heart = 0;
        for i in self.stash.iter().filter(|i| !i.worn) {
            if i.at == 0 { s.heart += 1 } else { s.rack[i.at as usize] += 1 }
        }
        (s.roast, s.hooks) = (0, 0);
        (s.shrooms, s.meat, s.meals, s.pantry_free, s.rack_free) = (0, 0, 0, 0, HEART_RACK.saturating_sub(s.heart));
        (s.heap, s.barren) = (0, 0);
        if [R_PANTRY, R_TAVERN, R_ARMORY, R_BUTCHER, R_COMPOST, R_GROW].iter().any(|&r| self.room_tiles[r as usize] > 0) {
            for t in 0..self.n * self.n {
                let (a, b) = split(self.store[t]);
                match self.room[t] {
                    R_PANTRY => {
                        s.shrooms += a as u32;
                        s.meat += b as u32;
                        s.pantry_free += PANTRY_CAP.saturating_sub(a + b) as u32;
                    }
                    R_BUTCHER => {
                        s.meat += b as u32;
                        s.hooks += PANTRY_CAP.saturating_sub(a + b) as u32;
                    }
                    R_COMPOST => s.heap += crate::kompost::BODIES.saturating_sub(a) as u32,
                    R_GROW => s.barren += (b == 0) as u32,
                    R_TAVERN if self.bar_store(t) => {
                        s.meals += (a + b) as u32;
                        s.roast += b as u32;
                    }
                    R_ARMORY => s.rack_free += RACK_CAP.saturating_sub(s.rack[t]) as u32,
                    _ => {}
                }
            }
        }
        let crew = self.units.iter().filter(|u| creature(u.kind) && !u.fainted()).count() as u32;
        let cooks = self.units.iter().filter(|u| u.pack.first().is_some_and(|p| p.dish)).count() as u32;
        let seats = self.room_tiles[R_TAVERN as usize];
        s.want_meal = seats > 0 && s.shrooms + s.meat > 0 && s.meals + cooks * 2 < (crew + 6).min(30) && cooks < 1 + seats / 12;
        s.need = [None; 6];
        if self.room_tiles[R_SMITH as usize] > 0 {
            (1..=4).for_each(|k| s.need[k] = self.demand(k as u8));
        }
        let (mut leads, mut racks) = (std::mem::take(&mut s.leads), std::mem::take(&mut s.racks));
        self.plan_leads(&mut leads, &mut racks, s.hooks);
        (s.leads, s.racks) = (leads, racks);
        let mut crew = Stock { waiters: std::mem::take(&mut s.waiters), orders: std::mem::take(&mut s.orders), ..Default::default() };
        self.staff(&mut crew);
        (s.waiters, s.orders) = (crew.waiters, crew.orders);
        self.count_kraut(&mut s);
        s.payroll = self.units.iter().filter(|u| creature(u.kind)).map(|u| def(u.kind).wage * (3 + u.level as u32) / 4).sum();
        s.drill = self.units.iter().filter(|u| u.kind == WORKER && u.task == T_TRAIN).count() as u32;
        s.usher = self.units.iter().filter(|u| u.kind == WORKER && u.hp > 0.0 && u.pack.is_empty()).map(|u| u.id).min().unwrap_or(0);
        self.stock = s;
    }

    /// Wohin mit dieser Ware?
    pub fn bring(&self, at: usize, d: &Drop) -> Option<(u8, usize, Vec<u16>)> {
        let n = self.n;
        let total = |t: usize| { let (a, b) = split(self.store[t]); a + b };
        let go = |task: u8, w: Option<(usize, Vec<u16>)>| w.map(|(t, p)| (task, t, p));
        if d.age == crate::kneipe::TRAY {
            // Der Gast ist weg, zurück an den Tresen
            return go(T_STOW, nearest(n, &self.map, at, FAR, |t, _| (self.bar[t] == crate::kneipe::B_GUEST && self.counter(t).is_some_and(|c| self.bar_store(c))).then_some(0)));
        }
        match (d.kind, d.dish) {
            (G_BODY, _) => go(T_STOW, self.bring_body(at)),
            (G_DUNG, _) => go(T_STOW, self.bring_dung(at)),
            (G_ITEM, _) => go(T_STOW, nearest(n, &self.map, at, FAR, |t, _| {
                if self.room[t] == R_ARMORY && self.stock.rack.get(t).is_some_and(|&k| k < RACK_CAP) {
                    Some(0)
                } else {
                    // Das Herz nimmt nur, solange es keine freie Waffenkammer gibt
                    (self.dh[t] == 1 && self.stock.heart < HEART_RACK).then_some(200)
                }
            })),
            (G_WET | G_KRAUT, _) => self.bring_kraut(at, d.kind == G_WET),
            (_, true) => {
                // Fleisch auf den Grill, Pilze in den Kessel, notfalls dorthin, wo Platz ist
                let best = if d.kind == G_MEAT { crate::kneipe::B_GRILL } else { crate::kneipe::B_KETTLE };
                let spot = nearest(n, &self.map, at, FAR, |t, _| (self.bar_store(t) && total(t) + 2 <= MEAL_CAP && self.claims[t] <= 2).then(|| if self.bar[t] & 15 == best { 0 } else { 14 }));
                go(T_COOK, spot.and_then(|(t, _)| self.behind_bar(at, t)))
            }
            _ => go(T_STOW, nearest(n, &self.map, at, FAR, |t, _| (self.room[t] == R_PANTRY && total(t) < PANTRY_CAP).then_some(0))),
        }
    }
    /// Lohnt es sich, das aufzuheben?
    pub fn storable(&self, kind: u8) -> bool {
        match kind {
            G_ITEM => self.stock.rack_free > 0,
            G_BODY => self.stock.heap > 0,
            G_DUNG => self.stock.barren > 0,
            G_WET => self.stock.dry_free > 0,
            G_KRAUT => self.kraut_out() || self.stock.dry_free > 0,
            _ => self.stock.pantry_free > 0,
        }
    }
    pub fn lay_down(&mut self, u: &mut Unit) {
        for mut d in u.pack.drain(..) {
            (d.x, d.z, d.age, d.dish) = (u.x, u.z, 0, false);
            if d.kind == G_MUG {
                continue;
            }
            if d.kind == G_BODY {
                self.corpses.push(Corpse { x: u.x, z: u.z, age: 0, kind: d.n as u8 });
            } else {
                self.drops.push(d);
            }
        }
    }

    /// Arbeiten der Wühler rund um Waren. true, wenn die Aufgabe hierher gehört.
    pub fn haul_goods(&mut self, us: &mut [Unit], i: usize) -> bool {
        let n = self.n;
        let u = &mut us[i];
        let (t, at) = (u.tile as usize, u.at(n));
        match u.task {
            T_LOOT => {
                let on = |x: f32, z: f32| z as usize * n + x as usize == at;
                if !u.pack.is_empty() {
                } else if let Some(k) = self.drops.iter().position(|d| on(d.x, d.z) && self.storable(d.kind)) {
                    u.pack.push(self.drops.remove(k));
                } else if let Some(k) = self.corpses.iter().position(|c| on(c.x, c.z) && self.storable(G_BODY)) {
                    let c = self.corpses.remove(k);
                    u.pack.push(Drop { kind: G_BODY, n: c.kind as u16, ..Default::default() });
                }
                u.idle();
            }
            T_HARVEST => {
                u.anim = A_WORK;
                u.timer += 1;
                let ripe = match self.room[t] { R_FARM => 2, R_GROW => crate::kraut::RIPE, _ => u16::MAX };
                let growing = if self.room[t] == R_GROW { self.store[t] & 255 } else { self.store[t] };
                if at != t || growing < ripe {
                    u.idle();
                } else if u.timer > 14 {
                    if self.room[t] == R_GROW {
                        // Gedüngte Beete liefern Premium, eine Portion reicht für zwei Ernten
                        let dung = self.store[t] >> 8;
                        u.pack.push(Drop { kind: G_WET, n: crate::kraut::CROP, item: Item { tier: (dung > 0) as u8, ..Default::default() }, ..Default::default() });
                        self.store[t] = dung.saturating_sub(1) << 8;
                        self.stats.grown += crate::kraut::CROP as u32;
                        self.stats.grown_p += if dung > 0 { crate::kraut::CROP as u32 } else { 0 };
                    } else {
                        u.pack.push(Drop { kind: G_SHROOM, n: self.store[t], ..Default::default() });
                        self.store[t] = 0;
                    }
                    self.objs = true;
                    u.idle();
                }
            }
            T_SUPPLY if self.room[t] == R_DRY => {
                let b = split(self.store[t]).1;
                if at == t && b > 0 && u.pack.is_empty() && self.kraut_out() {
                    // Sortenrein tragen, das gute zuerst
                    let fine = (self.jar[t] >> 4) as u16;
                    let k = if fine > 0 { fine } else { b }.min(crate::kraut::BALE);
                    self.store[t] -= k * 256;
                    if fine > 0 {
                        self.jar[t] -= k as u8 * 16;
                    }
                    u.pack.push(Drop { kind: G_KRAUT, n: k, item: Item { tier: (fine > 0) as u8, ..Default::default() }, ..Default::default() });
                    self.objs = true;
                }
                u.idle();
            }
            T_SUPPLY if self.room[t] == R_COMPOST => {
                let b = split(self.store[t]).1;
                if at == t && b > 0 && u.pack.is_empty() {
                    let k = b.min(3);
                    self.store[t] -= k * 256;
                    u.pack.push(Drop { kind: G_DUNG, n: k, ..Default::default() });
                    self.objs = true;
                }
                u.idle();
            }
            T_SELL => {
                let mut w = std::mem::take(u);
                self.sell_kraut(&mut w);
                us[i] = w;
            }
            T_SUPPLY => {
                let (a, b) = split(self.store[t]);
                if at == t && matches!(self.room[t], R_PANTRY | R_BUTCHER) && a + b > 0 && u.pack.is_empty() && self.stock.want_meal {
                    // Erst neu zählen, bevor der nächste Koch losläuft
                    self.stock.want_meal = false;
                    // Fleisch zuerst, das hebt die Laune
                    let (kind, k) = if b > 0 { (G_MEAT, 1) } else { (G_SHROOM, a.min(2)) };
                    self.store[t] -= if kind == G_MEAT { 256 } else { k };
                    u.pack.push(Drop { kind, n: k, dish: true, ..Default::default() });
                    self.objs = true;
                }
                u.idle();
            }
            T_STOW => {
                let Some(d) = u.pack.first().copied() else { u.idle(); return true };
                let (a, b) = split(self.store[t]);
                let mut rest = 0;
                let ok = if d.age == crate::kneipe::TRAY {
                    // Zurück ins Regal
                    if let Some(c) = self.counter(at).filter(|&c| self.bar_store(c)) {
                        match d.kind {
                            G_KRAUT => if let Some(j) = (0..self.jar.len()).find(|&j| self.jar_place(j) && self.room_id[j] == self.room_id[c] && self.jar_room(j) > 0) {
                                self.jar[j] += if d.item.tier > 0 { 16 } else { 1 };
                            },
                            G_MEAT => self.store[c] += 256,
                            _ => {}
                        }
                    }
                    true
                } else if d.kind == G_DUNG {
                    let ok = self.barren(t);
                    if ok {
                        self.store[t] += crate::kompost::LASTS << 8;
                        rest = d.n - 1;
                        self.event(E_MANURE, u.x, u.z, 0.0);
                    }
                    ok
                } else if d.kind == G_BODY {
                    let ok = self.room[t] == R_COMPOST && a < crate::kompost::BODIES;
                    if ok {
                        self.store[t] += 1;
                        self.stats.bodies += 1;
                    }
                    ok
                } else if d.kind == G_ITEM {
                    let rack = self.room[t] == R_ARMORY && self.stock.rack[t] < RACK_CAP;
                    if rack || (self.dh[at] == 1 && self.stock.heart < HEART_RACK) {
                        self.stash.push(Item { since: self.tick * (d.age != u16::MAX) as u32, worn: false, at: if rack { t as u16 } else { 0 }, ..d.item });
                        if rack { self.stock.rack[t] += 1 } else { self.stock.heart += 1 }
                        if d.age != u16::MAX {
                            self.event(E_ITEM, u.x, u.z, (d.item.rarity as u32 * 256 + d.item.slot as u32 * 16 + d.item.tier as u32) as f32);
                        }
                        true
                    } else {
                        false
                    }
                } else if d.kind == G_KRAUT && self.jar_place(t) && self.jar_room(t) > 0 {
                    let put = d.n.min(self.jar_room(t) as u16);
                    self.jar[t] += put as u8 * if d.item.tier > 0 { 16 } else { 1 };
                    rest = d.n - put;
                    true
                } else if matches!(d.kind, G_WET | G_KRAUT) {
                    let ok = self.room[t] == R_DRY && a + b < crate::kraut::DRY_CAP;
                    if ok {
                        let put = d.n.min(crate::kraut::DRY_CAP - a - b);
                        self.store[t] += put * if d.kind == G_WET { 1 } else { 256 };
                        if d.item.tier > 0 {
                            self.jar[t] += put as u8 * if d.kind == G_WET { 1 } else { 16 };
                        }
                        rest = d.n - put;
                    }
                    ok
                } else if (self.room[t] == R_PANTRY || self.room[t] == R_BUTCHER && d.kind == G_MEAT) && a + b < PANTRY_CAP {
                    let free = PANTRY_CAP - a - b;
                    let put = d.n.min(free);
                    self.store[t] += put * if d.kind == G_MEAT { 256 } else { 1 };
                    rest = d.n - put;
                    true
                } else {
                    false
                };
                if ok {
                    self.objs = true;
                    u.pack.clear();
                    if rest > 0 {
                        u.pack.push(Drop { n: rest, ..d });
                    }
                    self.event(E_STOW, u.x, u.z, d.kind as f32);
                } else {
                    let u = &mut us[i];
                    let mut w = std::mem::take(u);
                    if self.bring(at, &d).is_none() {
                        self.lay_down(&mut w);
                    }
                    us[i] = w;
                }
                us[i].idle();
            }
            T_COOK => {
                let (a, b) = split(self.store[t]);
                if at != t || !self.bar_store(t) || a + b + 2 > MEAL_CAP || u.pack.is_empty() {
                    let mut w = std::mem::take(u);
                    self.lay_down(&mut w);
                    w.idle();
                    us[i] = w;
                    return true;
                }
                u.anim = A_WORK;
                u.timer += 1;
                if u.timer > 70 {
                    let meat = u.pack[0].kind == G_MEAT;
                    u.pack.clear();
                    self.store[t] += if meat { 512 } else { 2 };
                    self.objs = true;
                    self.event(E_COOK, u.x, u.z, meat as u8 as f32);
                    u.idle();
                }
            }
            _ => return false,
        }
        true
    }

    /// Welche Platzart der Truppe am meisten fehlt. Nur außerhalb des Ticks aufrufen, darin ist die Einheitenliste ausgeliehen.
    pub fn demand(&self, tier: u8) -> Option<u8> {
        let fresh = tier as f32;
        let mut need = [0i32; SLOTS];
        for u in self.units.iter().filter(|u| creature(u.kind)) {
            for s in 0..SLOTS as u8 {
                need[s as usize] += (fresh - weakest(u.gear.iter(), s) > 0.45) as i32;
            }
        }
        for i in self.stash.iter().filter(|i| !i.worn && i.tier >= tier) {
            need[i.slot as usize] -= 1;
        }
        for d in self.drops.iter().chain(self.units.iter().flat_map(|u| u.pack.iter())).filter(|d| d.kind == G_ITEM) {
            need[d.item.slot as usize] -= 1;
        }
        // Waffen, Rüstung und Schilde zuerst
        const FIRST: [i32; SLOTS] = [6, 3, 5, 0, 4, 1, 1, 1, 0];
        (0..SLOTS).filter(|&s| need[s] > 0).max_by_key(|&s| (need[s] * 2 + FIRST[s], std::cmp::Reverse(s))).map(|s| s as u8)
    }
    /// Hebel an der Schmiede, gleiche Ecke wie am Gefängnis
    pub fn smith_lever(&self, t: usize) -> bool {
        self.room[t] == R_SMITH && self.room[t - 1] != R_SMITH && self.room[t - self.n] != R_SMITH
    }
    pub fn forge_ready(&self) -> bool {
        !self.forge_off && self.drops.iter().filter(|d| d.kind == G_ITEM).count() < 8 && (self.forge_tier > 0 || self.gold() >= self.forge_price(1) && self.stock.need[1].is_some())
    }
    /// Bauteile auf Vorrat, wenn die Truppe versorgt ist
    pub fn craft_ready(&self) -> bool {
        !self.forge_off && self.parts < self.parts_cap()
    }
    /// So viel muss in der Kasse sein, damit danach reichlich übrig bleibt
    pub fn forge_price(&self, tier: u8) -> u32 {
        FORGE_COST[tier as usize] * 5 + 250
    }
    /// Ein Tick Arbeit am Amboss. false, wenn es nichts zu tun gibt.
    pub fn hammer(&mut self, u: &Unit, eff: f32) -> bool {
        if self.forge_off {
            return false;
        }
        if self.forge_tier == 0 {
            let tier = 1 + (u.level >= 3) as u8 + (u.level >= 6) as u8 + (eff >= 1.05) as u8;
            // Reicht das Gold nicht, wird es eben schlichter
            let gold = self.gold();
            let Some(tier) = (1..=tier).rev().find(|&k| gold >= self.forge_price(k)) else { return false };
            let slot = self.stock.need[tier as usize];
            let Some(slot) = slot else { return false };
            self.spend(FORGE_COST[tier as usize]);
            (self.forge_tier, self.forge_slot, self.forge) = (tier, slot, 0.0);
        }
        self.forge += if u.kind == ROSTKNECHT { 0.0036 } else { 0.002 } * eff * level_factor(u.level) / (0.6 + 0.4 * self.forge_tier as f32);
        if self.forge >= 1.0 {
            let mut r = self.rng;
            let item = Item::make(&mut r, self.next_id, self.forge_slot, self.forge_tier, WHITE);
            self.rng = r;
            self.next_id += 1;
            // Alter MAX kennzeichnet Geschmiedetes: gehört der Truppe, keine Bedenkzeit für den Lord
            self.drops.push(Drop { x: u.x, z: u.z, item, age: u16::MAX, ..Default::default() });
            self.stats.forged += 1;
            self.event(E_FORGED, u.x, u.z, (item.slot * 16 + item.tier) as f32);
            (self.forge_tier, self.forge) = (0, 0.0);
        }
        true
    }

    /// Nahrung am Boden verdirbt
    pub fn rot(&mut self) {
        self.drops.retain_mut(|d| {
            if matches!(d.kind, G_ITEM | G_WET | G_KRAUT | G_DUNG) {
                return true;
            }
            d.age += 1;
            d.age < ROT
        });
    }
}
