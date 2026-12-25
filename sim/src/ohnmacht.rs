//! Bewusstlose Kreaturen: Sie sterben erst, wenn sie zu lange liegen. Wühler schleppen sie ins Bett. Dazu Rückzug und Beute der Gefallenen.
use crate::ai::*;
use crate::defs::*;
use crate::gemuet::*;
use crate::nav::*;
use crate::wirtschaft::*;
use crate::world::*;

/// So lange hält ein Bewusstloser ohne Hilfe durch
pub const FAINT_TIME: u16 = 20 * 90;
/// Wühler haben kein Bett. Sie rappeln sich nach dieser Zeit von selbst auf, wenn sie den Schlag überlebt haben.
pub const WORKER_NAP: u16 = 20 * 45;
pub const WORKER_LUCK: u32 = 70;
/// Unter diesem Anteil des Lebens wird der Rückzug angetreten
pub const WEAK: f32 = 1.0 / 3.0;
/// Mehr passt nicht in einen Beutel
pub const PURSE: u16 = 3000;

impl Unit {
    pub fn fainted(&self) -> bool {
        self.task == T_FAINT
    }
    /// Darf angegriffen werden: kampffähig und nicht mehr unter dem Schutz des gesegneten Bodens
    pub fn foe(&self) -> bool {
        self.threat() && !self.sacred
    }
}

impl World {
    pub fn faint(&mut self, u: &mut Unit) {
        u.begin(crate::kampf::C_NONE, 0);
        u.idle();
        (u.task, u.timer, u.hp) = (T_FAINT, if u.kind == WORKER { WORKER_NAP } else { FAINT_TIME }, 1.0);
        (u.burn, u.chill, u.frost, u.shock, u.fling, u.slow, u.hex, u.fury, u.rush, u.evac) = (0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        (u.order, u.mug, u.mug_t, u.combo, u.hold) = (0, 0, 0, 0, 0);
        (u.kx, u.kz, u.vow) = (0.0, 0.0, 0);
        if creature(u.kind) {
            self.stats.fainted += 1;
            self.event(E_FAINT, u.x, u.z, u.id as f32);
        }
    }
    /// Ein Tick am Boden. Wer nicht geholt wird, stirbt.
    pub fn lie(u: &mut Unit) {
        u.anim = A_SLEEP;
        u.timer = u.timer.saturating_sub(1);
        if u.timer == 0 && u.kind == WORKER {
            u.idle();
            u.hp = u.max_hp() * 0.5;
        } else if u.timer == 0 {
            u.hp = 0.0;
        }
    }

    /// Wühler hat jemanden erreicht, der weggetragen werden soll. Gefangene kommen in die Zelle, eigene Leute ins Bett.
    pub fn lift(&mut self, us: &mut [Unit], i: usize) {
        let n = self.n;
        let at = us[i].at(n);
        let id = us[i].target;
        let Some(j) = us.binary_search_by_key(&id, |u| u.id).ok().filter(|&j| matches!(us[j].task, T_DOWN | T_FAINT) && !us[j].held && us[j].hp > 0.0) else { return us[i].idle() };
        let to = if us[j].fainted() {
            let own = us[j].bed as usize;
            let own = if own > 0 && self.room[own] == R_LAIR { own } else { 0 };
            nearest(n, &self.map, at, FAR, |t, _| if own > 0 { (t == own).then_some(0) } else if self.room[t] == R_LAIR && self.store[t] == 0 { Some(0) } else { (self.dh[t] == 1).then_some(30) })
        } else {
            nearest(n, &self.map, at, FAR, |t, _| (self.room[t] == R_PRISON && self.store[t] == 0).then_some(0))
        };
        let Some((t, path)) = to else { return us[i].idle() };
        if self.room[t] == R_LAIR {
            self.store[t] = 1 + us[j].kind as u16;
            us[j].bed = t as u16;
        } else if !us[j].fainted() {
            self.store[t] = 1;
        }
        self.objs = true;
        (us[i].task, us[i].tile, us[i].path) = (T_HAUL, t as u16, path);
    }

    /// Zieht einen Bewusstlosen hinter sich her
    pub fn haul(&mut self, us: &mut [Unit], i: usize, arrived: bool) {
        let n = self.n;
        let t = us[i].tile as usize;
        let (x, z, dx, dz) = (us[i].x, us[i].z, us[i].dx, us[i].dz);
        let j = us.binary_search_by_key(&us[i].target, |u| u.id).ok().filter(|&j| matches!(us[j].task, T_DOWN | T_FAINT) && !us[j].held && us[j].hp > 0.0);
        let own = j.is_some_and(|j| us[j].fainted());
        let Some(j) = j.filter(|_| own || self.room[t] == R_PRISON) else {
            if self.room[t] == R_PRISON {
                self.store[t] = 0;
            }
            return us[i].idle();
        };
        us[i].vx *= 0.7;
        us[i].vz *= 0.7;
        let h = &mut us[j];
        // Wer getragen wird, verblutet nicht
        h.timer = h.timer.saturating_add(own as u16);
        (h.x, h.z) = (x - dx * 0.12, z - dz * 0.12);
        if !walk(self.map[h.at(n)]) {
            (h.x, h.z) = (x, z);
        }
        if !arrived {
            return;
        }
        (h.x, h.z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
        self.objs = true;
        if own {
            Self::tuck_in(h, t);
            let id = h.id as f32;
            self.stats.saved += 1;
            self.event(E_SAVED, x, z, id);
            Self::learn(&mut us[i], 6.0, &mut self.events);
        } else {
            h.task = T_JAIL;
            h.hp = h.max_hp() * 0.4;
            let k = h.kind as f32;
            self.store[t] = 1 + h.kind as u16;
            self.event(E_JAILED, x, z, k);
        }
        us[i].idle();
    }
    /// Gerettet: schläft sich an Ort und Stelle gesund
    pub fn tuck_in(u: &mut Unit, t: usize) {
        u.idle();
        (u.task, u.tile, u.timer, u.think) = (T_SLEEP, t as u16, 0, 40);
        u.hp = u.hp.max(u.max_hp() * 0.2);
        u.tired = u.tired.max(60.0);
        u.mood = (u.mood + 6.0).min(100.0);
    }

    /// Rückzug: Schwerverletzte ins Bett, vor einer Übermacht zum Herz. Ruft das Herz, weicht niemand.
    pub fn retreat(&self, us: &[Unit], u: &Unit, at: usize, seen: f32, near: f32) -> Option<Plan> {
        if self.danger || u.has(TR_BOLD) || u.kind == DOMINA || near == f32::MAX {
            return None;
        }
        let coward = u.has(TR_COWARD);
        let weak = u.hp < u.max_hp() * if coward { 0.5 } else if u.kind == ORK { 0.22 } else { WEAK };
        let few = !weak && self.dh[at] > 4 && {
            let mut ours = power(u.kind, u.level);
            for o in us.iter().filter(|o| o.id != u.id && o.hp > 0.0 && !o.held && !o.fainted() && (creature(o.kind) || o.kind == LORD && matches!(self.lord.state, EGO | RETURN))) {
                if (o.x - u.x).hypot(o.z - u.z) < 5.0 {
                    ours += power(o.kind, o.level) * (o.hp / o.max_hp()).max(0.3);
                }
            }
            seen > ours * if coward { 1.1 } else if u.kind == ORK { 2.2 } else { 1.3 }
        };
        if !weak && !few {
            return None;
        }
        let bed = u.bed as usize;
        let (tile, path) = nearest(self.n, &self.map, at, FAR, |t, _| if weak && bed > 0 && t == bed { Some(0) } else { (self.dh[t] <= 3).then_some(if weak && bed > 0 { 12 } else { 0 }) })?;
        // In die Ecke gedrängt wird gekämpft
        (!path.is_empty()).then_some(Plan { set: true, task: T_FLEE, tile, path, target: 0 })
    }

    // ---- Beute ----

    /// Wer nimmt dem Gefallenen die Taschen aus: die Kreatur, die ihn besiegt hat, sonst die nächste daneben
    pub fn heir(&self, us: &[Unit], i: usize) -> Option<usize> {
        let v = &us[i];
        let ok = |o: &Unit| creature(o.kind) && o.hp > 0.0 && !o.held && !o.fainted() && !o.leaving;
        let far = |o: &Unit| (o.x - v.x).hypot(o.z - v.z);
        if let Ok(k) = us.binary_search_by_key(&v.by, |u| u.id) {
            if ok(&us[k]) && far(&us[k]) < 9.0 {
                return Some(k);
            }
            // Was der Lord erlegt, gehört ihm
            if us[k].kind == LORD {
                return None;
            }
        }
        (1..us.len()).filter(|&k| ok(&us[k]) && far(&us[k]) < 3.0).min_by(|&a, &b| far(&us[a]).total_cmp(&far(&us[b])))
    }
    pub fn pocket(&mut self, u: &mut Unit, gold: u32) {
        let k = gold.min(PURSE.saturating_sub(u.purse) as u32) as u16;
        u.purse += k;
        if gold > k as u32 {
            self.drop_gold(u.at(self.n), gold - k as u32);
        }
        if k > 0 {
            self.event(E_PURSE, u.x, u.z, k as f32);
        }
    }
    /// Lohnt sich das Stück für diese Kreatur?
    pub fn covets(u: &Unit, i: &Item) -> bool {
        i.score() - weakest(u.gear.iter(), i.slot) > 0.3
    }
    /// Stück anlegen. Das schwächere fällt an Ort und Stelle zu Boden.
    pub fn put_on(&mut self, u: &mut Unit, i: Item) {
        if u.gear.iter().filter(|g| g.slot == i.slot).count() >= places(i.slot) {
            let worst = (0..u.gear.len()).filter(|&j| u.gear[j].slot == i.slot).min_by(|&p, &q| u.gear[p].score().total_cmp(&u.gear[q].score())).unwrap();
            let old = u.gear.remove(worst);
            self.drops.push(Drop { x: u.x, z: u.z, item: Item { since: 0, at: 0, worn: false, ..old }, ..Default::default() });
        }
        u.gear.push(Item { since: 0, at: 0, worn: false, ..i });
        let p = Perk::of(u.gear.iter());
        Self::dress(u, p);
        self.event(E_EQUIP, u.x, u.z, u.kind as f32);
        if u.want == W_GEAR {
            please(u);
            self.event(E_PLEASED, u.x, u.z, u.id as f32);
        }
    }
    /// Herumliegendes, das besser ist als das eigene
    pub fn plan_grab(&self, u: &Unit, at: usize) -> Option<Plan> {
        if self.drops.is_empty() || u.bare > 0 {
            return None;
        }
        let n = self.n;
        // Frisch Geschmiedetes (Alter MAX) kommt erst in die Waffenkammer
        let good: Vec<usize> = self.drops.iter().filter(|d| d.kind == G_ITEM && d.age != u16::MAX && (d.x - u.x).abs() + (d.z - u.z).abs() < 12.0 && Self::covets(u, &d.item)).map(|d| d.z as usize * n + d.x as usize).collect();
        if good.is_empty() {
            return None;
        }
        nearest(n, &self.map, at, 16, |t, _| (good.contains(&t) && self.claims[t] == 0).then_some(0)).map(|(tile, path)| Plan { set: true, task: T_GRAB, tile, path, target: 0 })
    }
    pub fn grab_loot(&mut self, u: &mut Unit) {
        let at = u.at(self.n);
        u.anim = A_WORK;
        if u.timer < 10 {
            return;
        }
        if let Some(k) = self.drops.iter().position(|d| d.kind == G_ITEM && d.age != u16::MAX && d.z as usize * self.n + d.x as usize == at && Self::covets(u, &d.item)) {
            let d = self.drops.remove(k);
            self.put_on(u, d.item);
        }
        u.idle();
    }
}
