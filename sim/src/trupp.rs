//! Heldentrupps: kommen über die Treppen, sammeln sich, ziehen gemeinsam los. Mehrere können zugleich unterwegs sein.
use crate::ai::*;
use crate::defs::*;
use crate::nav::*;
use crate::save::{Ar, Io};
use crate::{io_fields, world::*};

/// So viele Trupps dürfen gleichzeitig im Dungeon sein
pub const BANDS: usize = 3;
/// Helden gehen im Marsch gemächlicher als im Kampf
pub const MARCH: f32 = 0.82;
/// Sammeln am Eingang in Ticks, dazu etwas je Kopf
pub const MUSTER: u16 = 20 * 7;

#[derive(Clone, Default)]
pub struct Band {
    pub no: u32,
    pub at: u16,
    pub leader: u32,
    /// Restliche Wartezeit am Eingang
    pub gather: u16,
    pub age: u32,
    pub size: u32,
    /// Element, das dieser Trupp führt, siehe element.rs
    pub elem: u8,
    pub watch: Watch,
    /// Art der Welle (erzaehler.rs) und ob der Erzähler schon Leute zurückgehalten hat
    pub mode: u8,
    pub eased: u8,
    /// Haupheld: Kennung, Art + Stufe * 256, und ob er gefallen ist
    pub head: u32,
    pub chief: u16,
    pub fell: bool,
    /// Wer noch nachkommt: Art, Stufe, Rang
    pub rear: Vec<u32>,
}
impl Io for Band {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; no at leader gather age size elem watch mode eased head chief fell rear);
    }
}

impl World {
    /// Führt diese Einheit einen Trupp an?
    pub fn leads(&self, id: u32) -> bool {
        id > 0 && self.bands.iter().any(|b| b.leader == id)
    }

    /// Uhr, Sammeln und Abrechnung der Trupps, einmal je Tick
    pub fn lead_bands(&mut self, creatures: u32) {
        let mut bands = std::mem::take(&mut self.bands);
        for b in &mut bands {
            b.age += 1;
            if b.gather > 0 {
                b.gather -= 1;
                if b.gather == 0 {
                    self.units.iter_mut().filter(|u| u.band == b.no && u.task == T_GATHER).for_each(|u| (u.think, u.wait) = (0, 0));
                    let t = b.at as usize;
                    self.event(E_MARCH, (t % self.n) as f32 + 0.5, (t / self.n) as f32 + 0.5, b.size as f32 + 1000.0 * b.rear.len() as f32);
                }
            }
            self.stream(b);
        }
        for k in (0..bands.len()).rev() {
            if bands[k].rear.is_empty() && !self.units.iter().any(|u| u.band == bands[k].no && u.threat()) {
                let b = bands.remove(k);
                self.review(&b);
                self.keep_skull(&b);
                self.event(E_WAVE_DONE, 0.0, 0.0, b.no as f32);
            }
        }
        self.bands = bands;
        if self.clock_runs() {
            self.wave_in = self.wave_in.saturating_sub(1);
            if self.wave_in == 0 {
                self.spawn_wave(creatures);
            }
        }
    }

    /// Was vom Anführer bleibt, kommt zum Herz: der Schädel, sonst wenigstens sein Helm
    fn keep_skull(&mut self, b: &Band) {
        if b.chief == 0 {
            return;
        }
        let alive = self.units.iter().any(|u| u.id == b.head);
        let boss = b.no % NEMESIS_EVERY == 0;
        self.skulls.push((b.chief & 0xFFF) | if b.fell && !alive { 0 } else { 4096 } | if boss { 8192 } else { 0 });
        self.stats.bosses += (b.fell && !alive) as u32;
        self.objs = true;
        let c = self.n as f32 / 2.0 + 0.5;
        self.event(E_SKULL, c, c, self.skulls.len() as f32);
    }

    /// Platz im Kreis um die Treppe suchen
    pub fn plan_muster(&self, u: &Unit, at: usize, b: &Band) -> Plan {
        let n = self.n;
        let gate = b.at as usize;
        let off = |t: usize| (t % n).abs_diff(gate % n).max((t / n).abs_diff(gate / n));
        if u.task == T_GATHER && off(at) <= 2 {
            return Plan::default();
        }
        let spot = u.id as usize;
        match search(n, &self.map, at, 12, false, |t, _| (off(t) <= 2 && (t != gate || u.id == b.leader)).then(|| if u.id == b.leader { 0 } else { (crate::halle::hash(t % n + spot * 7, t / n) % 9) as u16 })) {
            Some((tile, path)) => Plan { set: true, task: T_GATHER, tile, path, target: 0 },
            None => Plan { set: true, task: T_MARCH, tile: u.tile as usize, ..Default::default() },
        }
    }

    /// Am Eingang warten: zum Anführer schauen. Der spornt kurz vor dem Aufbruch an.
    pub fn muster(&mut self, us: &[Unit], u: &mut Unit) {
        if !self.follow(u) {
            return;
        }
        u.anim = A_IDLE;
        if self.smoke_break(u) {
            u.anim = A_SMOKE;
            // Gekauftes Kraut macht auch Helden langsam
            if u.high == 0 && self.buzz > 0 {
                self.buzz -= 1;
                u.high = 20 * 60;
            }
        }
        let Some(b) = self.bands.iter().find(|b| b.no == u.band) else { return };
        let c = self.n as f32 / 2.0 + 0.5;
        if u.id == b.leader {
            Self::face(u, c, c);
        } else if let Some(o) = us.iter().find(|o| o.id == b.leader) {
            Self::face(u, o.x, o.z);
        }
        if b.gather < 34 && (u.id == b.leader || b.gather < 16) {
            u.anim = A_HIT;
        }
    }

    /// Nebenziele: Manche holen Gefangene heraus, manche greifen in die Schatzkammer. Der Anführer hält auf das Herz zu.
    pub fn plan_errand(&self, us: &[Unit], u: &Unit, at: usize) -> Option<Plan> {
        let n = self.n;
        if self.leads(u.id) || u.id == self.nemesis || u.usage & crate::ritual::AVENGER != 0 {
            return None;
        }
        let go = |task: u8, (tile, path): (usize, Vec<u16>)| Plan { set: true, task, tile, path, target: 0 };
        if u.carry > 0 {
            return search(n, &self.map, at, FAR, false, |t, _| (self.map[t] == STAIRS).then_some(0)).map(|w| go(T_ESCAPE, w));
        }
        let role = u.id.wrapping_mul(2654435761) >> 16 & 127;
        if role < 44 && u.kind != UNICORN || u.task == T_RESCUE {
            // Zellen und Foltergeräte, an denen noch keiner arbeitet
            let cells: Vec<usize> = us.iter().filter(|o| hero(o.kind) && o.hp > 0.0 && !o.held && matches!(o.task, T_JAIL | T_BOUND)).map(|o| o.at(n)).filter(|&t| matches!(self.room[t], R_PRISON | R_TORTURE) && !us.iter().any(|o| o.id != u.id && o.task == T_RESCUE && o.tile as usize == t)).collect();
            if !cells.is_empty() {
                if let Some(w) = search(n, &self.map, at, FAR, false, |t, _| cells.contains(&t).then_some(0)) {
                    return Some(go(T_RESCUE, w));
                }
            }
        }
        if (44..84).contains(&role) && u.kind != PRIEST && u.kind != HEALER && !matches!(u.kind, ANGEL | ARCHANGEL | UNICORN) && self.room_tiles[R_TREASURY as usize] > 0 {
            if let Some(w) = search(n, &self.map, at, FAR, false, |t, _| (self.room[t] == R_TREASURY && self.store[t] > 20).then_some(0)) {
                return Some(go(T_STEAL, w));
            }
        }
        None
    }
    /// Gefangenen losmachen. true, solange daran gearbeitet wird.
    pub fn rescue(&mut self, us: &mut [Unit], i: usize) {
        let n = self.n;
        let t = us[i].tile as usize;
        let j = us.iter().position(|o| hero(o.kind) && o.hp > 0.0 && !o.held && matches!(o.task, T_JAIL | T_BOUND) && o.at(n) == t);
        let Some(j) = j.filter(|_| matches!(self.room[t], R_PRISON | R_TORTURE)) else {
            (us[i].task, us[i].think, us[i].timer) = (T_MARCH, 0, 0);
            return;
        };
        let (x, z) = (us[j].x, us[j].z);
        let u = &mut us[i];
        Self::face(u, x, z);
        u.anim = A_WORK;
        u.still = 0;
        u.timer += 1;
        u.think = u.think.max(4);
        if u.timer < 80 {
            return;
        }
        (u.task, u.think, u.timer) = (T_MARCH, 0, 0);
        let band = u.band;
        self.store[t] = 0;
        self.objs = true;
        let broken = us[j].usage & crate::ritual::BROKEN != 0;
        let v = &mut us[j];
        v.usage &= !(crate::ritual::USE_FOOD | crate::ritual::USE_RACK | crate::ritual::BROKEN);
        v.hp = v.max_hp() * 0.45;
        (v.band, v.wait, v.timer, v.mood) = (band, 0, 0, 80.0);
        v.idle();
        v.task = T_MARCH;
        // Gebrochene wollen nur noch heim, die anderen kämpfen mit
        if broken {
            v.fear = crate::arten::ROUTED;
        }
        self.stats.caught = self.stats.caught.saturating_sub(1);
        self.event(E_RESCUED, x, z, us[j].kind as f32);
    }
}
