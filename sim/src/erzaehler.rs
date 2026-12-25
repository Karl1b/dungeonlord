//! Der Erzähler: entscheidet unsichtbar, was für eine Welle als Nächstes kommt, wie stark sie ist und wie lange danach Ruhe herrscht.
use crate::ai::*;
use crate::defs::*;
use crate::nav::*;
use crate::save::{Ar, Io};
use crate::trupp::Band;
use crate::{io_fields, world::*};

/// Arten von Wellen
pub const M_SQUAD: u8 = 0;
pub const M_CALM: u8 = 1;
/// Wenige starke Kämpfer mit guten Resistenzen
pub const M_ELITE: u8 = 2;
/// Viele schwache
pub const M_HORDE: u8 = 3;
/// Beides, soll bis ans Herz reichen
pub const M_BATTLE: u8 = 4;
/// Rang eines Helden: gewöhnlich, Elite, Fußvolk
pub const ELITE: u8 = 1;
pub const MOB: u8 = 2;
/// So nah am Herz gilt eine Welle als durchgekommen, in Feldern
pub const REACH: u16 = 4;
/// Mehr Helden auf einmal gibt es nicht
pub const CROWD: usize = 120;
/// Solange noch so viele leben, ruht die Uhr bis zur nächsten Welle
const BUSY: usize = 24;
/// So viele sammeln sich am Eingang, der Rest strömt hinterher
const VAN: usize = 6;

#[derive(Clone, Copy, Default)]
pub struct Tale {
    pub last: u8,
    /// So viele ruhige Wellen folgen noch
    pub calm: u8,
    /// Wellen seit der letzten Schlacht
    pub since: u8,
    /// In dieser Welle hat sich das Herz schon aufgebäumt
    pub surge: u32,
    /// Wellen in Folge, die dem Herz nicht nahe kamen. Die nächste Schlacht wird dafür größer.
    pub bored: u8,
}
impl Io for Tale {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; last calm since surge bored);
    }
}

/// Anteil, den ein Held von Fallen nicht spürt. Anführer und Elite sind vorbereitet, schwere und heilige Kämpfer immer.
pub fn trap_ward(kind: u8, level: u8, lead: bool, rank: u8) -> f32 {
    let base = match kind { RITTER => 0.3, PALADIN => 0.4, ANGEL => 0.45, UNICORN => 0.5, ARCHANGEL => 0.55, _ => 0.0 } + if lead { 0.3 } else { 0.0 } + if rank == ELITE { 0.25 } else { 0.0 };
    if base == 0.0 { 0.0 } else { (base + 0.06 * (level.max(1) - 1) as f32).min(1.0) }
}
fn pack(kind: u8, level: u8, rank: u8) -> u32 {
    kind as u32 | (level as u32) << 8 | (rank as u32) << 16
}

impl World {
    /// Gesegneter Boden: 5 x 5 Felder um jeden Eingang der Helden
    pub fn holy(&self, t: usize) -> bool {
        let n = self.n;
        self.stairs.iter().any(|&s| (s as usize % n).abs_diff(t % n) <= 2 && (s as usize / n).abs_diff(t / n) <= 2)
    }

    fn choose(&mut self, no: u32) -> u8 {
        let r = rng(&mut self.rng) % 100;
        let well = self.heart_hp > self.heart_max() * 0.7;
        if no % NEMESIS_EVERY == 0 {
            return M_BATTLE;
        }
        if self.tale.calm > 0 {
            self.tale.calm -= 1;
            return M_CALM;
        }
        if no < 4 {
            return M_SQUAD;
        }
        if no > 9 && self.tale.since >= 4 && well && r < 40 {
            return M_BATTLE;
        }
        let pick = match r { 0..=27 => M_SQUAD, 28..=57 => M_ELITE, 58..=87 => M_HORDE, _ => M_CALM };
        // Nie zweimal dasselbe nacheinander
        if pick != self.tale.last { pick } else { match pick { M_ELITE => M_HORDE, M_HORDE => M_ELITE, _ => if r % 2 == 0 { M_ELITE } else { M_HORDE } } }
    }

    /// Kampfkraft der nächsten Welle
    fn budget(&self, no: u32, mode: u8) -> f32 {
        let d = self.difficulty as usize;
        let adapt = if self.adaptive { self.adapt } else { 1.0 };
        let force = self.strength();
        // Später kommen sie seltener, dafür stärker
        let late = 1.0 + 0.055 * (no - 1).min(16) as f32;
        let base = (2.6 + 0.15 * self.fame * self.fame.sqrt().sqrt() + 0.12 * no.min(60) as f32 + 0.13 * force) * DIFF_POWER[d] * adapt * late;
        let raw = match mode {
            M_CALM => return base * 0.55,
            M_ELITE => base * 1.05,
            M_HORDE => base * 1.4,
            M_BATTLE => (base * (1.3 + 0.04 * (no.max(7) - 7).min(14) as f32)).max(force * [0.0, 0.4, 0.62, 0.82, 1.05][d] * adapt),
            _ => base,
        };
        // Kamen die letzten Wellen nicht einmal in die Nähe des Herzens, werden die nächsten stärker, aber nicht aussichtslos
        let dull = if no > 2 { 1.0 + [0.0, 0.03, 0.055, 0.065, 0.075][d] * self.tale.bored.min(10) as f32 } else { 1.0 };
        (raw * dull).min(raw.max(force * [0.0, 0.48, 0.68, 0.87, 1.2][d] * adapt))
    }

    pub fn spawn_wave(&mut self, creatures: u32) {
        let n = self.n;
        self.wave_no += 1;
        let no = self.wave_no;
        self.stats.waves = no;
        // Wissen über Fallen geht nur verloren, wenn niemand mehr da ist, der es hat
        if self.bands.is_empty() && !std::mem::take(&mut self.told) {
            self.known.fill(0);
            self.paths_old = true;
        }
        let mode = self.choose(no);
        self.tale.last = mode;
        self.tale.since = if mode == M_BATTLE { 0 } else { self.tale.since.saturating_add(1) };
        let mut budget = self.budget(no, mode);
        let might = budget;
        let level = 1.0 + self.fame / 20.0;
        let room = CROWD.saturating_sub(self.units.iter().filter(|u| u.threat()).count()).max(4);
        let mut r = self.rng;
        let mut list: Vec<u32> = vec![];

        let fame = self.fame;
        let fits: Vec<u8> = HERO_FROM.iter().filter(|h| fame >= h.1).map(|h| h.0).collect();
        // Elite: wenige, erfahren, gut geschützt
        if matches!(mode, M_ELITE | M_BATTLE) {
            let part = if mode == M_ELITE { budget } else { budget * 0.45 };
            let mut left = part;
            let strong: Vec<u8> = fits.iter().copied().filter(|k| matches!(*k, MAGE | RITTER | PALADIN | ANGEL | ARCHANGEL | PRIEST | UNICORN)).collect();
            let pool = if strong.is_empty() { fits.iter().copied().filter(|k| !matches!(*k, THIEF | HEALER)).collect() } else { strong };
            let mut angel = false;
            for k in 0..12 {
                let mut kind = pool[rng(&mut r) as usize % pool.len()];
                if kind == PRIEST && k == 0 || kind == ARCHANGEL && angel {
                    kind = *pool.iter().find(|q| !matches!(**q, PRIEST | ARCHANGEL)).unwrap_or(&KNIGHT);
                }
                angel |= kind == ARCHANGEL;
                let lv = (level + 2.0 + (rng(&mut r) % 2) as f32).min(MAX_LEVEL as f32) as u8;
                // Passt niemand mehr hinein, kommt wenigstens einer, notfalls schwächer
                let lv = if k == 0 { (1..=lv).rev().find(|&l| power(kind, l) * 1.25 <= left).unwrap_or(1) } else { lv };
                let cost = power(kind, lv) * 1.25;
                if k > 0 && cost > left {
                    break;
                }
                left -= cost;
                list.push(pack(kind, lv, ELITE));
            }
            // Mehr als zwölf kommen nie. Was dann noch übrig ist, macht sie erfahrener.
            for k in 0..if list.len() == 12 { 36 } else { 0 } {
                let e = &mut list[k % 12];
                let (kind, lv) = (*e as u8, (*e >> 8) as u8);
                let more = (power(kind, lv + 1) - power(kind, lv)) * 1.25;
                if lv < MAX_LEVEL && more <= left {
                    left -= more;
                    *e = pack(kind, lv + 1, ELITE);
                }
            }
            budget = if mode == M_ELITE { 0.0 } else { budget - part + left.max(0.0) };
        }
        // Fußvolk: viele, einfach ausgerüstet
        if matches!(mode, M_HORDE | M_BATTLE) {
            let simple: Vec<u8> = [SOLDIER, SOLDIER, SOLDIER, KNIGHT, KNIGHT].into_iter().chain(fits.iter().copied().filter(|k| matches!(*k, ARCHER | THIEF | HEALER | DIGGER))).collect();
            while list.len() < room {
                let kind = simple[rng(&mut r) as usize % simple.len()];
                let lv = (level - 1.5 + (rng(&mut r) % 2) as f32).clamp(1.0, 7.0) as u8;
                let cost = power(kind, lv) * 0.72;
                if cost > budget && list.len() > 7 {
                    break;
                }
                budget -= cost;
                list.push(pack(kind, lv, MOB));
            }
        }
        if matches!(mode, M_SQUAD | M_CALM) {
            // Manchmal kommt ein einzelner, dafür erfahrener Held
            let solo = rng(&mut r) % if mode == M_CALM { 3 } else { 7 } == 0;
            let (mut squad, mut lead) = (0, false);
            while list.len() < room.min(40) {
                let k = list.len();
                let open: Vec<u8> = fits.iter().copied().filter(|h| (k > 0 || !matches!(*h, HEALER | PRIEST)) && (*h != ARCHANGEL || !lead)).collect();
                let pick = rng(&mut r) as usize;
                let kind = if squad > 0 { SOLDIER } else if k == 0 && !solo { if fame >= 2.0 && pick % 2 == 0 { SOLDIER } else { KNIGHT } } else { open[pick % open.len()] };
                // Soldaten rücken zu dritt an, ein Erzengel kommt allein mit seinem Gefolge
                squad = if squad > 0 { squad - 1 } else if kind == SOLDIER && !solo { 2 } else { 0 };
                lead |= kind == ARCHANGEL;
                let mut lv = (level + (rng(&mut r) % 3) as f32 - 1.0).clamp(1.0, MAX_LEVEL as f32) as u8;
                while solo && lv < MAX_LEVEL && power(kind, lv) < budget * 0.7 {
                    lv += 1;
                }
                let cost = power(kind, lv);
                if k > 0 && cost > budget {
                    break;
                }
                budget -= cost;
                list.push(pack(kind, lv, 0));
                if solo {
                    break;
                }
            }
        }
        list.truncate(room);
        // Die Vorhut sammelt sich, die Elite mittendrin. Kleine Trupps sind vollzählig.
        let rear = if list.len() > VAN + 4 { list.split_off(VAN) } else { vec![] };
        self.rng = r;
        let s = self.wave_at as usize;
        let (sx, sz) = ((s % n) as f32 + 0.5, (s / n) as f32 + 0.5);
        let born = self.units.len();
        for (k, &e) in list.iter().enumerate() {
            let (dx, dz) = ((k % 3) as f32 * 0.6 - 0.6, (k / 3 % 3) as f32 * 0.6 - 0.6);
            self.enlist(e, no, sx + dx, sz + dz);
        }
        self.send_avengers(sx, sz);
        if no % NEMESIS_EVERY == 0 {
            // Erzfeind: ein Anführer mit Namen, deutlich zäher als seine Leute
            let kind = [PALADIN, MAGE, DIGGER, ARCHER, RITTER, MAGE, DIGGER, ARCHANGEL][(no / NEMESIS_EVERY - 1) as usize % 8];
            let lv = (level as u32 + 2).min(MAX_LEVEL as u32) as u8;
            let id = self.add_unit(kind, lv, sx, sz);
            let u = self.units.last_mut().unwrap();
            u.extra = u.max_hp() * 0.8;
            u.hp = u.max_hp();
            self.nemesis = id;
            self.event(E_NEMESIS, sx, sz, (no / NEMESIS_EVERY - 1) as f32);
        }
        let k = self.units.len() - born;
        self.units[born..].iter_mut().for_each(|u| (u.band, u.sacred) = (no, true));
        // Der Stärkste führt an. Ein Erzfeind führt immer selbst.
        let boss = no % NEMESIS_EVERY == 0;
        let top = self.units[born..].iter().filter(|u| hero(u.kind) && u.kind != THIEF).max_by(|a, b| power(a.kind, a.level).total_cmp(&power(b.kind, b.level)).then(b.id.cmp(&a.id))).map(|u| u.id);
        let leader = if boss { self.nemesis } else { top.or(self.units[born..].first().map(|u| u.id)).unwrap_or(0) };
        if let Some(u) = self.units.iter_mut().find(|u| u.id == leader) {
            u.ward_trap = trap_ward(u.kind, u.level, true, u.rank);
            if !boss {
                u.extra += u.max_hp() * 0.2;
                u.hp = u.max_hp();
            }
        }
        // Jeder Trupp schwört auf ein Element. Der Anführer beherrscht es, ein Teil der anderen trägt eine schwächere Fassung.
        let elem = if no < 3 { 0 } else { [0, 1, 1, 1, 2, 2, 2, 3, 3, 3][rng(&mut self.rng) as usize % 10] };
        for u in &mut self.units[born..] {
            swear(u, elem, u.id == leader);
        }
        let watch = Watch { heart: self.heart_hp, crew: creatures, lost: self.stats.lost, fainted: self.stats.fainted, start: self.dh[s], near: FAR };
        let gather = if k == 1 { 60 } else { crate::trupp::MUSTER + 8 * (k as u16).min(12) };
        let rear_len = rear.len();
        self.bands.push(Band { no, at: s as u16, leader, gather, age: 0, size: (k + rear.len()) as u32, elem, watch, mode, eased: 0, head: leader, chief: self.units.iter().find(|u| u.id == leader).map_or(0, |u| u.kind as u16 | (u.level as u16) << 8), fell: false, rear });
        self.stats.biggest = self.stats.biggest.max((k + rear_len) as u32);
        // Die erste und außergewöhnlich starke Wellen bekommen einen Auftritt
        if leader > 0 && (no == 1 || (no > 3 && (might > self.peak * 1.3 || mode == M_BATTLE))) {
            self.event(E_INTRO, sx, sz, leader as f32);
        }
        self.peak = self.peak.max(might);
        self.event(E_WAVE, sx, sz, k as f32 + 1000.0 * elem as f32);
        // Selten folgt die nächste Gruppe dicht auf, dann sind zwei zugleich da
        let d = self.difficulty as usize;
        let adapt = if self.adaptive { self.adapt } else { 1.0 };
        let close = no > 5 && matches!(mode, M_SQUAD | M_CALM) && rng(&mut self.rng) % 100 < 18;
        let rest = [1.0, 0.8, 1.05, 1.15, 1.5][mode as usize];
        let pause = (270.0 + 13.0 * no.min(18) as f32 - 0.5 * self.fame) * rest * DIFF_PAUSE[d] / adapt.sqrt() * if close { 0.35 } else { 1.0 };
        self.wave_in = (pause * 20.0) as u32 + rng(&mut self.rng) % 600;
        self.wave_at = self.stairs[rng(&mut self.rng) as usize % self.stairs.len()];
    }

    /// Einen Helden der Liste auf die Karte stellen
    fn enlist(&mut self, e: u32, band: u32, x: f32, z: f32) {
        let (kind, lv, rank) = (e as u8, (e >> 8) as u8, (e >> 16) as u8);
        self.add_unit(kind, lv, x, z);
        let u = self.units.last_mut().unwrap();
        (u.band, u.rank, u.sacred) = (band, rank, true);
        u.ward_trap = trap_ward(kind, lv, false, rank);
        u.extra = u.max_hp() * match rank { ELITE => 0.25, MOB => -0.3, _ => 0.0 };
        u.hp = u.max_hp();
    }

    /// Nachzügler strömen aus dem Eingang, sobald die Vorhut losgezogen ist. Steht es schlecht um das Herz, bleiben Leute zu Hause.
    pub fn stream(&mut self, b: &mut Band) {
        if b.gather > 0 || b.rear.is_empty() {
            return;
        }
        let f = self.heart_hp / self.heart_max();
        let d = self.difficulty;
        if b.eased == 0 && f < 0.55 && d < 4 {
            b.eased = 1;
            b.rear.truncate(b.rear.len() / 2);
        }
        if b.eased < 2 && f < if d < 3 { 0.32 } else { 0.18 } && d < 4 {
            b.eased = 2;
            b.rear.clear();
        }
        if self.tick % 5 != 0 || self.units.iter().filter(|u| u.threat()).count() >= CROWD {
            return;
        }
        let Some(e) = b.rear.pop() else { return };
        let n = self.n;
        let s = b.at as usize;
        let k = b.rear.len();
        // Reihum auf den Feldern um die Treppe
        let spots = [s, s - 1, s + 1, s - n, s + n, s - n - 1, s + n + 1, s - n + 1, s + n - 1];
        let t = *spots[k % 9..].iter().chain(&spots).find(|&&t| walk(self.map[t]) && !gate(self.map[t])).unwrap_or(&s);
        let jit = |v: u32| (v % 60) as f32 / 100.0 - 0.3;
        let r = rng(&mut self.rng);
        self.enlist(e, b.no, (t % n) as f32 + 0.5 + jit(r), (t / n) as f32 + 0.5 + jit(r >> 8));
        let u = self.units.last_mut().unwrap();
        u.task = T_MARCH;
        swear(u, b.elem, false);
    }

    /// Letztes Aufbäumen: Schlägt das Herz nur noch schwach, wirft es einmal je Welle alle Helden ringsum nieder und weckt Bewusstlose
    pub fn rear_up(&mut self) {
        if self.difficulty > 3 || self.heart_hp > self.heart_max() * 0.3 || self.tale.surge == self.wave_no || self.crowd == 0 || self.finale.n > 0 {
            return;
        }
        self.tale.surge = self.wave_no;
        let c = self.n as f32 / 2.0 + 0.5;
        let mut us = std::mem::take(&mut self.units);
        for u in us.iter_mut().skip(1).filter(|u| u.hp > 0.0 && !u.held) {
            let (dx, dz) = (u.x - c, u.z - c);
            let q = dx.hypot(dz).max(0.1);
            if u.foe() && q < 8.0 {
                u.begin(crate::kampf::C_DOWN, 50);
                (u.kx, u.kz, u.combo) = (dx / q * 0.16, dz / q * 0.16, 0);
                self.frighten(u, 120);
            } else if u.fainted() && q < 16.0 {
                u.idle();
                u.hp = u.max_hp() * 0.45;
            }
        }
        self.units = us;
        self.event(E_SURGE, c, c, 0.0);
    }

    /// Wertet die abgeschlossene Gruppe aus und passt den adaptiven Wert in kleinen Schritten an.
    pub fn review(&mut self, b: &Band) {
        let w = b.watch;
        let harm = ((w.heart - self.heart_hp) / self.heart_max()).max(0.0);
        let hit = (self.stats.lost - w.lost) as f32 + 0.3 * (self.stats.fainted - w.fainted) as f32;
        let losses = if w.crew > 0 { hit / w.crew as f32 } else { 0.0 };
        let depth = if w.start > 0 && w.start != FAR && w.near != FAR { 1.0 - w.near as f32 / w.start.max(w.near) as f32 } else { 0.5 };
        let long = (b.age as f32 / 9600.0).min(1.0);
        // Eine Schlacht darf wehtun, eine ruhige Welle nicht
        let fair = match b.mode { M_BATTLE => 0.35, M_CALM => -0.25, _ => 0.0 };
        let mut p = (0.7 + fair - 3.0 * harm - 1.4 * losses - 0.35 * depth - 0.2 * long).clamp(-1.0, 1.0);
        if p > 0.0 {
            // Wer nur knapp stärker ist als die Helden, wird nicht gleich härter geprüft
            p *= (self.strength() / 12.0).clamp(0.3, 1.0);
        }
        self.tale.bored = if w.near <= REACH { 0 } else { (self.tale.bored + 1).min(12) };
        self.stats.near += (w.near <= REACH) as u32;
        let disaster = harm > 0.25 || losses > 0.5;
        if self.adaptive {
            let (lo, hi) = DIFF_RANGE[self.difficulty as usize];
            self.adapt = (self.adapt + 0.08 * p - if disaster { 0.045 } else { 0.0 }).clamp(lo, hi);
        }
        if disaster || b.mode == M_BATTLE {
            self.tale.calm = self.tale.calm.max(1 + disaster as u8);
        }
        if disaster {
            self.wave_in += 20 * 90; // Erholungsphase
        }
        self.add_fame(F_VANISHED, 0.6);
    }
    /// Darf die Uhr bis zur nächsten Welle laufen?
    pub fn clock_runs(&self) -> bool {
        // Ein zweiter Erzfeind wartet, bis der erste erledigt ist
        let blocked = self.nemesis > 0 && (self.wave_no + 1) % NEMESIS_EVERY == 0;
        self.bands.len() < crate::trupp::BANDS && !blocked && self.bands.iter().all(|b| b.rear.is_empty()) && self.units.iter().filter(|u| u.threat()).count() < BUSY
    }
}

/// Element des Trupps übernehmen
fn swear(u: &mut Unit, elem: u8, first: bool) {
    if elem == 0 || !(first || rng(&mut u.rng) % 100 < if u.rank == MOB { 20 } else { 45 }) {
        return;
    }
    let f = 0.7 + 0.05 * u.level as f32;
    (u.elem, u.epow, u.ward_el, u.ward) = (elem, if first { 0.6 } else { 0.28 } * f, elem, if first { 0.65 } else { 0.35 });
}
