//! Ein Simulationstick: Pläne suchen (parallel, nur lesend), Pläne ausführen (der Reihe nach), bewegen (parallel).
use crate::beute::*;
use crate::defs::*;
use crate::trupp::*;
use crate::gemuet::*;
use crate::kampf::FLASKS;
use crate::nav::*;
use crate::par::each_mut;
use crate::world::*;

pub const T_IDLE: u8 = 0;
pub const T_DIG: u8 = 1;
pub const T_FILL: u8 = 2;
pub const T_CLAIM: u8 = 3;
pub const T_WALL: u8 = 4;
pub const T_PICK: u8 = 5;
pub const T_STORE: u8 = 6;
pub const T_FIGHT: u8 = 7;
pub const T_SLEEP: u8 = 8;
pub const T_EAT: u8 = 9;
pub const T_TRAIN: u8 = 10;
pub const T_STUDY: u8 = 11;
pub const T_LEAVE: u8 = 13;
pub const T_EVAC: u8 = 14;
pub const T_MARCH: u8 = 15;
pub const T_FLEE: u8 = 16;
pub const T_WANDER: u8 = 17;
pub const T_CORPSE: u8 = 18;
pub const T_STEAL: u8 = 19;
pub const T_ESCAPE: u8 = 20;
pub const T_HEAL: u8 = 21;
pub const T_DOWN: u8 = 22;
pub const T_JAIL: u8 = 23;
pub const T_FREED: u8 = 24;
pub const T_DRAG: u8 = 25;
pub const T_HAUL: u8 = 26;
pub const T_LOOT: u8 = 27;
pub const T_BUILD: u8 = 28;
pub const T_CRAFT: u8 = 29;
/// Holt sich Ausrüstung aus dem Lager am Herz
pub const T_GEAR: u8 = 30;
pub const T_HARVEST: u8 = 31;
/// Zutaten aus der Speisekammer holen
pub const T_SUPPLY: u8 = 32;
pub const T_STOW: u8 = 33;
pub const T_COOK: u8 = 34;
pub const T_SLAY: u8 = 35;
pub const T_FORGE: u8 = 36;
pub const T_DINE: u8 = 37;
pub const T_PARTY: u8 = 38;
/// Wühler holt einen Gefangenen für Altar, Folter oder zurück in die Zelle
pub const T_FETCH: u8 = 39;
pub const T_LEAD: u8 = 40;
/// Gefesselt auf dem Gerät oder unterwegs dorthin
pub const T_BOUND: u8 = 41;
pub const T_TORMENT: u8 = 43;
/// Nachtmahr weidet neben einem Schlafenden
pub const T_DREAM: u8 = 44;
/// Held auf der Flucht zur Treppe
pub const T_ROUT: u8 = 45;
/// Steht am Sammelpunkt
pub const T_RALLY: u8 = 46;
/// Prügelei unter Kreaturen
pub const T_QUARREL: u8 = 47;
/// Helden warten an der Treppe, bis alle da sind
pub const T_GATHER: u8 = 48;
/// Neue Kreatur geht zum Herz und schwört
pub const T_OATH: u8 = 49;
/// Sitzt in der Wirtschaft: trinkt, isst, würfelt, lungert (kneipe.rs)
pub const T_LOUNGE: u8 = 50;
/// Wühler bedient in der Wirtschaft
pub const T_SERVE: u8 = 51;
/// Held befreit einen Gefangenen
pub const T_RESCUE: u8 = 52;
/// Kraut zum Eingang der Helden tragen und verkaufen
pub const T_SELL: u8 = 53;
/// Eigene Kreatur liegt bewusstlos (ohnmacht.rs)
pub const T_FAINT: u8 = 54;
/// Holt sich herumliegende Ausrüstung
pub const T_GRAB: u8 = 55;
/// Bedienung holt eine Bestellung am Tresen ab
pub const T_TAP: u8 = 56;
pub const T_LAST: u8 = 56;

pub const A_IDLE: u8 = 0;
pub const A_WALK: u8 = 1;
pub const A_HIT: u8 = 2;
pub const A_WORK: u8 = 3;
pub const A_SLEEP: u8 = 4;
pub const A_PARTY: u8 = 5;
pub const A_DRINK: u8 = 6;
pub const A_DICE: u8 = 7;
pub const A_LOLL: u8 = 8;
pub const A_FEAST: u8 = 9;
pub const A_SMOKE: u8 = 10;

#[derive(Default, Clone)]
pub struct Plan {
    pub set: bool,
    pub task: u8,
    pub tile: usize,
    pub target: u32,
    pub path: Vec<u16>,
}

pub fn dist(a: &Unit, b: &Unit) -> f32 {
    let (x, z) = (a.x - b.x, a.z - b.z);
    (x * x + z * z).sqrt()
}

/// So weit halten Wühler Abstand zu Helden, die sie sehen
const SCARE: f32 = 7.0;

impl World {
    pub fn step(&mut self, par: bool) {
        self.meshes.clear();
        self.blocks.clear();
        if self.over {
            self.refresh(par);
            self.draw(par);
            return;
        }
        self.tick += 1;
        self.fresh = self.events.len();
        // Während eines Todesstoßes steht die ganze Welt still
        if self.finale.n > 0 {
            let mut us = std::mem::take(&mut self.units);
            self.play_finale(&mut us);
            self.units = us;
            if self.finale.n > 0 {
                self.refresh(par);
                self.draw(par);
                return;
            }
        }
        self.refresh(par);
        for q in &mut self.quiet {
            *q = q.saturating_sub(1);
        }
        self.alarm = self.alarm.saturating_sub(1);

        // Belegte Arbeitsplätze jedes Mal neu zählen, so kann nichts verwaisen
        self.claims.fill(0);
        for u in &self.units {
            if !u.held && matches!(u.task, T_DIG | T_FILL | T_CLAIM | T_WALL | T_PICK | T_TRAIN | T_STUDY | T_EAT | T_DRAG | T_LOOT | T_BUILD | T_CRAFT | T_HARVEST | T_SUPPLY | T_COOK | T_FORGE | T_DINE | T_PARTY | T_LOUNGE | T_FETCH | T_TORMENT | T_GRAB) || (u.task == T_BOUND && creature(u.kind) && !u.held) {
                self.claims[u.tile as usize] += 1;
            }
        }
        if self.tick % 8 == 0 || self.stock.rack.len() != self.n * self.n {
            self.count_stock();
        }
        self.raid = self.units.iter().any(|u| u.threat() && self.map[u.at(self.n)] == CLAIMED);
        // Das Herz ruft, sobald es getroffen wird oder ein Feind nur noch ein Feld entfernt ist. Der Puls steigt schon vorher.
        self.close = self.units.iter().filter(|u| u.foe()).map(|u| self.dh[u.at(self.n)]).min().unwrap_or(FAR);
        self.crowd = self.units.iter().filter(|u| u.foe() && self.dh[u.at(self.n)] <= 1).count() as u32;
        if self.close <= HEART_CRY {
            self.alarm = self.alarm.max(100);
        } else if self.danger && self.close <= HEART_HOLD {
            // Einmal gerufen, wird zu Ende gekämpft
            self.alarm = self.alarm.max(20);
        }
        let danger = self.alarm > 0;
        if danger && !self.danger {
            let c = self.n as f32 / 2.0 + 0.5;
            self.event(E_PANIC, c, c, 0.0);
        }
        self.danger = danger;
        self.brawls.clear();
        self.brawls.extend(self.units.iter().filter(|u| u.threat() && (u.task == T_FIGHT || u.flash > 0)).map(|u| (u.x, u.z, u.id)));
        self.downs.clear();
        for u in self.units.iter().filter(|u| u.task == T_DOWN && !u.held && hero(u.kind)) {
            if !self.units.iter().any(|w| w.kind == WORKER && matches!(w.task, T_DRAG | T_HAUL) && w.target == u.id) {
                self.downs.push((u.at(self.n), u.id));
            }
        }
        self.faints.clear();
        for u in self.units.iter().filter(|u| u.fainted() && creature(u.kind) && !u.held && u.hp > 0.0) {
            let busy = self.units.iter().any(|w| w.kind == WORKER && matches!(w.task, T_DRAG | T_HAUL) && w.target == u.id);
            // Mitten im Getümmel traut sich kein Wühler hin
            if !busy && !self.units.iter().any(|h| h.foe() && dist(h, u) < 3.5) {
                self.faints.push((u.at(self.n), u.id));
            }
        }
        let mut units = std::mem::take(&mut self.units);
        let mut plans = vec![Plan::default(); units.len()];
        {
            let (w, us) = (&*self, &units);
            // Der Pool lohnt sich erst, wenn viele gleichzeitig suchen
            let busy = us.iter().filter(|u| u.think == 0).count();
            each_mut(par && busy >= 12, 4, &mut plans, |i, p| {
                if us[i].think == 0 && !us[i].held && us[i].kind != LORD && us[i].daze == 0 && !us[i].fainted() && !w.frozen(&us[i]) {
                    *p = w.plan(us, i);
                }
            });
        }
        for (i, p) in plans.into_iter().enumerate() {
            let u = &mut units[i];
            u.flash = u.flash.saturating_sub(1);
            u.cd = u.cd.saturating_sub(1);
            u.slow = u.slow.saturating_sub(1);
            u.think = u.think.saturating_sub(1);
            (u.vx, u.vz) = (0.0, 0.0);
            u.zeal = u.zeal.saturating_sub(1);
            u.irk = u.irk.saturating_sub(1);
            u.local = u.local.saturating_sub(1);
            if hero(u.kind) {
                u.high = u.high.saturating_sub(1);
            }
            if p.set {
                self.apply(u, p);
            }
        }
        for u in units.iter_mut() {
            u.still_now = u.hold > 0;
            u.hold = u.hold.saturating_sub(1);
        }
        for i in 0..units.len() {
            if units[i].hp <= 0.0 || units[i].held || self.frozen(&units[i]) {
                continue;
            }
            if units[i].fainted() {
                Self::lie(&mut units[i]);
                continue;
            }
            if units[i].daze > 0 {
                // Steht benommen da, wo die Hand ihn fallen ließ
                let u = &mut units[i];
                u.daze -= 1;
                (u.vx, u.vz, u.anim) = (0.0, 0.0, A_IDLE);
                u.think = u.think.max(1);
                continue;
            }
            if self.advance(&mut units, i) && units[i].kind != LORD {
                continue;
            }
            match units[i].kind {
                LORD => self.act_lord(&mut units),
                k if hero(k) => self.act_hero(&mut units, i),
                WORKER => self.act_worker(&mut units, i),
                _ => self.act_creature(&mut units, i),
            }
        }
        self.move_all(&mut units, par);
        self.smoulder(&mut units);
        self.spring_traps(&mut units);
        self.fly(&mut units);
        self.bury(&mut units);
        self.units = units;
        self.housekeeping();
        self.refresh(par);
        self.draw(par);
    }

    // ---- Planen (nur lesend) ----

    fn plan(&self, us: &[Unit], i: usize) -> Plan {
        let u = &us[i];
        let at = u.at(self.n);
        if u.evac > 0 {
            let lim = self.dh[u.evac_at as usize];
            if let Some((t, path)) = nearest(self.n, &self.map, at, 200, |t, _| (self.dh[t] < lim && self.mark[t] != MARK_FILL).then_some(0)) {
                return Plan { set: true, task: T_EVAC, tile: t, path, ..Default::default() };
            }
        }
        match u.kind {
            WORKER => self.plan_worker(us, u, at),
            k if hero(k) => self.plan_hero(us, u, at),
            _ => self.plan_creature(us, u, at),
        }
    }

    fn free_store(&self, t: usize) -> bool {
        self.room[t] == R_TREASURY && (self.store[t] as u32) < self.store_cap(t)
    }

    fn plan_worker(&self, us: &[Unit], u: &Unit, at: usize) -> Plan {
        let n = self.n;
        let go = |task: u8, tile: usize, path: Vec<u16>| Plan { set: true, task, tile, path, target: 0 };
        // Nur wenn das Herz schon halb zerstört ist, greifen auch Wühler an
        if self.last_stand() && u.hp > u.max_hp() * 0.35 {
            let foe = us.iter().filter(|o| o.foe() && self.dh[o.at(n)] < 12).min_by(|a, b| dist(a, u).total_cmp(&dist(b, u)));
            if let Some(o) = foe {
                let g = o.at(n);
                if let Some((t, path)) = nearest(n, &self.map, at, 40, |t, _| (t == g).then_some(0)) {
                    return Plan { set: true, task: T_FIGHT, target: o.id, tile: t, path };
                }
            }
        }
        if u.task == T_FLEE {
            // Weg vom Feind, am liebsten Richtung Herz. Sitzt der Feind dort, dann eben woandershin.
            let foes: Vec<(usize, usize)> = us.iter().filter(|o| o.foe() && dist(o, u) < 14.0).map(|o| (o.x as usize, o.z as usize)).collect();
            let spot = nearest(n, &self.map, at, 40, |t, _| {
                let near = foes.iter().map(|f| (t % n).abs_diff(f.0) + (t / n).abs_diff(f.1)).min().unwrap_or(99) as u16;
                Some(self.dh[t].min(60) + 12 * 9u16.saturating_sub(near))
            });
            if let Some((t, p)) = spot {
                return go(T_FLEE, t, p);
            }
        }
        // Wo Helden stehen, arbeitet niemand
        let threats: Vec<&Unit> = us.iter().filter(|o| o.threat()).collect();
        let scary = |t: usize| {
            let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
            threats.iter().any(|o| (o.x - x).hypot(o.z - z) < SCARE && clear_line(n, &self.map, o.x, o.z, x, z, 0.0))
        };
        // Frisch abgesetzt zählt nur, was in der Nähe liegt
        let local = u.local > 0;
        let tray = u.pack.first().is_some_and(|d| d.age == crate::kneipe::TRAY);
        if tray || u.pack.is_empty() && u.carry < CARRY / 2 && !local {
            if let Some(p) = self.plan_waiter(us, u, at) {
                return p;
            }
        }
        let space = self.gold() < self.gold_cap;
        let deliver = || {
            nearest(n, &self.map, at, FAR, |t, _| {
                if self.free_store(t) {
                    Some(0)
                } else {
                    (self.dh[t] == 1 && self.heart_gold < HEART_CAP).then_some(2)
                }
            })
        };
        if u.carry >= CARRY * 3 / 4 {
            if let Some((t, p)) = deliver() {
                return go(T_STORE, t, p);
            }
        }
        if let Some(d) = u.pack.first() {
            // Ohne Ziel am Ort ablegen
            return self.bring(at, d).map_or_else(|| go(T_STOW, at, vec![]), |(task, t, p)| go(task, t, p));
        }
        // Jeder dritte Wühler kümmert sich zuerst um Gefangene, sonst warten Aufträge hinter jedem Grabfeld
        if !local && (u.id % 3 == 0 || u.id == self.stock.usher) && !self.stock.leads.is_empty() {
            let lead = |t: usize| self.stock.leads.iter().find(|l| l.0 == t);
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (self.claims[t] == 0 && lead(t).is_some()).then_some(0)) {
                return Plan { target: lead(t).map_or(0, |l| l.1), ..go(T_FETCH, t, p) };
            }
        }
        // Eine Suche bewertet alle Arbeiten zugleich: Weg plus Aufschlag je Art
        let mut kinds = (T_IDLE, 0usize);
        let mut low = u32::MAX;
        let can_fill = self.gold() >= FILL_COST;
        let found = nearest(n, &self.map, at, FAR, |t, d| {
            if !threats.is_empty() && scary(t) {
                return None;
            }
            let mut best: Option<(u16, u8, usize)> = None;
            let mut offer = |s: u16, k: u8, j: usize| {
                let s = if local { s.min(2) } else { s };
                if best.is_none_or(|b| s < b.0) {
                    best = Some((s, k, j));
                }
            };
            for j in [t - 1, t + 1, t - n, t + n] {
                match self.mark[j] {
                    MARK_DIG if self.claims[j] < if self.map[j] == GEM { 2 } else { 3 } => offer(self.claims[j] as u16 * 2, T_DIG, j),
                    MARK_FILL if can_fill && self.claims[j] < 1 && self.dh[t] < self.dh[j] && self.fill_ready(j) => offer(1, T_FILL, j),
                    0 if self.map[j] == EARTH && self.map[t] == CLAIMED && self.claims[j] == 0 => offer(20, T_WALL, j),
                    _ => {}
                }
            }
            // Neben Schmieden, Gästen und Gefolterten darf aufgeräumt werden
            if self.claims[t] == 0 || (matches!(self.room[t], R_SMITH | R_TAVERN | R_TORTURE) && self.claims[t] < 3) {
                let on = |x: f32, z: f32| z as usize * n + x as usize == t;
                if self.drops.iter().any(|w| on(w.x, w.z) && self.storable(w.kind)) || (self.storable(G_BODY) && self.corpses.iter().any(|c| on(c.x, c.z))) {
                    offer(2, T_LOOT, t);
                }
                if self.loose[t] > 0 && space {
                    offer(3, T_PICK, t);
                }
            }
            if self.claims[t] == 0 {
                if self.faints.iter().any(|w| w.0 == t) {
                    offer(0, T_DRAG, t);
                }
                if self.downs.iter().any(|w| w.0 == t) {
                    offer(1, T_DRAG, t);
                }
                match self.room[t] {
                    R_FARM if self.store[t] >= 2 && self.stock.pantry_free > 0 => offer(6, T_HARVEST, t),
                    R_GROW if self.store[t] & 255 >= crate::kraut::RIPE && self.stock.dry_free > 0 => offer(6, T_HARVEST, t),
                    R_DRY if self.store[t] >> 8 > 0 && self.kraut_out() && (split(self.store[t]).1 >= 3 || self.stock.dry_free < 4 || self.to_bar) => offer(4, T_SUPPLY, t),
                    R_COMPOST if self.store[t] >> 8 > 0 && self.stock.barren > 0 => offer(3, T_SUPPLY, t),
                    R_BUTCHER if self.store[t] > 0 && self.stock.want_meal => offer(0, T_SUPPLY, t),
                    R_PANTRY if self.store[t] > 0 && self.stock.want_meal => offer(3, T_SUPPLY, t),
                    R_PRISON | R_TORTURE if self.stock.leads.iter().any(|l| l.0 == t) => offer(2, T_FETCH, t),
                    _ => {}
                }
                if self.trap[t] > 0 && self.trap_t[t] != WRECK && (self.trap_t[t] == UNBUILT || (gate(self.map[t]) && self.hp[t] < tile_hp(self.map[t]) && !self.raid)) {
                    offer(if self.trap_t[t] == UNBUILT { 1 } else { 12 }, T_BUILD, t);
                }
                if self.map[t] == FLOOR && self.mark[t] == 0 && !self.holy(t) && [t - 1, t + 1, t - n, t + n].iter().any(|&j| matches!(self.map[j], CLAIMED | HEART)) {
                    offer(8, T_CLAIM, t);
                }
            }
            best.map(|(s, k, j)| {
                if (d as u32 + s as u32) < low {
                    low = d as u32 + s as u32;
                    kinds = (k, j);
                }
                s
            })
        });
        if let Some((_, p)) = found {
            if kinds.0 == T_DRAG {
                let id = self.faints.iter().chain(&self.downs).find(|w| w.0 == kinds.1).map_or(0, |w| w.1);
                return Plan { target: id, ..go(T_DRAG, kinds.1, p) };
            }
            if kinds.0 == T_FETCH {
                let id = self.stock.leads.iter().find(|l| l.0 == kinds.1).map_or(0, |l| l.1);
                return Plan { target: id, ..go(T_FETCH, kinds.1, p) };
            }
            return go(kinds.0, kinds.1, p);
        }
        if u.carry > 0 {
            if let Some((t, p)) = deliver() {
                return go(T_STORE, t, p);
            }
        }
        // Wer nichts zu tun hat, stemmt Gewichte. Ein Teil der Geräte bleibt für die Kreaturen frei.
        if self.room_tiles[R_TRAIN as usize] > 0 && u.level < self.train_cap() && self.stock.drill < self.room_tiles[R_TRAIN as usize] / 4 {
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (self.room[t] == R_TRAIN && self.claims[t] == 0).then_some(0)) {
                return go(T_TRAIN, t, p);
            }
        }
        self.wander(u, at)
    }

    /// Aufgeschüttet wird von hinten nach vorn: Kein markierter Nachbar darf weiter vom Herz entfernt sein.
    fn fill_ready(&self, t: usize) -> bool {
        let n = self.n;
        self.dh[t] != FAR && [t - 1, t + 1, t - n, t + n].iter().all(|&j| self.mark[j] != MARK_FILL || self.dh[j] == FAR || self.dh[j] <= self.dh[t])
    }

    fn wander(&self, u: &Unit, at: usize) -> Plan {
        let n = self.n;
        let mut r = u.rng ^ self.tick.wrapping_mul(0x9E37_79B9) | 1;
        rng(&mut r);
        for _ in 0..6 {
            let (x, y) = ((at % n) as i32 + (rng(&mut r) % 13) as i32 - 6, (at / n) as i32 + (rng(&mut r) % 13) as i32 - 6);
            if x < 1 || y < 1 || x >= n as i32 - 1 || y >= n as i32 - 1 {
                continue;
            }
            let g = y as usize * n + x as usize;
            if self.map[g] == CLAIMED && self.mark[g] == 0 && self.dh[g] != FAR {
                if let Some((t, path)) = nearest(n, &self.map, at, 18, |t, _| (t == g).then_some(0)) {
                    return Plan { set: true, task: T_WANDER, tile: t, path, target: 0 };
                }
            }
        }
        Plan { set: true, task: T_IDLE, tile: at, ..Default::default() }
    }

    /// Zielloses Streifen: mal in der Nähe, mal zu einem Lieblingsort, mal quer durch den Dungeon
    fn roam(&self, us: &[Unit], u: &Unit, at: usize) -> Plan {
        let n = self.n;
        let mut r = u.rng ^ self.tick.wrapping_mul(0x9E37_79B9) | 1;
        rng(&mut r);
        // Kumpels suchen einander auf
        if rng(&mut r) % 100 < if u.has(TR_SOCIAL) { 45 } else { 22 } {
            let pal = us.iter().filter(|o| !o.held && o.hp > 0.0 && u.bond(o.id) >= FRIEND && o.task != T_SLEEP).max_by_key(|o| u.bond(o.id));
            if let Some(g) = pal.map(|o| o.at(n)).filter(|&g| (g % n).abs_diff(at % n) + (g / n).abs_diff(at / n) > 2) {
                if let Some((t, path)) = nearest(n, &self.map, at, 60, |t, _| ([g - 1, g + 1, g - n, g + n].contains(&t) && self.map[t] == CLAIMED).then_some(0)) {
                    return Plan { set: true, task: T_WANDER, tile: t, path, target: 0 };
                }
            }
        }
        let dice = rng(&mut r) % 100;
        if dice < 45 {
            let likes: [u8; 2] = match u.kind {
                SCHRAT => [R_TAVERN, R_TREASURY],
                MORCHLING => [R_FARM, R_PANTRY],
                HEXER => [R_LIBRARY, R_TAVERN],
                ROSTKNECHT => [R_SMITH, R_ARMORY],
                DAEMON => [R_TRAIN, R_TORTURE],
                SCHURKE => [R_TREASURY, R_TAVERN],
                DUNKELRITTER => [R_ARMORY, R_TRAIN],
                ZELLENGEIST => [R_PRISON, R_TORTURE],
                DOMINA => [R_TORTURE, R_PRISON],
                ORK => [R_TRAIN, R_TAVERN],
                HEXE => [R_DRY, R_FARM],
                NACHTMAHR => [R_LAIR, R_TORTURE],
                _ => [R_NONE, R_NONE],
            };
            let room = likes[(dice % 2) as usize];
            if room != R_NONE && self.room_tiles[room as usize] > 0 {
                let salt = rng(&mut r) as usize;
                if let Some((t, path)) = nearest(n, &self.map, at, 60, |t, _| (self.room[t] == room && (t.wrapping_mul(2654435761) ^ salt) % 5 == 0).then_some(0)) {
                    return Plan { set: true, task: T_WANDER, tile: t, path, target: 0 };
                }
            }
        }
        if dice >= 25 {
            for _ in 0..4 {
                let (x, y) = ((at % n) as i32 + (rng(&mut r) % 45) as i32 - 22, (at / n) as i32 + (rng(&mut r) % 45) as i32 - 22);
                if x < 1 || y < 1 || x >= n as i32 - 1 || y >= n as i32 - 1 {
                    continue;
                }
                let g = y as usize * n + x as usize;
                if self.map[g] == CLAIMED && self.mark[g] == 0 && self.dh[g] != FAR {
                    if let Some((t, path)) = nearest(n, &self.map, at, 70, |t, _| (t == g).then_some(0)) {
                        return Plan { set: true, task: T_WANDER, tile: t, path, target: 0 };
                    }
                }
            }
        }
        self.wander(u, at)
    }

    /// Kreaturen weichen Helden aus, nur wenige wagen ein Scharmützel (vorsicht.rs). Ruft das Herz, kommen alle.
    fn plan_creature(&self, us: &[Unit], u: &Unit, at: usize) -> Plan {
        let n = self.n;
        let go = |task: u8, tile: usize, path: Vec<u16>| Plan { set: true, task, tile, path, target: 0 };
        // Festgeschnallt entscheidet man nichts mehr
        if u.task == T_BOUND && u.path.is_empty() {
            return Plan::default();
        }
        if u.leaving {
            let gate = self.portal as usize;
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| [t - 1, t + 1, t - n, t + n].contains(&gate).then_some(0)) {
                return go(T_LEAVE, t, p);
            }
            return self.wander(u, at);
        }
        // Wer schläft, merkt wenig
        let sight = if u.task == T_SLEEP && u.path.is_empty() { 2.0 } else { def(u.kind).sight };
        let mut foe: Option<(f32, &Unit)> = None;
        // Kampfkraft der Helden in der Nähe
        let mut mob = 0.0;
        for o in us.iter().filter(|o| o.foe()) {
            let q = dist(u, o);
            let known = u.task == T_FIGHT && u.target == o.id && q < sight * 1.3;
            let seen = q < sight && clear_line(n, &self.map, u.x, u.z, o.x, o.z, 0.0);
            if seen && q < 7.0 {
                mob += power(o.kind, o.level) * (o.hp / o.max_hp()).max(0.3) * match o.rank { crate::erzaehler::MOB => 0.7, crate::erzaehler::ELITE => 1.4, _ => 1.0 };
            }
            if (self.danger || known || seen) && foe.is_none_or(|f| self.urgency(o, q) < self.urgency(f.1, f.0)) {
                foe = Some((q, o));
            }
        }
        if foe.is_none() && u.task != T_SLEEP && !u.has(TR_COWARD) && !self.danger {
            // Kampflärm um die Ecke. Nur Mutige sehen nach.
            for b in &self.brawls {
                let q = (u.x - b.0).hypot(u.z - b.1);
                if q < HEARING * if u.kind == ORK { 2.0 } else { 1.0 } && foe.is_none_or(|f| q < f.0) {
                    if let Ok(k) = us.binary_search_by_key(&b.2, |o| o.id) {
                        if self.skirmisher(us, u, &us[k]) || self.on_guard(us, u, &us[k]) {
                            foe = Some((q, &us[k]));
                        }
                    }
                }
            }
        }
        if let Some(p) = foe.and_then(|f| self.retreat(us, u, at, mob, f.0)) {
            return p;
        }
        if let Some((q, o)) = foe.filter(|f| !self.danger && f.0 >= crate::vorsicht::CONTACT) {
            if !self.skirmisher(us, u, o) && !self.on_guard(us, u, o) {
                if let Some(p) = self.shy_away(us, u, at, q) {
                    return p;
                }
                foe = None;
            }
        }
        // Schwer Verletzte rennen nicht noch einmal los
        let weak = u.hp < u.max_hp() * if u.has(TR_COWARD) { 0.5 } else { crate::ohnmacht::WEAK } && !self.danger && u.kind != DOMINA && !u.has(TR_BOLD);
        if let Some((q, o)) = foe.filter(|f| !weak || f.0 < 1.6) {
            if clear_line(n, &self.map, u.x, u.z, o.x, o.z, 0.0) && q < 8.0 && clear_line(n, &self.map, u.x, u.z, o.x, o.z, if dist(u, o) < 2.5 { 0.0 } else { 0.06 }) {
                return Plan { set: true, task: T_FIGHT, target: o.id, tile: o.at(n), path: vec![] };
            }
            let g = o.at(n);
            let lim = if self.danger { FAR } else { 18 };
            if let Some((t, path)) = nearest(n, &self.map, at, lim, |t, _| (t == g).then_some(0)) {
                return Plan { set: true, task: T_FIGHT, target: o.id, tile: t, path };
            }
        }
        if u.task == T_QUARREL {
            return Plan::default();
        }
        // Das Banner ruft: Wer nicht gerade schläft, isst oder Sold holt, sammelt sich dort
        if self.banner > 0 && u.hunger < 85.0 && u.tired < 88.0 && !matches!(u.task, T_SLEEP | T_EAT | T_DINE | T_CORPSE | T_GEAR | T_BOUND) {
            let b = self.banner as usize;
            let off = |t: usize| (t % n).abs_diff(b % n) + (t / n).abs_diff(b / n);
            if u.task == T_RALLY && off(at) <= 4 {
                return Plan::default();
            }
            // Jeder hat seinen eigenen Platz im Umkreis
            let spot = u.id as usize;
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (off(t) <= 3).then(|| (crate::halle::hash(t % n + spot * 7, t / n) % 9) as u16)) {
                return go(T_RALLY, t, p);
            }
        }
        // Neue schwören zuerst am Herz die Treue
        if u.vow > 0 {
            if u.task == T_OATH {
                return Plan::default();
            }
            let c = n / 2;
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (self.dh[t] == 1).then(|| if t / n > c { 0 } else { 14 } + (crate::halle::hash(t, u.id as usize) % 4) as u16)) {
                return go(T_OATH, t, p);
            }
        }
        // Wen man nicht leiden kann, dem geht man aus dem Weg
        let shun = self.rivals(us, u);
        let bother = |t: usize| shun.iter().map(|r| r.cost(t, n, &self.room_id)).max().unwrap_or(0);
        if matches!(u.task, T_TRAIN | T_PARTY | T_LOUNGE) && u.path.is_empty() {
            let here = self.room_id[at];
            if shun.iter().any(|r| r.hard && r.room == here) {
                let kind = self.room[at];
                if let Some((t, p)) = nearest(n, &self.map, at, 80, |t, _| (self.room[t] == kind && self.room_id[t] != here && self.claims[t] == 0).then(|| bother(t))) {
                    return Plan { target: MOVING, ..go(u.task, t, p) };
                }
            }
        }
        // Die Sachen der Gefallenen liegen nicht lange herum
        if matches!(u.task, T_IDLE | T_WANDER | T_FIGHT | T_RALLY | T_LOUNGE | T_PARTY) && u.order == 0 && u.mug_t == 0 {
            if let Some(p) = self.plan_grab(u, at) {
                return p;
            }
        }
        // Laufende Beschäftigung nicht abbrechen
        if matches!(u.task, T_GRAB | T_SLEEP | T_EAT | T_TRAIN | T_STUDY | T_CORPSE | T_CRAFT | T_GEAR | T_FORGE | T_DINE | T_PARTY | T_LOUNGE | T_TORMENT | T_BOUND | T_DREAM) || (matches!(u.task, T_WANDER | T_FLEE) && !u.path.is_empty()) {
            return Plan::default();
        }
        if let Some(k) = self.wish(u) {
            let rack = self.stash[k].at as usize;
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| if rack > 0 { t == rack } else { self.dh[t] == 1 }.then_some(0)) {
                return go(T_GEAR, t, p);
            }
        }
        if u.tired > 70.0 || u.hp < u.max_hp() * 0.5 {
            let own = u.bed as usize;
            // Liegt nebenan ein Feind, wird umgezogen, wenn anderswo etwas frei ist
            let foes: Vec<usize> = us.iter().filter(|o| o.bed > 0 && u.bond(o.id) <= -25).map(|o| o.bed as usize).collect();
            let close = |t: usize| foes.iter().any(|&b| (t % n).abs_diff(b % n) + (t / n).abs_diff(b / n) <= 3);
            let crowd = own != 0 && close(own);
            let bed = nearest(n, &self.map, at, FAR, |t, _| {
                if self.room[t] != R_LAIR || !(t == own || self.store[t] == 0 && (own == 0 || crowd)) {
                    return None;
                }
                let lava = if u.kind == DAEMON && own == 0 && !self.by_lava(t) { 12 } else { 0 };
                Some(lava + if close(t) { 30 } else { 0 })
            });
            if let Some((t, p)) = bed {
                return Plan { target: if own != 0 && t != own { MOVING } else { 0 }, ..go(T_SLEEP, t, p) };
            }
            if u.tired > 90.0 {
                return go(T_SLEEP, at, vec![]);
            }
        }
        if u.kind == NACHTMAHR && u.hunger > 35.0 {
            // Träume machen satt, solange jemand schläft
            let beds: Vec<usize> = us.iter().filter(|o| o.id != u.id && creature(o.kind) && o.task == T_SLEEP && o.path.is_empty()).map(|o| o.at(n)).collect();
            if !beds.is_empty() {
                if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| beds.contains(&t).then_some(0)) {
                    return go(T_DREAM, t, p);
                }
            }
        }
        // Für Heldenfleisch kommen sie auch mit kleinem Hunger
        if u.hunger > if self.stock.roast > 0 { 26.0 } else { 40.0 } && self.stock.meals > 0 {
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (self.bar[t] == crate::kneipe::B_GUEST && self.claims[t] < 3).then(|| bother(t) + 2 * self.claims[t] as u16 + (crate::halle::hash(t, u.id as usize) % 5) as u16)) {
                return go(T_DINE, t, p);
            }
        }
        // Ohne Küche geht es an die Toten und den Vorrat. Rohe Pilze nimmt man erst, wenn der Magen knurrt.
        if u.hunger > if self.room_tiles[R_TAVERN as usize] > 0 { RAW_HUNGER } else { 60.0 } {
            let starving = u.hunger > RAW_HUNGER;
            let food = nearest(n, &self.map, at, FAR, |t, _| {
                let (a, b) = split(self.store[t]);
                (matches!(self.room[t], R_FARM | R_PANTRY) && a + b > self.claims[t] as u16 && (starving || b > 0)).then_some(if b > 0 { 0 } else { 8 })
            });
            let body = self.corpses.iter().enumerate().filter(|(_, c)| hero(c.kind)).map(|(k, c)| (k, c.z as usize * n + c.x as usize)).collect::<Vec<_>>();
            // Tote gehören auf den Kompost. Gibt es keinen, vergreifen sich Hungrige daran.
            if !body.is_empty() && self.room_tiles[R_COMPOST as usize] == 0 {
                let lim = food.as_ref().map_or(FAR, |f| f.1.len() as u16 + 6);
                if let Some((t, p)) = nearest(n, &self.map, at, lim, |t, _| body.iter().any(|b| b.1 == t).then_some(0)) {
                    return go(T_CORPSE, t, p);
                }
            }
            if let Some((t, p)) = food {
                return go(T_EAT, t, p);
            }
        }
        // Feierabend: ab in die Wirtschaft
        if self.bar_hour(u) {
            if let Some((k, t, p)) = self.plan_bar(at, u, &bother) {
                return go(k, t, p);
            }
        }
        // Zwischendurch streunen sie einfach herum, jede zu anderer Zeit
        let idle_hour = crate::halle::hash(u.id as usize, (self.tick / 900) as usize) % 100 < if u.spite > DEFIANT { 85 } else if u.has(TR_LAZY) { 45 } else if u.has(TR_BUSY) { 15 } else { 30 };
        if u.hunger < 80.0 && (!idle_hour || u.kind == DOMINA) {
            if let Some((k, t, p)) = self.plan_ritual(u, at) {
                return go(k, t, p);
            }
        }
        if u.hunger < 80.0 && !idle_hour {
            let seat = |r: u8, busy: u8| nearest(n, &self.map, at, FAR, |t, _| (self.room[t] == r && (r != R_TAVERN || self.bar[t] == crate::kneipe::B_GUEST) && self.claims[t] <= busy).then(|| bother(t)));
            if u.purse >= 8 && u.mood < 82.0 && u.tired < 60.0 {
                if let Some((t, p)) = seat(R_TAVERN, 0) {
                    return go(T_PARTY, t, p);
                }
            }
            if matches!(u.kind, HEXER | HEXE) && self.research_open() {
                if let Some((t, p)) = seat(R_LIBRARY, 0) {
                    return go(T_STUDY, t, p);
                }
            }
            // In der Schmiede entsteht erst, was der Truppe fehlt, danach Bauteile auf Vorrat
            if matches!(u.kind, ROSTKNECHT | SCHRAT) && self.room_tiles[R_SMITH as usize] > 0 {
                let (forge, craft) = (self.forge_ready(), self.craft_ready());
                if forge || craft {
                    if let Some((t, p)) = seat(R_SMITH, 0) {
                        return go(if forge && !(craft && self.parts < crate::wirtschaft::PARTS_MIN) { T_FORGE } else { T_CRAFT }, t, p);
                    }
                }
            }
            if self.room_tiles[R_TRAIN as usize] > 0 && u.level < self.train_cap() && self.gold() > 30 + self.stock.payroll {
                if let Some((t, p)) = seat(R_TRAIN, 0) {
                    return go(T_TRAIN, t, p);
                }
            }
        }
        if u.task == T_IDLE && rng(&mut (u.rng ^ self.tick | 1)) % 3 != 0 {
            return go(T_IDLE, at, vec![]);
        }
        // Steht ein Feind zu nahe, sucht man sich eine andere Ecke. Jähzornige bleiben stehen.
        if !u.has(TR_HOTHEAD) {
            if let Some(r) = shun.iter().find(|r| r.off(at, n) <= 2) {
                if let Some((t, p)) = nearest(n, &self.map, at, 18, |t, _| (self.map[t] == CLAIMED && self.mark[t] == 0 && shun.iter().all(|r| r.off(t, n) > 4)).then_some((crate::halle::hash(t, u.id as usize) % 6) as u16)) {
                    let _ = r;
                    return go(T_WANDER, t, p);
                }
            }
        }
        self.roam(us, u, at)
    }

    /// Nest direkt an Lava?
    pub fn by_lava(&self, t: usize) -> bool {
        let n = self.n;
        [t - n - 1, t - n, t - n + 1, t - 1, t + 1, t + n - 1, t + n, t + n + 1].iter().any(|&j| self.map[j] == LAVA)
    }
    /// So viele Kreaturen dieser Art locken die Räume an
    pub fn lured(&self, k: u8) -> u32 {
        if k == DAEMON {
            return (0..self.map.len()).filter(|&t| self.room[t] == R_LAIR && self.by_lava(t)).count() as u32 / LAVA_BEDS;
        }
        LURE.iter().filter(|l| l.0 == k).map(|l| self.room_tiles[l.1 as usize] / l.2).sum()
    }

    /// So viele Bauteile passen in die Werkstatt
    pub fn parts_cap(&self) -> f32 {
        self.room_tiles[R_SMITH as usize] as f32 * 3.0
    }
    pub fn research_open(&self) -> bool {
        (self.research as usize) < RESEARCH.len()
    }
    /// Gute Drillplätze trainieren bis Stufe 5, enge nur bis 4.
    pub fn train_cap(&self) -> u8 {
        if self.rooms.iter().any(|r| r.kind == R_TRAIN && r.eff >= 1.1) { 5 } else { 4 }
    }

    fn plan_hero(&self, us: &[Unit], u: &Unit, at: usize) -> Plan {
        let n = self.n;
        let go = |task: u8, tile: usize, path: Vec<u16>| Plan { set: true, task, tile, path, target: 0 };
        let home = |task: u8| search(n, &self.map, at, FAR, task == T_FREED, |t, _| (self.map[t] == STAIRS).then_some(0)).map(|(t, p)| go(task, t, p));
        match u.task {
            T_DOWN | T_JAIL | T_BOUND => return Plan::default(),
            T_FREED => {
                let gate = self.portal as usize;
                return home(T_FREED)
                    .or_else(|| nearest(n, &self.map, at, FAR, |t, _| [t - 1, t + 1, t - n, t + n].contains(&gate).then_some(0)).map(|(t, p)| go(T_FREED, t, p)))
                    .unwrap_or_default();
            }
            _ => {}
        }
        if u.fear > 0 {
            if let Some(p) = home(T_ROUT) {
                return p;
            }
        }
        let muster = self.bands.iter().find(|b| b.no == u.band && b.gather > 0);
        if u.kind == THIEF && muster.is_none() {
            // Langfinger wollen Gold, keinen Ärger
            if u.carry > 0 {
                if let Some(p) = home(T_ESCAPE) {
                    return p;
                }
            } else if let Some((t, p)) = search(n, &self.map, at, FAR, false, |t, _| ((self.room[t] == R_TREASURY && self.store[t] > 20) || self.loose[t] > 20).then_some(0)) {
                return go(T_STEAL, t, p);
            }
        }
        if matches!(u.kind, HEALER | PRIEST) {
            let hurt = us.iter().filter(|o| o.threat() && o.id != u.id && o.hp < o.max_hp() * 0.85 && dist(u, o) < 7.0);
            if let Some(o) = hurt.min_by(|a, b| (a.hp / a.max_hp()).total_cmp(&(b.hp / b.max_hp()))) {
                let g = o.at(n);
                if let Some((t, path)) = search(n, &self.map, at, 14, false, |t, _| (t == g).then_some(0)) {
                    return Plan { set: true, task: T_HEAL, tile: t, target: o.id, path };
                }
            }
        }
        let sight = def(u.kind).sight;
        let mut foe: Option<(f32, u32)> = None;
        for o in us.iter().filter(|o| !hero(o.kind) && o.hp > 0.0 && !o.held) {
            if o.fainted() || muster.is_some() || o.kind == LORD && !matches!(self.lord.state, EGO | RETURN) {
                continue;
            }
            // Über eine Barrikade hinweg trifft nur, wer schießt oder fliegt
            if def(u.kind).range < 2.0 && !flies(u.kind) && fenced(n, &self.map, u.x, u.z, o.x, o.z) {
                continue;
            }
            // Ein Ritter schlägt keine Wehrlosen
            if u.kind == RITTER && o.kind == WORKER {
                continue;
            }
            let mut q = dist(u, o);
            // Arbeiter sind weniger wichtig als Kämpfer
            if o.kind == WORKER {
                q = q * 1.5 + 1.0;
            }
            // und sucht sich den stärksten Gegner aus
            if u.kind == RITTER {
                q = (q - 0.35 * o.level as f32 - if o.kind == LORD { 1.5 } else { 0.0 }).max(0.05);
            }
            if q < sight && foe.is_none_or(|f| q < f.0) && clear_line(n, &self.map, u.x, u.z, o.x, o.z, if dist(u, o) < 2.5 { 0.0 } else { 0.06 }) {
                foe = Some((q, o.id));
            }
        }
        if foe.is_none() && muster.is_none() && u.kind != THIEF {
            if let Some(p) = self.plan_errand(us, u, at) {
                return p;
            }
        }
        match foe {
            Some((_, id)) => Plan { set: true, task: T_FIGHT, target: id, ..Default::default() },
            None if muster.is_some() => self.plan_muster(u, at, muster.unwrap()),
            None => Plan { set: true, task: T_MARCH, tile: u.tile as usize, ..Default::default() },
        }
    }

    // ---- Ausführen ----

    fn apply(&mut self, u: &mut Unit, p: Plan) {
        let limit = match p.task {
            T_DIG => 3,
            T_FILL | T_CLAIM | T_WALL | T_TRAIN | T_STUDY | T_DRAG | T_BUILD | T_CRAFT | T_HARVEST | T_SUPPLY | T_FORGE | T_PARTY | T_FETCH | T_TORMENT | T_BOUND | T_GRAB => 1,
            T_LOUNGE => 2,
            T_EAT | T_PICK | T_LOOT | T_COOK => 3,
            T_DINE => 5,
            _ => 0,
        };
        u.think = match u.kind {
            WORKER => 40,
            _ => 8 + (u.id % 4) as u16,
        };
        if limit > 0 {
            if self.claims[p.tile] >= limit {
                u.think = 1; // Platz im selben Tick vergeben
                u.task = T_IDLE;
                u.path.clear();
                return;
            }
            self.claims[p.tile] += 1;
        }
        if p.task == T_SLEEP && self.room[p.tile] == R_LAIR {
            if self.store[p.tile] != 0 && u.bed as usize != p.tile {
                u.think = 1;
                return;
            }
            self.store[p.tile] = 1 + u.kind as u16;
            u.bed = p.tile as u16;
            self.objs = true;
        }
        if u.task != p.task || u.tile as usize != p.tile {
            u.timer = 0;
        }
        (u.task, u.tile, u.target, u.path) = (p.task, p.tile as u16, p.target, p.path);
        if u.kind == WORKER && p.task == T_FIGHT {
            u.think = 10;
        } else if u.kind == WORKER && p.task != T_IDLE && p.task != T_WANDER {
            u.think = u16::MAX;
        }
    }

    /// Setzt die Wunschgeschwindigkeit entlang des Weges. true, wenn das Ziel erreicht ist.
    pub fn follow(&self, u: &mut Unit) -> bool {
        let n = self.n;
        let c = |t: u16, ox: f32, oz: f32| ((t as usize % n) as f32 + 0.5 + ox, (t as usize / n) as f32 + 0.5 + oz);
        if let [.., a, _] = u.path[..] {
            let (x, z) = c(a, u.ox, u.oz);
            if clear_line(n, &self.map, u.x, u.z, x, z, 0.1) {
                u.path.pop();
            }
        }
        let Some(&t) = u.path.last() else { return true };
        if !walk(self.map[t as usize]) {
            u.idle();
            return false;
        }
        let (x, z) = c(t, u.ox, u.oz);
        let (dx, dz) = (x - u.x, z - u.z);
        let l = (dx * dx + dz * dz).sqrt();
        if l < 0.12 {
            u.path.pop();
            return u.path.is_empty();
        }
        self.head(u, dx / l, dz / l, l);
        false
    }

    pub fn head(&self, u: &mut Unit, dx: f32, dz: f32, l: f32) {
        let mut s = def(u.kind).speed * (1.0 + u.perk.speed);
        if self.map[u.at(self.n)] == WATER && !flies(u.kind) {
            s *= 0.5;
        }
        if u.kind == WORKER {
            s *= 1.0 + 0.05 * (u.level.max(1) - 1) as f32;
        }
        if u.slow > 0 {
            s *= 0.35;
        }
        if u.zeal > 0 {
            s *= 1.3;
        }
        if u.high > 0 {
            s *= if u.task == T_FIGHT { 0.85 } else { 0.62 };
        }
        if u.task == T_ROUT {
            s *= 1.25;
        }
        if u.task == T_MARCH && hero(u.kind) {
            s *= MARCH;
        }
        if creature(u.kind) && (u.task == T_FLEE || (self.danger && u.task == T_FIGHT)) {
            s *= 1.3;
        }
        s = s.min(l);
        (u.vx, u.vz) = (dx * s, dz * s);
        u.dx += (dx - u.dx) * 0.35;
        u.dz += (dz - u.dz) * 0.35;
        u.anim = A_WALK;
    }

    pub fn face(u: &mut Unit, x: f32, z: f32) {
        let (dx, dz) = (x - u.x, z - u.z);
        let l = (dx * dx + dz * dz).sqrt().max(1e-3);
        (u.dx, u.dz) = (dx / l, dz / l);
    }
    fn face_tile(&self, u: &mut Unit) {
        let t = u.tile as usize;
        Self::face(u, (t % self.n) as f32 + 0.5, (t / self.n) as f32 + 0.5);
    }

    /// Ausweichende Einheiten gehen bis zur Feldmitte, sonst ragen sie noch ins Nachbarfeld.
    fn settle_evac(&self, u: &mut Unit) {
        let (x, z) = (u.x.floor() + 0.5 - u.x, u.z.floor() + 0.5 - u.z);
        let l = (x * x + z * z).sqrt();
        if l > 0.1 {
            self.head(u, x / l, z / l, l);
        }
        if u.evac == 0 {
            u.idle();
        }
    }

    /// Das Herz ist halb zerstört: Jetzt kämpfen sogar die Wühler
    pub fn last_stand(&self) -> bool {
        self.danger && self.heart_hp < self.heart_max() * 0.5
    }

    fn act_worker(&mut self, us: &mut [Unit], i: usize) {
        let n = self.n;
        us[i].anim = A_IDLE;
        // Ohne Nest erholt er sich unterwegs, im Stehen schneller
        us[i].hp = (us[i].hp + if matches!(us[i].task, T_IDLE | T_WANDER) { 0.06 } else { 0.025 }).min(us[i].max_hp());
        us[i].tired = (us[i].tired - 0.02).max(0.0);
        if us[i].task == T_FIGHT {
            return if self.last_stand() { self.fight(us, i) } else { us[i].idle() };
        }
        if self.last_stand() && self.close < 12 && !matches!(us[i].task, T_HAUL | T_LEAD) && us[i].evac == 0 && (self.tick + us[i].id) % 16 == 0 && us[i].hp > us[i].max_hp() * 0.35 {
            us[i].think = 0;
        }
        if (self.tick + us[i].id) % 8 == 0 && us[i].evac == 0 {
            let near = us.iter().any(|o| o.foe() && dist(o, &us[i]) < 5.5 && clear_line(n, &self.map, o.x, o.z, us[i].x, us[i].z, 0.0));
            let u = &mut us[i];
            if near && u.task != T_FLEE && !(self.last_stand() && u.hp > u.max_hp() * 0.35) {
                u.idle();
                u.task = T_FLEE;
            } else if !near && u.task == T_FLEE && u.path.is_empty() {
                u.idle();
            }
        }
        let u = &mut us[i];
        if u.evac > 0 {
            u.evac -= 1;
            if u.task != T_EVAC {
                u.think = 0;
            }
        }
        let arrived = self.follow(u);
        if u.task == T_HAUL {
            return self.haul(us, i, arrived);
        }
        if u.task == T_LEAD {
            return self.lead(us, i, arrived);
        }

        if !arrived {
            return;
        }
        if us[i].task == T_FETCH {
            return self.fetch(us, i);
        }
        if us[i].task == T_DRAG {
            return self.lift(us, i);
        }
        if us[i].task == T_TAP {
            return self.tap(us, i);
        }
        if us[i].task == T_SERVE {
            return self.serve(us, i);
        }
        if self.haul_goods(us, i) {
            return;
        }
        let u = &mut us[i];
        let t = u.tile as usize;
        let at = u.at(n);
        let beside = at.abs_diff(t) == 1 || at.abs_diff(t) == n;
        let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
        match u.task {
            T_DIG => {
                if self.mark[t] != MARK_DIG || !diggable(self.map[t]) || !beside {
                    return u.idle();
                }
                self.face_tile(u);
                u.anim = A_WORK;
                Self::learn(u, 0.06, &mut self.events);
                let mut p = 4 + 2 * (u.zeal > 0) as u16;
                match self.map[t] {
                    WALL => p *= 4,
                    GEM => {
                        // Edelstein ist unerschöpflich und liefert langsam, Kraut lohnt sich mehr
                        if self.tick % 7 == 0 {
                            u.carry += 1;
                            self.stats.mined += 1;
                        }
                        if u.carry >= CARRY {
                            u.idle();
                        }
                        return;
                    }
                    GOLD => {
                        p = p.min(self.hp[t]);
                        u.carry += p;
                        self.stats.mined += p as u32;
                    }
                    _ => {}
                }
                self.hp[t] = self.hp[t].saturating_sub(p);
                if self.hp[t] == 0 {
                    self.set_tile(t, FLOOR);
                    self.stats.dug += 1;
                    self.event(E_DUG, x, z, 0.0);
                    u.idle();
                } else if u.carry >= CARRY {
                    if self.gold() < self.gold_cap {
                        u.idle();
                    } else {
                        self.drop_gold(at, u.carry as u32);
                        u.carry = 0;
                        self.notice(0, E_NOSPACE, x, z);
                    }
                }
            }
            T_FILL => {
                if self.mark[t] != MARK_FILL || !beside {
                    return u.idle();
                }
                self.face_tile(u);
                u.anim = A_WORK;
                if self.work[t] < 100 {
                    self.work[t] += 1;
                } else if self.tick % 5 == 0 {
                    self.try_fill(us, i, t);
                }
            }
            T_CLAIM => {
                if self.map[t] != FLOOR || at != t || self.mark[t] == MARK_FILL || self.holy(t) {
                    return u.idle();
                }
                u.anim = A_WORK;
                self.work[t] += 4 + 2 * (u.zeal > 0) as u8;
                if self.work[t] >= 100 {
                    self.set_tile(t, CLAIMED);
                    // Gleich weiter mit dem nächsten Feld, bis hier alles besetzt ist
                    let next = nearest(n, &self.map, at, 10, |t, _| (self.map[t] == FLOOR && self.mark[t] == 0 && self.claims[t] == 0 && !self.holy(t) && [t - 1, t + 1, t - n, t + n].iter().any(|&j| matches!(self.map[j], CLAIMED | HEART))).then_some(0));
                    if let Some((t, path)) = next.filter(|_| u.evac == 0) {
                        self.claims[t] += 1;
                        (u.tile, u.path, u.timer) = (t as u16, path, 0);
                    } else {
                        u.idle();
                    }
                }
            }
            T_WALL => {
                if self.map[t] != EARTH || self.mark[t] != 0 || !beside {
                    return u.idle();
                }
                self.face_tile(u);
                u.anim = A_WORK;
                // Halb gegrabene Wände werden dabei mitgeflickt
                self.work[t] += 2;
                if self.work[t] >= 100 {
                    self.set_tile(t, WALL);
                    u.idle();
                }
            }
            T_PICK => {
                if at == t && self.loose[t] > 0 {
                    let k = self.loose[t].min(CARRY.saturating_sub(u.carry));
                    self.loose[t] -= k;
                    u.carry += k;
                    self.objs = true;
                }
                u.idle();
            }
            T_BUILD => {
                if at != t || self.trap[t] == 0 || self.trap_t[t] == WRECK {
                    return u.idle();
                }
                u.anim = A_WORK;
                if self.trap_t[t] == UNBUILT {
                    self.work[t] += 2;
                    if self.work[t] >= 100 {
                        self.work[t] = 0;
                        self.finish_trap(t);
                        self.event(E_BUILD, x, z, 0.0);
                        u.idle();
                    }
                } else if gate(self.map[t]) && self.hp[t] < tile_hp(self.map[t]) {
                    self.hp[t] = (self.hp[t] + 8).min(tile_hp(self.map[t]));
                } else {
                    u.idle();
                }
            }
            T_TRAIN => {
                if self.room[at] != R_TRAIN || u.timer > 400 || u.level >= self.train_cap() {
                    return u.idle();
                }
                u.anim = A_HIT;
                u.timer += 1;
                let eff = self.rooms.get(self.room_id[at] as usize).map_or(0.5, |r| r.eff);
                Self::learn(&mut us[i], 0.1 * eff, &mut self.events);
            }
            T_STORE => {
                if self.free_store(t) && at == t {
                    let k = (u.carry as u32).min(self.store_cap(t) - self.store[t] as u32);
                    self.store[t] += k as u16;
                    u.carry -= k as u16;
                    self.objs = true;
                    self.event(E_LOOT, x, z, k as f32);
                } else if self.dh[at] == 1 && self.heart_gold < HEART_CAP {
                    let k = (u.carry as u32).min(HEART_CAP - self.heart_gold);
                    self.heart_gold += k;
                    u.carry -= k as u16;
                    self.event(E_LOOT, x, z, k as f32);
                }
                u.idle();
            }
            T_EVAC => self.settle_evac(u),
            T_WANDER => {
                u.task = T_IDLE;
                u.think = u.think.min(20);
            }
            // Raucherpause, wenn es etwas gibt
            T_IDLE if self.stock.jars + self.stock.dry > 0 && crate::halle::hash(u.id as usize * 7, (self.tick / 300) as usize) % 4 == 0 => u.anim = A_SMOKE,
            _ => {}
        }
    }

    /// Schüttet das Feld zu, wenn niemand darauf steht und niemand abgeschnitten wird.
    fn try_fill(&mut self, us: &mut [Unit], worker: usize, t: usize) {
        let n = self.n;
        let (tx, tz) = ((t % n) as f32, (t / n) as f32);
        let on = |u: &Unit| {
            let r = 0.15;
            u.x > tx - r && u.x < tx + 1.0 + r && u.z > tz - r && u.z < tz + 1.0 + r
        };
        let mut after = vec![];
        heart_field(n, &self.map, Some(t), &mut after);
        let mut wait = false;
        for (k, u) in us.iter_mut().enumerate() {
            if u.held || u.hp <= 0.0 || (u.kind == LORD && matches!(self.lord.state, SEAT | DEAD)) {
                continue;
            }
            let at = u.at(n);
            if on(u) {
                wait = true;
                if matches!(u.task, T_DOWN | T_FAINT) {
                    continue;
                }
                if k == worker {
                    // Der Arbeiter tritt selbst einen Schritt zurück
                    let (dx, dz) = (u.x - tx - 0.5, u.z - tz - 0.5);
                    if dx.abs() > dz.abs() { u.x += 0.05 * dx.signum() } else { u.z += 0.05 * dz.signum() }
                } else if !hero(u.kind) && u.kind != LORD {
                    (u.evac, u.evac_at) = (100, t as u16);
                }
            } else if !hero(u.kind) && self.dh[at] != FAR && after[at] == FAR {
                wait = true;
                if u.kind != LORD {
                    (u.evac, u.evac_at) = (100, t as u16);
                }
            }
        }
        if wait {
            self.notice(1, E_EVAC, tx + 0.5, tz + 0.5);
            return;
        }
        if !self.spend(FILL_COST) {
            us[worker].idle();
            return self.notice(2, E_NOGOLD, tx, tz);
        }
        let gold = std::mem::take(&mut self.loose[t]) as u32;
        if gold > 0 {
            self.drop_gold(us[worker].at(n), gold);
        }
        self.corpses.retain(|c| c.z as usize * n + c.x as usize != t);
        while let Some(k) = self.drops.iter().position(|c| c.z as usize * n + c.x as usize == t) {
            if self.drops[k].kind != G_ITEM {
                self.drops.remove(k);
                continue;
            }
            self.take_item(k);
        }
        self.set_tile(t, EARTH);
        self.stats.filled += 1;
        self.event(E_FILLED, tx + 0.5, tz + 0.5, 0.0);
        us[worker].idle();
        // Der Wegplan der Arbeiter muss im nächsten Tick schon stimmen
        self.dh = after;
    }

    fn act_creature(&mut self, us: &mut Vec<Unit>, i: usize) {
        us[i].bare = us[i].bare.saturating_sub(1);
        let n = self.n;
        let max = us[i].max_hp();
        let u = &mut us[i];
        u.anim = A_IDLE;
        u.hunger = (u.hunger + if u.has(TR_GLUTTON) { 0.02 } else { 0.014 }).min(100.0);
        if u.task != T_SLEEP {
            u.tired = (u.tired + if u.has(TR_LAZY) { 0.013 } else { 0.0105 }).min(100.0);
        }
        u.hp = (u.hp + 0.01 + u.perk.regen).min(max);
        // Zufriedenheit
        let mut m = 0.006;
        if u.hunger > 90.0 {
            m = -0.02;
            self.notice(3, E_HUNGRY, u.x, u.z);
        } else if u.bed == 0 && u.tired > 85.0 {
            m = -0.012;
            self.notice(4, E_NOBED, u.x, u.z);
        } else if u.owed > 0 {
            m = if u.has(TR_GREEDY) { -0.015 } else { -0.008 };
        }
        u.mood = (u.mood + m).clamp(0.0, 100.0);
        if Self::stoned(u) {
            let (x, z, id) = (u.x, u.z, u.id as f32);
            self.event(E_COLD, x, z, id);
        }
        let u = &mut us[i];
        if u.mood <= 0.0 && !u.leaving {
            u.leaving = true;
            u.idle();
            self.event(E_LEAVE, u.x, u.z, u.kind as f32);
        }
        if u.evac > 0 {
            u.evac -= 1;
            if u.task != T_EVAC {
                u.think = 0;
            }
        }
        if u.task == T_FIGHT {
            return self.fight(us, i);
        }
        if u.task == T_QUARREL {
            return self.quarrel(us, i);
        }
        let u = &mut us[i];
        if (u.task == T_IDLE || (u.task == T_RALLY && u.path.is_empty())) && rng(&mut u.rng) % 70 == 0 {
            // Herumstehen heißt nicht starren: ab und zu den Kopf wenden
            let (a, b) = ((rng(&mut u.rng) % 200) as f32 / 100.0 - 1.0, (rng(&mut u.rng) % 200) as f32 / 100.0 - 1.0);
            let l = a.hypot(b);
            if l > 0.1 {
                (u.dx, u.dz) = (a / l, b / l);
            }
        }
        if !self.follow(u) {
            return;
        }
        let t = u.tile as usize;
        let at = u.at(n);
        let eff = self.rooms.get(self.room_id[at] as usize).map_or(0.5, |r| r.eff) * if u.task == T_SLEEP { 1.0 } else { u.drive() } * if u.irk > 0 { 0.65 } else { 1.0 };
        if u.target == MOVING {
            u.target = 0;
            let (x, z, id) = (u.x, u.z, u.id as f32);
            self.event(E_MOVE, x, z, id);
        }
        let u = &mut us[i];
        u.timer = u.timer.saturating_add(1);
        match u.task {
            T_SLEEP => {
                u.anim = A_SLEEP;
                let k = if self.room[at] == R_LAIR { eff } else { 0.3 };
                u.tired = (u.tired - 0.12 * k).max(0.0);
                u.hp = (u.hp + max * 0.0012 * k).min(max);
                if u.tired <= 1.0 && (u.hp >= max * 0.98 || u.timer > 1200) {
                    u.idle();
                }
            }
            T_EAT => {
                if !matches!(self.room[t], R_FARM | R_PANTRY) || self.store[t] == 0 || at != t {
                    return u.idle();
                }
                u.anim = A_WORK;
                if u.timer > 40 {
                    let meat = split(self.store[t]).1 > 0;
                    self.store[t] -= if meat { 256 } else { 1 };
                    self.objs = true;
                    u.hunger = (u.hunger - if meat { 65.0 } else { 45.0 }).max(0.0);
                    u.mood = (u.mood + if meat { RAW_MEAT } else { RAW_SHROOM }).clamp(1.0, 100.0);
                    u.idle();
                    let (x, z) = (u.x, u.z);
                    self.event(E_EAT, x, z, if meat { 1.0 } else { 3.0 });
                    if !meat {
                        self.notice(6, E_RAW, x, z);
                    }
                }
            }
            T_LOUNGE => self.lounge(us, i),
            T_DINE => {
                // Setzt sich und bestellt gleich
                if self.bar[at] != crate::kneipe::B_GUEST || self.stock.meals == 0 {
                    return u.idle();
                }
                (u.task, u.timer, u.wait) = (T_LOUNGE, 0, 0);
                u.order = if self.stock.roast > 0 { crate::kneipe::MEAT } else { crate::kneipe::BEER };
            }
            T_PARTY => {
                if self.bar[at] != crate::kneipe::B_GUEST || u.purse == 0 || u.timer > 400 || u.hunger > 80.0 || u.mood >= 98.0 {
                    return u.idle();
                }
                u.anim = A_PARTY;
                if u.timer % 40 == 0 {
                    let pay = u.purse.min(1 + u.level as u16 / 3);
                    u.purse -= pay;
                    self.stats.tavern += pay as u32;
                    u.mood = (u.mood + 3.0).min(100.0);
                    if u.want == W_PARTY {
                        please(u);
                        self.events.push(Event { code: E_PLEASED, x: u.x, z: u.z, a: u.id as f32 });
                    }
                    let (x, z, k) = (u.x, u.z, u.kind as f32);
                    self.income(pay as u32);
                    self.event(E_CHEERS, x, z, k);
                }
            }
            T_FORGE => {
                if self.room[at] != R_SMITH || u.timer > 1600 || u.hunger > 80.0 || u.tired > 80.0 {
                    return u.idle();
                }
                u.anim = A_WORK;
                let u = std::mem::take(&mut us[i]);
                let busy = self.hammer(&u, eff);
                us[i] = u;
                if !busy {
                    return us[i].idle();
                }
                if us[i].level < 4 {
                    Self::learn(&mut us[i], 0.03, &mut self.events);
                }
            }
            T_CORPSE => {
                let k = self.corpses.iter().position(|c| c.z as usize * n + c.x as usize == at && hero(c.kind));
                let Some(k) = k else { return u.idle() };
                u.anim = A_WORK;
                if u.timer > 60 {
                    self.corpses.remove(k);
                    u.hunger = (u.hunger - 75.0).max(0.0);
                    u.mood = (u.mood + RAW_MEAT).min(100.0);
                    if u.want == W_MEAT {
                        please(u);
                    }
                    self.event(E_EAT, u.x, u.z, 1.0);
                    u.idle();
                }
            }
            T_TRAIN => {
                if self.room[at] != R_TRAIN || u.timer > 1200 || u.hunger > 80.0 || u.tired > 80.0 || u.level >= self.train_cap() {
                    return u.idle();
                }
                u.anim = A_HIT;
                // Der nächste Sold geht vor
                if u.timer % 30 == 0 && ((creature(u.kind) && self.gold() < self.stock.payroll) || !self.spend(1)) {
                    return us[i].idle();
                }
                Self::learn(&mut us[i], 0.12 * eff, &mut self.events);
            }
            T_OATH => {
                let c = n as f32 / 2.0 + 0.5;
                Self::face(u, c, c);
                if u.vow == 1 {
                    u.vow = 2;
                    u.begin(crate::kampf::C_OATH, OATH_TIME);
                    let (x, z, id) = (u.x, u.z, u.id as f32);
                    self.event(E_OATH, x, z, id);
                } else {
                    // Geschworen, oder dabei gestört worden: beides zählt
                    (u.vow, u.spite) = (0, 0.0);
                    u.mood = (u.mood + 12.0).min(100.0);
                    u.idle();
                    let (x, z, id) = (u.x, u.z, u.id as f32);
                    self.event(E_SWORN, x, z, id);
                }
            }
            T_STUDY => {
                if self.room[at] != R_LIBRARY || u.timer > 1600 || u.hunger > 80.0 || u.tired > 80.0 || !self.research_open() {
                    return u.idle();
                }
                u.anim = A_WORK;
                self.study(0.05 * eff * level_factor(u.level));
                if u.level < 4 {
                    Self::learn(&mut us[i], 0.03, &mut self.events);
                }
            }
            T_CRAFT => {
                if self.room[at] != R_SMITH || u.timer > 1600 || u.hunger > 80.0 || u.tired > 80.0 || !self.craft_ready() {
                    return u.idle();
                }
                u.anim = A_WORK;
                let k = if u.kind == ROSTKNECHT { 0.01 } else { 0.005 };
                let old = self.parts as u32;
                self.parts = (self.parts + k * eff * level_factor(u.level)).min(self.parts_cap());
                if self.parts as u32 > old {
                    self.event(E_READY, u.x, u.z, 0.0);
                }
                if u.level < 4 {
                    Self::learn(&mut us[i], 0.03, &mut self.events);
                }
            }
            T_BOUND => {
                let mut u = std::mem::take(&mut us[i]);
                self.own_rack(&mut u);
                if u.kind == DOMINA {
                    Self::learn(&mut u, 0.05, &mut self.events);
                }
                us[i] = u;
            }
            T_TORMENT => {
                let there = self.stock.racks.contains(&t) && at == t;
                if !there || u.timer > 1600 || u.hunger > 85.0 || u.tired > 85.0 {
                    return u.idle();
                }
                // Neben dem Gerät stehen, nicht darauf
                let (cx, cz) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
                u.x += (cx - u.x) * 0.2;
                u.z += (cz + 0.36 - u.z) * 0.2;
                (u.dx, u.dz, u.anim) = (0.0, -1.0, A_HIT);
                u.mood = (u.mood + 0.02).min(100.0);
                if u.level < 5 {
                    Self::learn(&mut us[i], 0.04, &mut self.events);
                }
            }
            T_GEAR => {
                u.anim = A_WORK;
                if u.timer > 15 {
                    let mut u = std::mem::take(&mut us[i]);
                    if let Some(k) = self.wish(&u).filter(|&k| self.stash[k].at == 0 || self.stash[k].at as usize == at) {
                        self.hand_out(&mut u, k);
                        self.event(E_EQUIP, u.x, u.z, u.kind as f32);
                        if u.want == W_GEAR {
                            please(&mut u);
                            self.event(E_PLEASED, u.x, u.z, u.id as f32);
                        }
                    }
                    u.idle();
                    us[i] = u;
                }
            }
            T_LEAVE => {
                // Die Ausrüstung bleibt hier
                u.gear.iter_mut().for_each(|i| i.since = 0);
                self.stash.append(&mut u.gear);
                self.stats.left += 1;
                u.hp = -1.0;
                u.kind |= 0x80; // verlässt den Dungeon, kein Todesfall
            }
            T_EVAC => self.settle_evac(u),
            T_WANDER => {
                u.task = T_IDLE;
                u.think = 20 + (rng(&mut u.rng) % 110) as u16;
            }
            T_FLEE => u.idle(),
            T_GRAB => {
                let mut u = std::mem::take(&mut us[i]);
                self.grab_loot(&mut u);
                us[i] = u;
            }
            T_DREAM => {
                let me = (u.x, u.z, u.id);
                let j = us.iter().position(|o| o.id != me.2 && creature(o.kind) && o.task == T_SLEEP && (o.x - me.0).hypot(o.z - me.1) < 0.9);
                let u = &mut us[i];
                if j.is_none() || u.hunger <= 2.0 || u.timer > 900 {
                    return u.idle();
                }
                u.hunger = (u.hunger - 0.11).max(0.0);
                u.mood = (u.mood + 0.01).min(100.0);
                // Wer so besucht wird, wacht schlecht gelaunt auf
                let o = &mut us[j.unwrap()];
                o.mood = (o.mood - 0.012).max(5.0);
            }
            _ => {}
        }
    }

    pub(crate) fn study(&mut self, pts: f32) {
        let Some(&step) = RESEARCH.get(self.research as usize) else { return };
        self.research_pts += pts;
        if self.research_pts >= RESEARCH_COST {
            self.research_pts -= RESEARCH_COST;
            self.research += 1;
            self.event(E_RESEARCH, 0.0, 0.0, step as f32);
        }
    }

    pub fn learn(u: &mut Unit, pts: f32, ev: &mut Vec<Event>) {
        if u.level >= MAX_LEVEL {
            return;
        }
        u.exp += pts;
        if u.exp >= exp_need(u.level) {
            u.exp -= exp_need(u.level);
            let f = u.hp / u.max_hp();
            u.level += 1;
            u.hp = u.max_hp() * f;
            ev.push(Event { code: E_LEVEL, x: u.x, z: u.z, a: u.kind as f32 });
        }
    }

    pub fn hurt(&mut self, us: &mut [Unit], j: usize, mut dmg: f32, by: u32) {
        // Während eines Todesstoßes ist niemand verwundbar
        if us[j].hp <= 0.0 || self.finale.n > 0 || us[j].fainted() || us[j].sacred && us[j].threat() {
            return;
        }
        dmg /= 1.0 + us[j].perk.armor;
        if us[j].bless > 0 {
            dmg *= 0.75;
        }
        if dmg >= us[j].hp && self.begin_finale(us, j, by) {
            return;
        }
        let v = &mut us[j];
        v.hp -= dmg;
        v.flash = 3;
        if by > 0 {
            v.by = by;
        }
        // Wer geschlagen wird, wehrt sich sofort
        if v.kind != LORD && v.kind != WORKER && v.task != T_FIGHT && v.evac == 0 {
            v.think = 0;
            if matches!(v.task, T_SLEEP | T_EAT | T_TRAIN | T_STUDY | T_CORPSE | T_CRAFT | T_GEAR | T_FORGE | T_DINE | T_PARTY | T_LOUNGE | T_TORMENT | T_DREAM | T_RALLY | T_OATH) {
                (v.order, v.mug, v.mug_t) = (0, 0, 0);
                v.task = T_IDLE;
                v.path.clear();
            }
        }
        let (x, z, dead, lv) = (v.x, v.z, v.hp <= 0.0, v.level);
        // Art, dazu der Schaden als Hunderter
        self.event(E_HIT, x, z, v.kind as f32 + 100.0 * dmg.round().clamp(0.0, 9999.0));
        if let Ok(k) = us.binary_search_by_key(&by, |u| u.id) {
            if dead && us[k].kind == ORK && us[k].hp > 0.0 {
                // Blutrausch: Jeder Tote macht ihn schneller und stopft ein paar Löcher
                let o = &mut us[k];
                (o.fury, o.rush, o.cd) = (180, o.rush | 2, 0);
                o.hp = (o.hp + o.max_hp() * 0.2).min(o.max_hp());
                self.event(E_FURY, us[k].x, us[k].z, ORK as f32);
            }
            if dead && us[k].kind == SCHURKE {
                // Der Schurke findet auch, was andere übersehen
                let mut o = std::mem::take(&mut us[k]);
                self.pocket(&mut o, 15 + 6 * lv as u32);
                us[k] = o;
            }
            us[k].kills = us[k].kills.saturating_add(dead as u16);
            if us[k].want == W_FIGHT {
                please(&mut us[k]);
                self.event(E_PLEASED, us[k].x, us[k].z, us[k].id as f32);
            }
            if !hero(us[k].kind) {
                Self::learn(&mut us[k], dmg * 0.35 + if dead { 10.0 * lv as f32 } else { 0.0 }, &mut self.events);
            }
        }
    }

    fn act_hero(&mut self, us: &mut Vec<Unit>, i: usize) {
        let n = self.n;
        us[i].anim = A_IDLE;
        // Der Schutz des gesegneten Bodens endet an seinem Rand
        if us[i].sacred && us[i].task != T_GATHER && (!self.holy(us[i].at(n)) || self.tick.saturating_sub(us[i].since) > 20 * 30) {
            us[i].sacred = false;
        }
        if us[i].task == T_FIGHT && us[i].fear == 0 {
            return self.fight(us, i);
        }
        if self.hero_errand(us, i) {
            return;
        }
        let u = &mut us[i];
        let at = u.at(n);
        let deep = self.dh[at];
        if let Some(b) = self.bands.iter_mut().find(|b| b.no == u.band) {
            b.watch.near = b.watch.near.min(deep);
        }
        if u.pack.is_empty() && !self.drops.is_empty() {
            if let Some(k) = self.drops.iter().position(|d| d.kind == G_ITEM && d.z as usize * n + d.x as usize == at) {
                u.pack.push(self.drops.remove(k));
                let (x, z, k) = (u.x, u.z, u.kind as f32);
                self.event(E_ROBBED, x, z, k);
            }
        }
        let u = &mut us[i];
        let c = n as f32 / 2.0 + 0.5;
        let near = (u.x - c).abs().max((u.z - c).abs());
        if near < 3.5 {
            // Am Herz angekommen
            Self::face(u, c, c);
            u.anim = if u.cd > 8 { A_HIT } else { A_IDLE };
            if u.cd == 0 && self.finale.n == 0 {
                u.cd = def(u.kind).cd;
                let mob = if u.rank == crate::erzaehler::MOB { 0.6 } else { 1.0 };
                // Mehr als eine Handvoll kommt nicht zugleich an die Adern heran
                self.heart_hp -= def(u.kind).dmg * level_factor(u.level) * mob * (5.0 / self.crowd.max(5) as f32);
                self.alarm = 160;
                let (x, z) = (u.x, u.z);
                self.event(E_HEART, x, z, 0.0);
            }
            return;
        }
        if us[i].task == T_MARCH {
            if self.lagging(us, i) {
                us[i].wait += 1;
                return;
            }
            if self.tick % 3 == 0 {
                us[i].wait = us[i].wait.saturating_sub(1);
            }
        }
        let u = &mut us[i];
        // Stollenbrecher nehmen die Abkürzung durch die Wand, wenn sie sich lohnt
        let free = self.hh[at] != FAR && !(u.kind == DIGGER && (self.dig[at] as u32) + 6 < self.hh[at] as u32);
        // Kräftige und Erfahrene schlagen Barrikaden auch mal ein, statt um sie herumzulaufen. Engel fliegen darüber.
        let wings = flies(u.kind);
        let smash = u.id % 3 == 0 && (u.level >= 5 || u.rank == crate::erzaehler::ELITE || crate::arten::heavy(u.kind));
        let toll = |t: u8| if fence(t) && (wings || smash) { 2 } else { dig_cost(t) as u32 };
        let mut next = at;
        if free {
            // Offener Weg: billigster Nachbar, diagonal nur ohne Ecken und Türen
            let mut best = u32::MAX;
            for (dx, dy) in [(0i32, -1i32), (1, 0), (0, 1), (-1, 0), (1, -1), (1, 1), (-1, 1), (-1, -1)] {
                let j = (at as i32 + dy * n as i32 + dx) as usize;
                let plain = |t: usize| walk(self.map[t]) && !gate(self.map[t]);
                let ok = dx == 0 || dy == 0 || (plain(j) && plain((at as i32 + dx) as usize) && plain((at as i32 + dy * n as i32) as usize));
                if ok && self.hh[j] != FAR {
                    let trap = if self.known[j] > 0 && self.map[j] == CLAIMED { crate::fallen::dread(self.trap[j]) as u32 } else { 0 };
                    let k = self.hh[j] as u32 * 2 + (toll(self.map[j]) + trap) * if dx == 0 || dy == 0 { 2 } else { 3 };
                    if k < best {
                        best = k;
                        next = j;
                    }
                }
            }
            if self.map[at] != HEART && !fence(self.map[at]) && self.hh[next] >= self.hh[at] {
                next = at;
            }
        } else {
            let mut best = u32::MAX;
            for j in [at - 1, at + 1, at - n, at + n] {
                if self.dig[j] != FAR {
                    let k = self.dig[j] as u32 + dig_cost(self.map[j]).max(1) as u32;
                    if k < best {
                        best = k;
                        next = j;
                    }
                }
            }
        }
        if next == at {
            return;
        }
        if self.tinker(&mut us[i], next) {
            return;
        }
        let u = &mut us[i];
        let (tx, tz) = ((next % n) as f32 + 0.5, (next / n) as f32 + 0.5);
        if (walk(self.map[next]) && (!gate(self.map[next]) || wings && fence(self.map[next]))) || self.map[next] == HEART {
            let (x, z) = (tx + u.ox, tz + u.oz);
            let (dx, dz) = (x - u.x, z - u.z);
            let l = (dx * dx + dz * dz).sqrt().max(1e-3);
            self.head(u, dx / l, dz / l, 1.0);
        } else {
            // Kein offener Weg: durchgraben
            let (cx, cz) = ((at % n) as f32 + 0.5, (at / n) as f32 + 0.5);
            let (dx, dz) = (cx + (tx - cx) * 0.2 - u.x, cz + (tz - cz) * 0.2 - u.z);
            let l = (dx * dx + dz * dz).sqrt();
            if l > 0.3 {
                return self.head(u, dx / l, dz / l, l);
            }
            Self::face(u, tx, tz);
            if gate(self.map[next]) {
                // Tür oder Barrikade einschlagen
                u.anim = if u.cd > 8 { A_HIT } else { A_IDLE };
                if u.cd == 0 {
                    u.cd = def(u.kind).cd;
                    let k = def(u.kind).dmg * level_factor(u.level) * if u.kind == DIGGER { 5.0 } else { 2.0 };
                    self.hp[next] = self.hp[next].saturating_sub(k as u16);
                    self.event(E_BASH, tx, tz, 0.0);
                    if self.hp[next] == 0 {
                        self.set_tile(next, CLAIMED);
                        self.wreck(next);
                        self.event(E_DUG, tx, tz, 2.0);
                    }
                }
                return;
            }
            u.anim = A_WORK;
            self.hp[next] = self.hp[next].saturating_sub(if u.kind == DIGGER { 8 } else { 2 });
            if self.map[next] == WALL {
                self.notice(5, E_BREACH, tx, tz);
            }
            if self.hp[next] == 0 {
                let gold = if self.map[next] == GOLD { 100 } else { 0 };
                self.set_tile(next, FLOOR);
                if gold > 0 {
                    self.drop_gold(next, gold);
                }
                self.event(E_DUG, tx, tz, 1.0);
            }
        }
    }

    /// Alles, was Helden außer Marschieren und Kämpfen tun. true, wenn der Tick damit erledigt ist.
    fn hero_errand(&mut self, us: &mut [Unit], i: usize) -> bool {
        let n = self.n;
        let at = us[i].at(n);
        let u = &mut us[i];
        match u.task {
            T_DOWN => {
                u.anim = A_SLEEP;
                u.timer = u.timer.saturating_sub(1);
                if u.timer == 0 {
                    u.hp = 0.0;
                }
            }
            T_BOUND => {
                let mut u = std::mem::take(&mut us[i]);
                self.bound(&mut u);
                us[i] = u;
            }
            T_JAIL => {
                if self.room[at] != R_PRISON {
                    // Zelle verkauft: Der Gefangene greift wieder an
                    u.task = T_MARCH;
                    u.think = 0;
                    self.event(E_ESCAPED, u.x, u.z, u.kind as f32);
                }
            }
            T_GATHER => {
                let mut u = std::mem::take(&mut us[i]);
                self.muster(us, &mut u);
                us[i] = u;
            }
            T_FREED | T_ESCAPE => {
                u.timer = u.timer.saturating_add(1);
                let done = self.follow(u) && (self.map[at] == STAIRS || u.timer > 100);
                if done || (u.path.is_empty() && u.timer > 400) {
                    let (x, z) = (u.x, u.z);
                    if u.task == T_ESCAPE {
                        self.stats.stolen += u.carry as u32;
                        self.add_fame(F_THIEF, 3.0);
                        self.event(E_STOLEN, x, z, us[i].carry as f32);
                    } else if !u.leaving {
                        let u = us[i].clone();
                        self.gone_home(&u);
                    }
                    us[i].hp = -1.0;
                    us[i].kind |= 0x80;
                }
            }
            T_ROUT => {
                if u.fear == 0 {
                    (u.task, u.think) = (T_MARCH, 0);
                    u.path.clear();
                    return true;
                }
                if !self.follow(u) {
                    return true;
                }
                if self.map[at] == STAIRS && u.fear == ROUTED {
                    let (x, z, k) = (u.x, u.z, u.kind as f32);
                    // Wer entkommt, erzählt zu Hause auch von den Fallen
                    self.told = true;
                    self.add_fame(F_FLED, 1.0);
                    self.event(E_FLED, x, z, k);
                    us[i].hp = -1.0;
                    us[i].kind |= 0x80;
                } else {
                    u.think = u.think.min(4);
                }
            }
            T_RESCUE => {
                if let Some(&next) = u.path.last() {
                    if self.tinker(u, next as usize) {
                        return true;
                    }
                }
                if self.follow(u) {
                    self.rescue(us, i);
                }
            }
            T_STEAL => {
                if let Some(&next) = u.path.last() {
                    if self.tinker(u, next as usize) {
                        return true;
                    }
                }
                if !self.follow(u) {
                    return true;
                }
                let t = u.tile as usize;
                if at != t || (self.store[t] == 0 && self.loose[t] == 0) {
                    u.think = 0;
                    u.task = T_MARCH;
                    return true;
                }
                u.anim = A_WORK;
                u.timer += 1;
                if u.timer > 50 {
                    let want = 60 + 30 * u.level as u16;
                    let k = self.loose[t].min(want);
                    self.loose[t] -= k;
                    u.carry += k;
                    if self.room[t] == R_TREASURY {
                        let k = self.store[t].min(want.saturating_sub(u.carry));
                        self.store[t] -= k;
                        u.carry += k;
                    }
                    self.objs = true;
                    u.think = 0;
                    let (x, z, k) = (u.x, u.z, u.carry as f32);
                    self.event(E_GRAB, x, z, k);
                }
            }
            T_HEAL => {
                let id = u.target;
                let Some(j) = us.binary_search_by_key(&id, |u| u.id).ok().filter(|&j| us[j].threat() && us[j].hp < us[j].max_hp()) else {
                    us[i].task = T_MARCH;
                    us[i].think = 0;
                    return true;
                };
                let q = dist(&us[i], &us[j]);
                if q > 2.5 {
                    self.follow(&mut us[i]);
                } else {
                    let (x, z) = (us[j].x, us[j].z);
                    let u = &mut us[i];
                    Self::face(u, x, z);
                    u.anim = A_HIT;
                    if u.cd == 0 {
                        u.cd = 40;
                        let add = 16.0 * level_factor(u.level);
                        us[j].hp = (us[j].hp + add).min(us[j].max_hp());
                        self.event(E_HEAL, x, z, 0.0);
                    }
                }
            }
            _ => return false,
        }
        true
    }

    fn act_lord(&mut self, us: &mut [Unit]) {
        let n = self.n;
        let mut l = self.lord;
        let max = us[0].max_hp();
        l.fire = l.fire.saturating_sub(1);
        l.heal = l.heal.saturating_sub(1);
        l.wave = l.wave.saturating_sub(1);
        l.mana = (l.mana + 0.2 * (1.0 + us[0].perk.mana)).min(100.0);
        let (fx, fz) = self.front();
        let u = &mut us[0];
        u.anim = A_IDLE;
        match l.state {
            EGO => {
                u.hp = (u.hp + 0.01 + u.perk.regen).min(max);
                // Am Herz füllen sich die Tränke, solange kein Held im Dungeon steht
                if l.flask < FLASKS && !self.raid && self.tick % 60 == 0 && self.dh[u.at(n)] < 3 {
                    l.flask += 1;
                    self.event(E_READY, u.x, u.z, 1.0);
                }
                // Der Lord hebt auf, worüber er läuft
                let (x, z, t) = (u.x, u.z, u.at(n));
                if let Some(k) = self.drops.iter().position(|d| d.kind == G_ITEM && (d.x - x).abs() + (d.z - z).abs() < 0.45) {
                    self.take_item(k);
                }
                if self.loose[t] > 0 && self.gold() < self.gold_cap {
                    let k = std::mem::take(&mut self.loose[t]) as u32;
                    self.income(k);
                    self.event(E_LOOT, x, z, k as f32);
                }
                self.command_lord(us, &mut l);
            }
            RETURN => {
                if u.path.is_empty() {
                    let at = u.at(n);
                    let front = fz as usize * n + fx as usize;
                    let way = nearest(n, &self.map, at, FAR, |t, _| if t == front { Some(0) } else { (self.dh[t] == 1).then_some(8) });
                    match way {
                        Some((_, p)) if !p.is_empty() => u.path = p,
                        _ => {
                            l.state = SEAT;
                            u.path.clear();
                        }
                    }
                }
                if l.state == RETURN && self.follow(u) {
                    l.state = SEAT;
                }
            }
            SEAT => {
                (u.x, u.z, u.dx, u.dz) = (fx, fz, 0.0, 1.0);
                l.flask = (l.flask + (self.tick % 30 == 0) as u8).min(FLASKS);
                u.hp = (u.hp + 0.35).min(max);
            }
            _ => {}
        }
        self.lord = l;
    }

    // ---- Bewegen ----

    fn move_all(&mut self, us: &mut [Unit], par: bool) {
        let n = self.n;
        // Position, Radius und Seite als Kopie, damit parallel gelesen werden kann
        let snap: Vec<(f32, f32, f32, bool)> = us
            .iter()
            .map(|u| {
                let solid = u.hp > 0.0 && !u.held && !matches!(u.task, T_DOWN | T_BOUND | T_FAINT) && (u.kind != LORD || matches!(self.lord.state, EGO | RETURN));
                (u.x, u.z, if solid { def(u.kind).radius * if u.task == T_FIGHT { 1.7 } else { 1.0 } } else { 0.0 }, u.threat())
            })
            .collect();
        let cells = &mut self.grid_start;
        cells.fill(0);
        let cell = |x: f32, z: f32| z as usize * n + x as usize;
        for s in &snap {
            cells[cell(s.0, s.1) + 1] += 1;
        }
        for i in 0..n * n {
            cells[i + 1] += cells[i];
        }
        self.grid_items.resize(us.len(), 0);
        for (i, s) in snap.iter().enumerate().rev() {
            let e = &mut cells[cell(s.0, s.1) + 1];
            *e -= 1;
            self.grid_items[*e as usize] = i as u32;
        }
        cells[n * n + 1] = us.len() as u32;
        let me = &*self;
        let (map, start, items) = (&self.map, &self.grid_start, &self.grid_items);
        each_mut(par && self.grid_items.len() > 600, 64, us, |i, u| {
            if u.fling > 0 && u.fling != crate::element::SMASHED {
                if u.hold == 0 && !u.still_now {
                    me.soar(u);
                }
                return;
            }
            if u.held || u.hp <= 0.0 || u.kind == LORD || matches!(u.task, T_DOWN | T_JAIL | T_FAINT) || (u.task == T_BOUND && (hero(u.kind) || u.path.is_empty())) {
                if u.kind == LORD && snap[i].2 > 0.0 {
                    // Gegner stehen im Weg, durch sie hindurch geht es nur mit einer Rolle
                    let free = u.hold == 0 && !u.still_now;
                    let (mut px, mut pz) = if free { (u.kx, u.kz) } else { (0.0, 0.0) };
                    if u.act != crate::kampf::C_ROLL {
                        for s in snap.iter().filter(|s| s.3) {
                            let (ex, ez) = (u.x - s.0, u.z - s.1);
                            let (l, m) = (ex.hypot(ez), snap[i].2 + s.2 * 0.6);
                            if l < m && l > 1e-3 {
                                px += ex / l * (m - l) * 0.5;
                                pz += ez / l * (m - l) * 0.5;
                            }
                        }
                    }
                    slide(n, map, &mut u.x, &mut u.z, (u.vx + px).clamp(-0.2, 0.2), (u.vz + pz).clamp(-0.2, 0.2), 0.08, true);
                    if free {
                        (u.kx, u.kz) = (u.kx * 0.62, u.kz * 0.62);
                    }
                    me.bump(u);
                }
                return;
            }
            let (x, z, r, _) = snap[i];
            let c = cell(x, z);
            let (mut px, mut pz) = (0.0, 0.0);
            for row in [c - n, c, c + n] {
                // Nach dem Rückwärtslauf beginnt Zelle k bei start[k + 1]
                let (a, b) = (start[row] as usize, start[row + 3] as usize);
                for &k in &items[a..b.max(a)] {
                    let (ox, oz, or, _) = snap[k as usize];
                    let (ex, ez) = (x - ox, z - oz);
                    let q = ex * ex + ez * ez;
                    let m = (r + or) * 0.9;
                    if k as usize != i && or > 0.0 && q < m * m {
                        let l = q.sqrt();
                        let p = (m - l) * 0.25;
                        let (nx, nz) = if l > 1e-3 { (ex / l, ez / l) } else if (k as usize) < i { (1.0, 0.0) } else { (-1.0, 0.0) };
                        // Leichter Drall löst Gegenverkehr in engen Gängen auf
                        px += (nx - nz * 0.4) * p;
                        pz += (nz + nx * 0.4) * p;
                    }
                }
            }
            let (ox, oz) = (u.x, u.z);
            let still = matches!(u.anim, A_SLEEP | A_WORK);
            let k = if still { 0.3 } else { 1.0 };
            let v = 0.2;
            // Erst steht das Bild, dann fliegt der Getroffene
            let free = u.hold == 0 && !u.still_now;
            let (kx, kz) = if free { (u.kx, u.kz) } else { (0.0, 0.0) };
            slide(n, map, &mut u.x, &mut u.z, (u.vx + px * k + kx).clamp(-v, v), (u.vz + pz * k + kz).clamp(-v, v), 0.07, !hero(u.kind) || u.task == T_FREED || gate(map[c]) || flies(u.kind) && ![c - 1, c + 1, c - n, c + n].iter().any(|&j| door(map[j])));
            if free {
                (u.kx, u.kz) = if u.kx.abs() + u.kz.abs() > 0.002 { (u.kx * 0.62, u.kz * 0.62) } else { (0.0, 0.0) };
            }
            if (u.vx != 0.0 || u.vz != 0.0) && u.act == 0 {
                let (mx, mz) = (u.x - ox, u.z - oz);
                let wish = (u.vx * u.vx + u.vz * u.vz).sqrt();
                // Vorankommen in Wunschrichtung zählt, Zittern nicht
                if (mx * u.vx + mz * u.vz) / wish.max(1e-4) < wish * 0.2 { u.still += 1 } else { u.still = u.still.saturating_sub(2) }
            }
        });
        for u in us.iter_mut() {
            if u.still > 40 {
                u.still = 0;
                self.stuck += 1;
                let mut r = u.rng;
                u.ox = (rng(&mut r) % 100) as f32 / 250.0 - 0.2;
                u.oz = (rng(&mut r) % 100) as f32 / 250.0 - 0.2;
                u.rng = r;
                if u.kind != LORD && !hero(u.kind) {
                    u.idle();
                } else if u.kind == LORD {
                    u.path.clear();
                }
            }
        }
    }

    fn fly(&mut self, us: &mut [Unit]) {
        let n = self.n;
        let mut shots = std::mem::take(&mut self.shots);
        shots.retain_mut(|s| {
            s.life = s.life.saturating_sub(1);
            if s.kind >= crate::fallen::S_BALL {
                return self.finale.n > 0 || self.fly_big(us, s);
            }
            // Zwei Teilschritte, damit schnelle Geschosse nichts überspringen
            for _ in 0..2 {
                s.x += s.dx * 0.5;
                s.z += s.dz * 0.5;
                if s.life == 0 || !open(self.map[s.z as usize * n + s.x as usize]) || door(self.map[s.z as usize * n + s.x as usize]) {
                    return false;
                }
                let hit = us.iter().position(|o| {
                    (if s.hero { !hero(o.kind) && o.hp > 0.0 && !o.fainted() } else { o.foe() }) && !o.held && (o.kind != LORD || matches!(self.lord.state, EGO | RETURN)) && {
                        let (x, z) = (o.x - s.x, o.z - s.z);
                        x * x + z * z < 0.04
                    }
                });
                if let Some(j) = hit {
                    // Wer rollt, unter dem fliegt es hindurch
                    if us[j].act == crate::kampf::C_ROLL && us[j].act_t < 8 {
                        continue;
                    }
                    // Heiliges Licht brennt auf allem, was nicht mehr recht lebt
                    if s.kind == PRIEST && matches!(us[j].kind, ZELLENGEIST | NACHTMAHR | HEXE | HEXER | DAEMON) {
                        s.dmg *= 1.9;
                    }
                    // Der Elementanteil trifft je nach Schutz härter oder weicher
                    let part = if s.pow >= 1.0 { us[j].weak(s.el) } else { 1.0 + s.pow * 0.6 * us[j].weak(s.el) };
                    if s.el > 0 {
                        s.dmg *= part;
                        self.event(E_ELEM, us[j].x, us[j].z, s.el as f32 + if us[j].weak(s.el) > 1.15 { 10.0 } else if us[j].weak(s.el) < 0.75 { 20.0 } else { 0.0 });
                    }
                    if s.kind == HEXE && us[j].hp > 0.0 {
                        us[j].hex = 160;
                        us[j].slow = us[j].slow.max(45);
                        self.event(E_HEX, us[j].x, us[j].z, us[j].kind as f32);
                    }
                    self.strike(us, j, s.dmg, 6.0 + s.dmg * 0.4, None, (s.x - s.dx * 3.0, s.z - s.dz * 3.0), s.owner);
                    if self.finale.n > 0 {
                        return false;
                    }
                    self.afflict(us, j, s.dmg * s.pow, s.owner, s.el);
                    if s.kind == MAGE {
                        // Die Hexenmeisterin trifft alles im Umkreis
                        for k in 0..us.len() {
                            let q = (us[k].x - s.x).abs().max((us[k].z - s.z).abs());
                            if k != j && !hero(us[k].kind) && us[k].hp > 0.0 && !us[k].held && q < 1.1 && (us[k].kind != LORD || matches!(self.lord.state, EGO | RETURN)) {
                                self.hurt(us, k, s.dmg * 0.6, s.owner);
                            }
                        }
                    }
                    if s.kind == HEXER {
                        // Schattenbrand springt auf alle über, die daneben stehen
                        self.event(E_BLIGHT, us[j].x, us[j].z, 0.0);
                        for k in 0..us.len() {
                            if us[k].foe() && (us[k].x - s.x).abs().max((us[k].z - s.z).abs()) < 1.0 {
                                us[k].slow = us[k].slow.max(30);
                                if k != j {
                                    self.hurt(us, k, s.dmg * 0.5, s.owner);
                                }
                            }
                        }
                    }
                    return false;
                }
            }
            true
        });
        self.shots.append(&mut shots);
    }

    fn bury(&mut self, us: &mut Vec<Unit>) {
        let n = self.n;
        if us[0].hp <= 0.0 && self.lord.state != DEAD {
            self.lord.state = DEAD;
            self.lord.wait = RESPAWN;
            us[0].doomed = false;
            // Die Erfahrung der laufenden Stufe ist verloren
            us[0].exp = 0.0;
            self.stats.falls += 1;
            us[0].path.clear();
            self.event(E_LORD_DEAD, us[0].x, us[0].z, 0.0);
        }
        if us[1..].iter().all(|u| u.hp > 0.0) {
            return;
        }
        for i in 1..us.len() {
            if us[i].hp > 0.0 || us[i].kind & 0x80 != 0 {
                continue;
            }
            let was = us[i].task;
            if self.leads(us[i].id) {
                self.leader_down(us, i);
            }
            if !us[i].pack.is_empty() {
                let mut u = std::mem::take(&mut us[i]);
                self.lay_down(&mut u);
                us[i] = u;
            }
            // Beute fällt, sobald der Held zu Boden geht
            // Eigene Kreaturen sind erst einmal nur bewusstlos
            if was != T_FAINT && (creature(us[i].kind) || us[i].kind == WORKER && rng(&mut us[i].rng) % 100 < crate::ohnmacht::WORKER_LUCK) {
                let mut u = std::mem::take(&mut us[i]);
                self.faint(&mut u);
                us[i] = u;
                continue;
            }
            if hero(us[i].kind) && !matches!(was, T_DOWN | T_JAIL | T_BOUND) {
                let (gold, item) = self.loot(&us[i]);
                let heir = self.heir(us, i);
                let (x, z, t) = (us[i].x, us[i].z, us[i].at(n));
                let mut o = heir.map(|k| (k, std::mem::take(&mut us[k])));
                match &mut o {
                    Some((_, o)) => self.pocket(o, gold),
                    None => self.drop_gold(t, gold),
                }
                if let Some(d) = item {
                    match &mut o {
                        // Nur was besser ist, wird behalten
                        Some((_, o)) if Self::covets(o, &d.item) => self.put_on(o, d.item),
                        _ => self.drops.push(Drop { x, z, ..d }),
                    }
                }
                if let Some((k, o)) = o {
                    us[k] = o;
                }
                if self.cells_free(us) && !us[i].doomed {
                    let u = &mut us[i];
                    (u.hp, u.task, u.timer, u.carry) = (1.0, T_DOWN, 20 * 60, 0);
                    u.path.clear();
                    self.stats.caught += 1;
                    let (x, z, k) = (u.x, u.z, u.kind as f32);
                    self.event(E_CAUGHT, x, z, k);
                    continue;
                }
                us[i].carry = 0;
            }
            let u = us[i].clone();
            self.events.push(Event { code: E_DEATH, x: u.x, z: u.z, a: u.kind as f32 });
            let gold = u.carry as u32 + if hero(u.kind) { 0 } else { u.purse as u32 };
            if hero(u.kind) {
                self.stats.slain += 1;
                if u.task == T_BOUND && self.room[u.at(n)] == R_BUTCHER {
                    self.stats.butchered += 1;
                    self.carve(u.at(n), crate::ritual::CUTS, u.x, u.z, u.kind);
                } else {
                    self.corpses.push(Corpse { x: u.x, z: u.z, age: 0, kind: u.kind });
                }
            } else {
                self.corpses.push(Corpse { x: u.x, z: u.z, age: 0, kind: u.kind });
                self.stats.lost += 1;
                for item in &u.gear {
                    self.drops.push(Drop { x: u.x, z: u.z, item: *item, ..Default::default() });
                }
                let id = u.id;
                self.mourn(us, id);
            }
            if gold > 0 {
                self.drop_gold(u.at(n), gold);
            }
        }
        us.retain(|u| u.hp > 0.0 || u.kind == LORD);
    }

    /// Gold und manchmal Ausrüstung für den, der ihn beerbt. Stärkere Helden tragen bessere Sachen.
    fn loot(&mut self, u: &Unit) -> (u32, Option<Drop>) {
        // Fußvolk hat wenig dabei
        let poor = u.rank == crate::erzaehler::MOB;
        let gold = (40 + 25 * u.level as u32) / if poor { 3 } else { 1 } + u.carry as u32;
        let r = rng(&mut self.rng);
        // Wer ein Element führt, trägt öfter etwas Besonderes, das dazu passt. Der Anführer am häufigsten.
        let lead = u.elem > 0 && u.epow > 0.4;
        let chance = if u.elem > 0 { 22 + 25 * lead as u32 } else { 0 } + 40 + 5 * u.level as u32 + match u.kind { PALADIN | ARCHANGEL => 60, RITTER | ANGEL => 30, _ => 0 };
        let chance = if poor { chance / 4 } else { chance };
        let boss = u.id == self.nemesis;
        // Rächer kommen gut ausgerüstet zurück
        let grim = u.usage & AVENGER != 0;
        if boss {
            self.trophies += 1;
            self.nemeses += 1;
            self.nemesis = 0;
            self.event(E_TROPHY, u.x, u.z, (self.nemeses - 1) as f32);
        }
        if boss || grim || r % 100 < chance {
            let tier = (1 + (u.level as u32 - 1) / 2 + (r >> 8) % 2 + (boss || grim) as u32).min(5) as u8;
            let slot = match (u.kind, (r >> 12) % 9) {
                (MAGE | HEALER | PRIEST, k) => [3, 8, 6, 5, 7][k as usize % 5],
                (THIEF, k) => [3, 5, 7, 0, 8][k as usize % 5],
                (_, k) => k as u8,
            };
            let luck = rng(&mut self.rng) % 100;
            let lv = u.level as u32 + if flies(u.kind) { 6 } else { 0 };
            let rarity = if boss || luck < 3 + lv + if lead { 26 } else if u.elem > 0 { 8 } else { 0 } || (grim && luck < 45) { YELLOW } else if grim || luck < 24 + 4 * lv + if lead { 60 } else if u.elem > 0 { 32 } else { 0 } { BLUE } else { WHITE };
            let mut dice = self.rng;
            let mut item = Item::make(&mut dice, self.next_id, slot, tier, rarity);
            let spark = rng(&mut dice) % 100;
            if rarity > WHITE && spark < if lead { 90 } else if u.elem > 0 { 65 } else { 14 } {
                item.elem = if u.elem > 0 { u.elem } else { 1 + (spark % 3) as u8 };
                item.power = (30 + rng(&mut dice) % 71) as u8;
            }
            self.rng = dice;
            self.next_id += 1;
            return (gold, Some(Drop { item, ..Default::default() }));
        }
        (gold, None)
    }

    // ---- Verwaltung ----

    fn housekeeping(&mut self) {
        let n = self.n;
        self.corpses.retain_mut(|c| {
            c.age += 1;
            c.age < 20 * 180
        });
        if self.lord.state == DEAD {
            self.lord.wait -= 1;
            if self.lord.wait == 0 {
                self.lord.state = SEAT;
                self.lord.mana = 100.0;
                self.lord.flask = FLASKS;
                let (x, z) = self.front();
                let u = &mut self.units[0];
                (u.x, u.z) = (x, z);
                u.hp = u.max_hp();
                self.event(E_LORD_BACK, x, z, 0.0);
            }
        }
        if self.heart_hp <= 0.0 {
            self.heart_hp = 0.0;
            self.over = true;
            let c = n as f32 / 2.0 + 0.5;
            return self.event(E_OVER, c, c, 0.0);
        }
        if self.alarm == 0 {
            self.heart_hp = (self.heart_hp + 0.1).min(self.heart_max());
        }

        self.rot();
        self.rear_up();
        self.rebuy();
        self.mend();
        self.rituals();
        self.customs();
        self.society();
        self.garden();
        self.compost();
        self.stats.levels += self.events[self.fresh.min(self.events.len())..].iter().filter(|e| e.code == E_LEVEL).count() as u32;
        if self.stock.stuck {
            let (x, z) = self.front();
            self.notice(8, E_NOEXIT, x, z);
        }
        // Pilze wachsen
        if self.tick % 36 == 0 {
            for t in 0..n * n {
                if self.room[t] == R_FARM && self.store[t] < 3 {
                    let k = self.rooms[self.room_id[t] as usize].eff * 5.0;
                    if self.work[t] as f32 + k >= 200.0 {
                        self.work[t] = 0;
                        self.store[t] += 1;
                        self.objs = true;
                    } else {
                        self.work[t] += k as u8;
                    }
                }
            }
        }
        // Verwaiste Betten freigeben
        if self.tick % 100 == 0 {
            for t in 0..n * n {
                if self.room[t] == R_LAIR && self.store[t] != 0 && !self.units.iter().any(|u| u.bed as usize == t) {
                    self.store[t] = 0;
                    self.objs = true;
                }
            }
        }

        self.pay_wages();
        let creatures = self.units.iter().filter(|u| creature(u.kind)).count() as u32;
        let workers = self.units.iter().filter(|u| u.kind == WORKER).count();

        // Notreserve, damit man sich nie festspielt
        if self.tick % 600 == 0 && workers < 2 {
            let (x, z) = self.front();
            self.add_unit(WORKER, 1, x, z);
        }

        // Zahltag
        self.payday -= 1;
        if self.payday == 0 {
            self.payday = PAYDAY;
            let mut sum = 0;
            let mut unpaid = false;
            for u in self.units.iter_mut().filter(|u| creature(u.kind)) {
                if u.owed > 0 {
                    u.mood = (u.mood - 30.0).max(0.0);
                    unpaid = true;
                }
                let mut w = def(u.kind).wage * (3 + u.level as u32) / 4;
                if u.has(TR_GREEDY) || u.level >= 8 {
                    w = w * 5 / 4;
                }
                u.owed = (u.owed as u32 + w).min(5000) as u16;
                sum += w;
            }
            // Bei voller Kasse gibt es verlangte Zulagen gleich mit
            let rich: Vec<u32> = self.units.iter().filter(|u| u.want == W_PAY).map(|u| u.id).collect();
            for id in rich {
                if self.gold() > 1500 {
                    self.pay_raise(id);
                }
            }
            if sum > 0 {
                self.event(E_PAYDAY, 0.0, 0.0, sum as f32);
            }
            if unpaid {
                self.event(E_UNPAID, 0.0, 0.0, 0.0);
            }
        }

        // Neue Kreaturen kommen durch den Spalt, sobald er angeschlossen ist
        if self.tick % 300 == 0 && creatures < 60 && !self.raid {
            let p = self.portal as usize;
            let door = [p + n, p + 1, p - 1, p - n].into_iter().find(|&t| self.map[t] == CLAIMED && self.dh[t] != FAR);
            if let Some(t) = door {
                let fits: Vec<u8> = LURE.iter().map(|l| l.0).chain([DAEMON]).filter(|&k| self.lured(k) > self.units.iter().filter(|u| u.kind == k).count() as u32).collect();
                if !fits.is_empty() {
                    let k = fits[rng(&mut self.rng) as usize % fits.len()];
                    let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
                    self.add_unit(k, 1, x, z);
                    self.units.last_mut().unwrap().vow = 1;
                    self.event(E_ARRIVE, x, z, k as f32);
                    self.stats.born += 1;
                    if self.seen >> k & 1 == 0 {
                        self.seen |= 1 << k;
                        let id = self.units.last().unwrap().id;
                        self.event(E_FIRST, x, z, id as f32);
                    }
                }
            }
        }

        self.rumour_mill();

        if self.difficulty == 0 {
            self.bands.clear();
            return;
        }
        self.lead_bands(creatures);
    }

    /// Sold geht ohne Botengang vom Haufen in den Beutel, sobald genug da ist
    fn pay_wages(&mut self) {
        if self.tick % 10 != 0 {
            return;
        }
        for k in 1..self.units.len() {
            let owed = self.units[k].owed;
            if owed > 0 && creature(self.units[k].kind) && self.spend(owed as u32) {
                self.stats.wages += owed as u32;
                let u = &mut self.units[k];
                u.owed = 0;
                u.purse = u.purse.saturating_add(owed).min(crate::ohnmacht::PURSE);
                u.mood = (u.mood + 6.0).min(100.0);
            }
        }
    }

    /// Bekanntheit: folgt Reichtum und Größe nach oben und versickert, wenn nichts passiert.
    fn rumour_mill(&mut self) {
        if self.tick % 600 != 0 {
            return;
        }
        let (gold, size) = ((self.gold() as f32).sqrt() / 7.0, self.claimed as f32 / 30.0);
        if self.fame < gold + size {
            let up = ((gold + size - self.fame) * 0.06).clamp(0.1, 1.0);
            self.add_fame(if gold > size { F_WEALTH } else { F_SIZE }, up);
        } else if self.bands.is_empty() {
            self.add_fame(F_QUIET, -0.2 - self.fame * 0.005);
        }
    }

    pub fn strength(&self) -> f32 {
        self.units.iter().filter(|u| creature(u.kind) && !u.fainted()).map(|u| power(u.kind, u.level) * (1.0 + 0.025 * u.perk.score)).sum()
    }
}
