//! Kampf. Alle Einheiten folgen denselben Regeln: Jeder Angriff ist eine Bewegung aus `MOVES` mit Ausholen,
//! Trefferphase und Erholung. Dazu Ausdauer, Standfestigkeit, Block, Parade, Konter, Rolle, Taumeln, Niederschlag.
//! Der Lord bekommt seine Befehle vom Spieler, alle anderen von `fight`.
use crate::ai::*;
use crate::defs::*;
use crate::nav::*;
use crate::world::*;

pub const C_NONE: u8 = 0;
pub const C_LIGHT: u8 = 1;
pub const C_HEAVY: u8 = 2;
pub const C_ROLL: u8 = 3;
pub const C_BLOCK: u8 = 4;
pub const C_PARRY: u8 = 5;
pub const C_STAGGER: u8 = 6;
pub const C_DRINK: u8 = 7;
pub const C_SHOOT: u8 = 8;
/// Treueschwur am Herz
pub const C_OATH: u8 = 15;
pub const C_CRIT: u8 = 9;
/// Deckung offen nach Parade oder durchbrochenem Block: Der nächste Hieb wird ein Konter
pub const C_OPEN: u8 = 10;
/// Zu Boden geworfen
pub const C_DOWN: u8 = 11;
/// Kurzes Zusammenzucken, auch Abprallen an einem Schild
pub const C_FLINCH: u8 = 12;
/// Todesstoß, siehe finale.rs: wer ihn setzt und wer ihn erleidet
pub const C_GLORY: u8 = 13;
pub const C_DOOM: u8 = 14;
pub const C_LAST: u8 = 15;

pub const COST_ROLL: f32 = 22.0;
pub const COST_PARRY: f32 = 12.0;
pub const FLASKS: u8 = 5;
/// Rolle nach Last: Ticks ohne Treffer, Dauer, Schwung. Leicht, mittel, schwer.
pub const ROLLS: [(u16, u16, f32); 3] = [(8, 11, 1.1), (7, 12, 1.0), (5, 16, 0.78)];
const PARRY: std::ops::RangeInclusive<u16> = 2..=7;
const LORD_PAIN: f32 = 1.3;
/// Volle Aufladung eines schweren Hiebs in Ticks
pub const CHARGE: u16 = 18;

/// Steht beim Ausholen fester
const HYPER: u8 = 1;
/// Wirft zu Boden
const DOWN: u8 = 2;
/// Trifft rundum und lässt sich nicht parieren
const SLAM: u8 = 4;
/// Schickt eine Klingenwelle voraus
const WAVE: u8 = 8;
/// Trifft in der Trefferphase mehrmals
const MULTI: u8 = 16;

/// Eine Angriffsbewegung. Zeiten in Ticks zu 50 ms, Reichweite als Faktor auf `UnitDef::range`,
/// `arc` als Kosinus des halben Trefferwinkels, `lunge` in Feldern, `brk` als Faktor auf die Blockkosten.
pub struct Move {
    pub wind: u16,
    pub act: u16,
    pub rec: u16,
    pub dmg: f32,
    pub push: f32,
    pub stam: f32,
    pub reach: f32,
    pub arc: f32,
    pub lunge: f32,
    pub brk: f32,
    pub flags: u8,
}
#[allow(clippy::too_many_arguments)]
const fn m(wind: u16, act: u16, rec: u16, dmg: f32, push: f32, stam: f32, reach: f32, arc: f32, lunge: f32, brk: f32, flags: u8) -> Move {
    Move { wind, act, rec, dmg, push, stam, reach, arc, lunge, brk, flags }
}
/// Je Waffenart sechs: erster, zweiter, dritter Hieb, schwer, aus dem Lauf, aus der Rolle. Danach Tritt und die Bewegungen der übrigen.
/// Die Haltung zu jeder Nummer steht in web/haltung.js.
pub const PER_CLASS: u8 = 6;
pub static MOVES: [Move; 69] = [
    // Schwert
    m(5, 3, 7, 1.0, 18.0, 16.0, 1.0, 0.1, 0.16, 1.0, 0),
    m(5, 3, 7, 1.0, 18.0, 16.0, 1.0, 0.1, 0.16, 1.0, 0),
    m(7, 3, 10, 1.4, 32.0, 20.0, 1.05, 0.45, 0.24, 1.2, 0),
    m(10, 3, 13, 1.9, 46.0, 30.0, 1.1, 0.35, 0.28, 1.4, HYPER),
    m(6, 3, 11, 1.45, 30.0, 22.0, 1.25, 0.6, 0.5, 1.0, 0),
    m(4, 3, 8, 1.05, 20.0, 14.0, 1.05, 0.2, 0.2, 1.0, 0),
    // Großschwert
    m(9, 4, 12, 1.8, 48.0, 28.0, 1.3, -0.1, 0.2, 1.4, HYPER),
    m(9, 4, 12, 1.8, 48.0, 28.0, 1.3, -0.1, 0.2, 1.4, HYPER),
    m(11, 3, 15, 2.4, 70.0, 34.0, 1.3, 0.5, 0.3, 1.8, HYPER | DOWN),
    m(13, 5, 16, 2.8, 80.0, 42.0, 1.35, -1.0, 0.25, 1.8, HYPER | DOWN),
    m(10, 4, 14, 2.2, 60.0, 34.0, 1.35, 0.2, 0.55, 1.6, HYPER | DOWN),
    m(8, 4, 12, 1.6, 45.0, 26.0, 1.3, 0.0, 0.2, 1.4, 0),
    // Streitkolben
    m(7, 2, 10, 1.4, 44.0, 22.0, 0.95, 0.4, 0.14, 1.7, 0),
    m(7, 2, 10, 1.4, 44.0, 22.0, 0.95, 0.2, 0.14, 1.7, 0),
    m(9, 2, 13, 1.9, 66.0, 28.0, 1.0, 0.4, 0.2, 2.2, DOWN),
    m(12, 2, 15, 2.5, 90.0, 38.0, 1.1, 0.2, 0.24, 3.0, HYPER | DOWN),
    m(8, 2, 12, 1.8, 55.0, 26.0, 1.0, 0.3, 0.5, 2.0, 0),
    m(6, 2, 10, 1.3, 40.0, 20.0, 0.95, 0.2, 0.18, 1.7, 0),
    // Speer
    m(5, 2, 8, 0.95, 16.0, 15.0, 1.6, 0.8, 0.12, 1.0, 0),
    m(5, 2, 8, 0.95, 16.0, 15.0, 1.6, 0.8, 0.12, 1.0, 0),
    m(8, 3, 11, 1.25, 30.0, 22.0, 1.45, 0.0, 0.15, 1.2, 0),
    m(11, 3, 13, 2.0, 46.0, 32.0, 1.75, 0.75, 0.45, 1.4, HYPER),
    m(6, 3, 11, 1.6, 34.0, 24.0, 1.7, 0.7, 0.65, 1.2, 0),
    m(4, 2, 8, 1.0, 18.0, 14.0, 1.55, 0.75, 0.2, 1.0, 0),
    // Dolche
    m(3, 2, 5, 0.62, 9.0, 9.0, 0.82, 0.2, 0.14, 0.8, 0),
    m(3, 2, 5, 0.62, 9.0, 9.0, 0.82, 0.2, 0.14, 0.8, 0),
    m(4, 2, 7, 0.9, 15.0, 12.0, 0.88, 0.5, 0.22, 0.9, 0),
    m(7, 4, 9, 1.4, 24.0, 22.0, 0.95, -0.3, 0.4, 1.0, 0),
    m(4, 2, 8, 1.0, 15.0, 14.0, 0.9, 0.5, 0.6, 0.9, 0),
    m(3, 2, 6, 0.8, 12.0, 10.0, 0.88, 0.3, 0.2, 0.9, 0),
    // 30 Tritt
    m(5, 2, 8, 0.25, 24.0, 14.0, 0.75, 0.5, 0.12, 18.0, 0),
    // 31 Hieb rechts, 32 Rückhand, 33 Überkopf, 34 Schildstoß, 35 Stich
    m(9, 3, 8, 1.9, 22.0, 17.0, 1.05, 0.15, 0.2, 1.0, 0),
    m(8, 3, 9, 1.8, 20.0, 15.0, 1.05, 0.15, 0.2, 1.0, 0),
    m(13, 3, 12, 2.9, 44.0, 26.0, 1.1, 0.5, 0.28, 1.4, 0),
    m(8, 2, 11, 0.9, 46.0, 18.0, 0.95, 0.5, 0.3, 3.0, 0),
    m(10, 2, 11, 2.3, 26.0, 20.0, 1.3, 0.75, 0.45, 1.0, 0),
    // 36 weiter Schwung, 37 Bodenschlag, 38 Sprungschlag
    m(14, 4, 14, 2.9, 52.0, 30.0, 1.25, -0.1, 0.25, 1.5, HYPER),
    m(18, 3, 18, 3.5, 90.0, 38.0, 1.55, -1.0, 0.1, 2.0, HYPER | DOWN | SLAM),
    m(14, 3, 15, 3.0, 60.0, 32.0, 1.15, 0.2, 1.15, 1.8, HYPER | DOWN),
    // 39 schneller Stich, 40 Stich aus dem Lauf
    m(5, 2, 5, 1.1, 9.0, 9.0, 1.0, 0.5, 0.16, 0.8, 0),
    m(9, 2, 9, 1.9, 18.0, 18.0, 1.1, 0.6, 0.95, 0.9, 0),
    // 41 Pranke rechts, 42 Pranke links, 43 Ansprung, 44 Biss
    m(7, 3, 6, 1.5, 16.0, 13.0, 1.0, 0.1, 0.18, 1.0, 0),
    m(6, 3, 8, 1.5, 16.0, 13.0, 1.0, 0.1, 0.18, 1.0, 0),
    m(10, 3, 11, 2.3, 36.0, 22.0, 1.0, 0.3, 1.05, 1.2, 0),
    m(6, 2, 7, 1.5, 12.0, 11.0, 1.0, 0.5, 0.2, 0.9, 0),
    // 45 Wegstoßen, 46 Drehung
    m(6, 2, 9, 0.7, 36.0, 14.0, 1.0, 0.4, 0.05, 2.0, 0),
    m(12, 5, 14, 2.4, 40.0, 28.0, 1.1, -1.0, 0.3, 1.3, 0),
    // Ab 47 je Waffenart vier weitere: Abschluss der Hiebfolge, zweiter schwerer Hieb, Ausfall nach dem Satz zurück, Waffenkunst
    // Schwert: Mondsichel
    m(6, 3, 12, 1.65, 44.0, 22.0, 1.15, 0.0, 0.35, 1.3, 0),
    m(8, 3, 14, 2.2, 62.0, 32.0, 1.15, 0.0, 0.3, 1.5, HYPER | DOWN),
    m(4, 3, 9, 1.35, 26.0, 16.0, 1.35, 0.7, 0.6, 1.0, 0),
    m(8, 4, 14, 2.0, 50.0, 18.0, 1.3, -0.2, 0.3, 1.5, HYPER | WAVE),
    // Großschwert: Erdspalter
    m(10, 4, 16, 2.6, 80.0, 36.0, 1.4, -0.1, 0.3, 1.8, HYPER | DOWN),
    m(12, 4, 18, 3.2, 95.0, 44.0, 1.45, 0.4, 0.4, 2.0, HYPER | DOWN),
    m(8, 3, 13, 2.0, 55.0, 28.0, 1.4, 0.5, 0.6, 1.5, 0),
    m(14, 3, 18, 3.0, 90.0, 26.0, 1.3, -1.0, 0.1, 2.0, HYPER | DOWN | SLAM | WAVE),
    // Streitkolben: Donnerschlag
    m(8, 2, 14, 2.1, 75.0, 30.0, 1.1, 0.2, 0.25, 2.4, DOWN),
    m(10, 3, 16, 2.8, 95.0, 40.0, 1.15, -0.1, 0.3, 3.0, HYPER | DOWN),
    m(6, 2, 11, 1.6, 50.0, 22.0, 1.1, 0.4, 0.55, 2.0, 0),
    m(12, 3, 18, 3.2, 110.0, 28.0, 1.7, -1.0, 1.2, 3.0, HYPER | DOWN | SLAM),
    // Speer: Durchbohrer
    m(7, 3, 11, 1.5, 34.0, 22.0, 1.6, 0.6, 0.4, 1.2, 0),
    m(9, 4, 14, 2.0, 48.0, 32.0, 1.45, -1.0, 0.2, 1.4, HYPER),
    m(4, 2, 9, 1.45, 26.0, 16.0, 1.7, 0.8, 0.65, 1.0, 0),
    m(9, 8, 14, 2.6, 70.0, 24.0, 1.7, 0.5, 1.9, 2.0, HYPER | DOWN),
    // Dolche: Schattentanz
    m(4, 3, 7, 1.1, 20.0, 14.0, 1.0, -0.2, 0.3, 1.0, 0),
    m(5, 3, 9, 1.5, 26.0, 20.0, 1.05, 0.2, 0.55, 1.0, 0),
    m(3, 2, 6, 1.0, 16.0, 12.0, 1.05, 0.5, 0.75, 0.9, 0),
    m(5, 12, 10, 0.75, 16.0, 22.0, 1.15, -1.0, 1.0, 1.0, HYPER | MULTI),
    // Peitsche der Domina: weiter Schlag aus dem Handgelenk, Knall von oben
    m(10, 3, 11, 1.45, 14.0, 15.0, 2.6, 0.25, 0.05, 0.7, 0),
    m(13, 2, 13, 2.2, 34.0, 20.0, 3.0, 0.88, 0.08, 0.9, 0),
];
const WHIP: u8 = 67;
const CRACK: u8 = 68;
/// Zusatzbewegungen einer Waffenart: 0 Abschluss, 1 zweiter schwerer Hieb, 2 Ausfall nach dem Satz, 3 Waffenkunst
pub const fn special(class: u8, k: u8) -> u8 {
    47 + class * 4 + k
}
/// Mana je Waffenkunst
pub const ART_MANA: f32 = 26.0;
const KICK: u8 = 30;
const SHOVE: u8 = 45;

/// Eröffnungen und Folgeschläge je Art
fn moveset(kind: u8) -> (&'static [u8], &'static [u8]) {
    match kind {
        KNIGHT => (&[31, 33, 34, 35], &[32, 33]),
        DIGGER => (&[33, 46, 31], &[32, 33]),
        WORKER => (&[39, 40, 45], &[39]),
        THIEF => (&[39, 40], &[39, 41, 39]),
        PALADIN => (&[36, 37, 38, 34, 31], &[32, 36]),
        SOLDIER => (&[35, 39, 34, 35], &[39, 35]),
        RITTER => (&[31, 33, 40, 34], &[32, 33]),
        ANGEL => (&[38, 35, 31, 40], &[32, 35]),
        ARCHANGEL => (&[36, 37, 38, 46], &[32, 36]),
        ORK => (&[33, 36, 31, 38], &[32, 33, 36]),
        NACHTMAHR => (&[43, 44, 41], &[44, 42]),
        UNICORN => (&[43, 43, 44, 41], &[44, 42]),
        SCHRAT => (&[41, 37, 33], &[42, 41]),
        DAEMON => (&[36, 37, 41, 38], &[42, 32, 36]),
        SCHURKE => (&[39, 40], &[39, 41, 39]),
        DUNKELRITTER => (&[31, 33, 40, 34], &[32, 33]),
        ROSTKNECHT => (&[36, 33, 37], &[36, 32]),
        DOMINA => (&[WHIP, WHIP, CRACK, 30], &[WHIP, CRACK]),
        ZELLENGEIST => (&[40, 41, 35], &[42, 39]),
        _ => (&[SHOVE], &[]),
    }
}

impl Unit {
    pub fn max_stam(&self) -> f32 {
        100.0 + self.perk.stam
    }
    pub fn max_poise(&self) -> f32 {
        14.0 + self.max_hp() * 0.2 + self.perk.poise
    }
    pub fn begin(&mut self, act: u8, n: u16) {
        (self.act, self.act_t, self.act_n, self.rush) = (act, 0, n, self.rush & 2);
        self.struck.clear();
    }
    pub fn swing(&mut self, mv: u8) {
        let v = &MOVES[mv as usize];
        self.tire(v.stam);
        self.begin(if v.push >= 44.0 { C_HEAVY } else { C_LIGHT }, 0);
        self.mv = mv;
    }
    pub fn attacking(&self) -> bool {
        matches!(self.act, C_LIGHT | C_HEAVY)
    }
    pub fn tire(&mut self, cost: f32) {
        self.stam = (self.stam - cost).max(0.0);
        self.rest = if self.stam == 0.0 { 24 } else { 11 };
    }
    /// Anteil, den ein Block abfängt
    pub fn guard(&self) -> f32 {
        let base = if self.perk.shield > 0.0 { 0.62 + 0.06 * self.perk.shield } else { match self.kind { PALADIN => 0.85, RITTER | DUNKELRITTER => 0.82, KNIGHT => 0.7, SOLDIER => 0.72, _ => 0.35 } };
        (base + self.perk.block + if self.kind == SOLDIER { 0.07 * self.pals as f32 } else { 0.0 }).min(0.96)
    }
    pub fn shielded(&self) -> bool {
        self.perk.shield > 0.0 || matches!(self.kind, KNIGHT | PALADIN | SOLDIER | RITTER | DUNKELRITTER)
    }
    /// Leichtfüßige weichen aus, statt zu blocken
    fn nimble(&self) -> bool {
        matches!(self.kind, SCHURKE | ZELLENGEIST | THIEF | ARCHER | MORCHLING | HEXER | MAGE | HEALER | PRIEST | HEXE | NACHTMAHR | ANGEL | UNICORN)
    }
    /// Wie sich die Last auf die Rolle auswirkt. Nur der Lord schleppt genug, dass es zählt.
    pub fn roll(&self) -> (u16, u16, f32) {
        ROLLS[if self.kind == LORD { self.perk.burden() } else { 1 }]
    }
    /// Ausholen, Trefferphase und Erholung der laufenden Handlung in Ticks
    pub fn phases(&self) -> (u16, u16, u16) {
        let k = (1.0 - self.perk.haste) * if self.rush & 2 != 0 { 0.8 } else { 1.0 };
        let cd = def(self.kind).cd as f32 * k;
        match self.act {
            C_LIGHT | C_HEAVY => {
                let v = &MOVES[self.mv as usize];
                let wind = v.wind as f32 * k * if self.rush & 1 != 0 { 0.75 } else { 1.0 };
                ((wind as u16).max(2) + self.act_n, v.act, (v.rec as f32 * k) as u16)
            }
            C_SHOOT if self.kind == LORD => (6, 1, 8),
            C_SHOOT => ((cd * 0.4) as u16, 1, (cd * 0.3) as u16),
            C_ROLL => (0, 0, self.roll().1),
            C_PARRY => (0, 0, 14),
            C_DRINK => (14, 1, 9),
            C_CRIT => (7, 1, 13),
            _ => (0, 0, self.act_n.max(1)),
        }
    }
    /// Fortschritt für die Anzeige: 0 bis 1 Ausholen, 1 bis 2 Treffer, 2 bis 3 Erholung. Einfache Handlungen: 0 bis 1.
    pub fn stage(&self) -> f32 {
        let (w, a, r) = self.phases();
        let t = self.act_t;
        if !matches!(self.act, C_LIGHT | C_HEAVY | C_CRIT) {
            t as f32 / (w + a + r).max(1) as f32
        } else if t < w {
            t as f32 / w as f32
        } else if t < w + a {
            1.0 + (t - w) as f32 / a as f32
        } else {
            2.0 + ((t - w - a) as f32 / r.max(1) as f32).min(0.99)
        }
    }
    pub fn reach(&self) -> f32 {
        let d = def(self.kind);
        if d.range > 2.0 { 0.32 } else { d.range }
    }
    pub fn facing(&self, x: f32, z: f32) -> f32 {
        let (ex, ez) = (x - self.x, z - self.z);
        let q = (ex * ex + ez * ez).sqrt();
        let l = (self.dx * self.dx + self.dz * self.dz).sqrt().max(1e-3);
        if q < 0.06 { 1.0 } else { (ex * self.dx + ez * self.dz) / q / l }
    }
    pub fn turn(&mut self, dx: f32, dz: f32, k: f32) {
        // Bei genau entgegengesetzter Richtung gibt es keine Mitte: seitlich ausweichen
        let (mut x, mut z) = (self.dx + (dx - self.dx) * k, self.dz + (dz - self.dz) * k);
        let mut l = (x * x + z * z).sqrt();
        if l < 0.15 {
            (x, z, l) = (-self.dz, self.dx, (self.dx * self.dx + self.dz * self.dz).sqrt().max(1e-3));
        }
        (self.dx, self.dz) = (x / l, z / l);
    }
    fn knock(&mut self, dx: f32, dz: f32, k: f32) {
        (self.kx, self.kz) = (dx * k, dz * k);
    }
}
fn gap(a: &Unit, b: &Unit) -> f32 {
    (a.x - b.x).hypot(a.z - b.z)
}

impl World {
    /// Lässt sich diese Einheit gerade treffen?
    fn target_for(&self, by_hero: bool, o: &Unit) -> bool {
        o.hp > 0.0 && !o.held && if by_hero { !hero(o.kind) && !o.fainted() && (o.kind != LORD || matches!(self.lord.state, EGO | RETURN)) } else { o.foe() }
    }

    /// Laufende Handlung einen Tick weiterführen. true, solange die Einheit damit beschäftigt ist.
    pub fn advance(&mut self, us: &mut [Unit], i: usize) -> bool {
        let u = &mut us[i];
        if matches!(u.task, T_DOWN | T_JAIL | T_BOUND) || (u.kind == LORD && self.lord.state != EGO) {
            u.act = C_NONE;
            u.hold = 0;
            u.stam = u.max_stam();
            return false;
        }
        // Trefferstopp: Klinge und Getroffener stehen einen Augenblick still
        if u.still_now {
            u.anim = A_IDLE;
            return true;
        }
        u.poise = if u.poise > 0.0 { (u.poise - 0.4).max(0.0) } else { (u.poise + 0.8).min(0.0) };
        if u.rest > 0 {
            u.rest -= 1;
        } else if matches!(u.act, C_NONE | C_BLOCK | C_STAGGER | C_OPEN | C_DOWN | C_FLINCH) {
            u.stam = (u.stam + 1.6 * (1.0 + u.perk.breath) * if u.act == C_BLOCK { 0.35 } else { 1.0 }).min(u.max_stam());
        }
        if u.act == C_NONE {
            return false;
        }
        u.act_t += 1;
        u.anim = A_IDLE;
        let (wind, active, rec) = u.phases();
        let t = u.act_t;
        match u.act {
            C_LIGHT | C_HEAVY => {
                let v = &MOVES[u.mv as usize];
                // Beim Ausholen dem Gegner folgen, kurz vor dem Schlag steht die Richtung fest
                if us[i].kind != LORD && t * 10 < wind * 7 {
                    if let Ok(j) = us.binary_search_by_key(&us[i].target, |o| o.id) {
                        let (ex, ez) = (us[j].x - us[i].x, us[j].z - us[i].z);
                        let l = ex.hypot(ez).max(0.05);
                        us[i].turn(ex / l, ez / l, 0.22);
                    }
                }
                if t + 2 >= wind && t < wind + active {
                    // Ausfallschritt, endet vor dem Gegner
                    let k = v.lunge / (active + 2) as f32 * if us[i].slow > 0 { 0.4 } else { 1.0 };
                    let (side, me) = (hero(us[i].kind), us[i].clone());
                    let stop = us.iter().any(|o| o.id != me.id && self.target_for(side, o) && gap(&me, o) < def(me.kind).radius + def(o.kind).radius + 0.1 && me.facing(o.x, o.z) > 0.4);
                    if !stop {
                        (us[i].vx, us[i].vz) = (me.dx * k, me.dz * k);
                    }
                }
                if t >= wind && t < wind + active {
                    if v.flags & MULTI != 0 && (t - wind) % 3 == 0 {
                        us[i].struck.clear();
                    }
                    if t == wind && v.flags & WAVE != 0 {
                        let u = &us[i];
                        let (el, pow) = u.weapon();
                        let dmg = def(u.kind).dmg * level_factor(u.level) * (1.0 + u.perk.dmg + u.perk.magic * 0.5) * 1.5;
                        let quake = v.flags & SLAM != 0;
                        self.shots.push(Shot { x: u.x + u.dx * 0.3, z: u.z + u.dz * 0.3, dx: u.dx * 0.3, dz: u.dz * 0.3, dmg: if quake { dmg * 1.2 } else { dmg }, life: if quake { 13 } else { 15 }, kind: if quake { crate::fallen::S_QUAKE } else { crate::fallen::S_WAVE }, hero: false, owner: u.id, el, pow, ..Default::default() });
                    }
                    if t == wind {
                        let u = &us[i];
                        let w = weight(u) + if u.kind == LORD { 10.0 } else { 0.0 };
                        self.event(E_SWING, u.x, u.z, w);
                        // Weite Schwünge prallen in engen Gängen an der Mauer ab
                        if self.cramped(u, v) {
                            let (x, z) = (u.x + u.dx * 0.2, u.z + u.dz * 0.2);
                            us[i].begin(C_FLINCH, 10);
                            (us[i].combo, us[i].hold) = (0, 1);
                            self.event(E_CLANK, x, z, 0.0);
                            return true;
                        }
                    }
                    self.sweep(us, i);
                }
            }
            C_SHOOT if t == wind => self.release(us, i),
            C_ROLL => {
                // Ohne Richtung nur ein Satz zurück
                let hop = u.mv == 1;
                let k = if hop { if t < 7 { 0.085 } else { 0.0 } } else if t < 9 { 0.115 } else { 0.05 } * (1.0 + u.perk.speed) * u.roll().2 * if u.slow > 0 { 0.5 } else { 1.0 };
                (u.vx, u.vz) = (u.ax * k, u.az * k);
            }
            C_DRINK if t == wind => {
                u.hp = (u.hp + u.max_hp() * 0.45).min(u.max_hp());
                let (x, z) = (u.x, u.z);
                self.event(E_DRINK, x, z, 0.0);
            }
            C_CRIT if t == wind => self.crit(us, i),
            _ => {}
        }
        let u = &mut us[i];
        if t >= wind + active + rec && !(u.kind == LORD && u.act == C_BLOCK) {
            let (was, left) = (u.act, u.combo);
            u.begin(C_NONE, 0);
            if u.kind != LORD && left > 0 && matches!(was, C_LIGHT | C_HEAVY) {
                self.follow_up(us, i);
                return us[i].act != C_NONE;
            }
            return false;
        }
        // Mit erhobenem Schild bleibt eine Kreatur beweglich
        !(u.kind != LORD && u.act == C_BLOCK)
    }

    /// Steht links oder rechts eine Mauer so nah, dass ein weiter Schwung sie trifft?
    fn cramped(&self, u: &Unit, v: &Move) -> bool {
        if v.arc >= 0.0 || v.flags & SLAM != 0 || def(u.kind).range > 2.0 {
            return false;
        }
        let r = u.reach() * v.reach * 0.82;
        [1.0, -1.0].iter().any(|s| {
            let (x, z) = (u.x + (u.dx * 0.35 - u.dz * s * 0.94) * r, u.z + (u.dz * 0.35 + u.dx * s * 0.94) * r);
            let m = self.map[z.max(0.0) as usize * self.n + x.max(0.0) as usize];
            !open(m) || door(m)
        })
    }

    /// Trefferphase: Jeder Gegner im Bogen wird je Hieb einmal getroffen
    fn sweep(&mut self, us: &mut [Unit], i: usize) {
        let n = self.n;
        let u = &us[i];
        let (x, z, side, id, kind) = (u.x, u.z, hero(u.kind), u.id, u.kind);
        let v = &MOVES[u.mv as usize];
        let charge = if kind == LORD { 1.0 + 0.9 * u.act_n as f32 / CHARGE as f32 } else { 1.0 };
        let dmg = def(kind).dmg * level_factor(u.level) * (1.0 + u.perk.dmg) * v.dmg * charge * if def(kind).range > 2.0 { 0.6 } else { 1.0 };
        // Die Domina blüht unter Schmerzen auf
        let dmg = if kind == DOMINA { dmg * (1.0 + 0.8 * (1.0 - u.hp / u.max_hp())) } else { dmg };
        // Seite an Seite mit Kumpels kämpft es sich besser
        let dmg = if creature(kind) { dmg * (1.0 + 0.06 * u.pals as f32) } else { dmg };
        // Ruft das Herz, schlagen alle entschlossener zu
        let dmg = if self.danger && !hero(kind) && kind != LORD { dmg * 1.25 } else { dmg };
        // Ein Fluch macht die Arme schwer
        let dmg = if u.hex > 0 { dmg * 0.65 } else { dmg };
        let reach = u.reach() * v.reach;
        let w = weight(u);
        let most = if kind == LORD || v.flags & SLAM != 0 { 99 } else { 2 };
        for j in 0..us.len() {
            if us[i].struck.len() >= most || !us[i].attacking() {
                break;
            }
            let o = &us[j];
            if j == i || !self.target_for(side, o) || us[i].struck.contains(&o.id) || us[i].facing(o.x, o.z) < v.arc {
                continue;
            }
            let q = ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z)).sqrt();
            if q > reach + def(o.kind).radius || !clear_line(n, &self.map, x, z, o.x, o.z, 0.0) {
                continue;
            }
            let oid = o.id;
            us[i].struck.push(oid);
            let was = us[j].act;
            let hit = self.strike(us, j, dmg, v.push * charge.sqrt(), Some(i), (x, z), id);
            if self.finale.n > 0 {
                return;
            }
            let dead = us[j].hp <= 0.0;
            if hit {
                let (ex, ez) = ((us[j].x - x) / q.max(0.05), (us[j].z - z) / q.max(0.05));
                let big = 60.0 / us[j].max_poise().max(20.0);
                us[j].knock(ex, ez, (0.03 + v.push * 0.0016) * big.min(1.3) * if kind == LORD { 1.25 } else { 1.0 });
                // Trefferstopp nach Wucht, bei mehreren Zielen nur einmal
                let stop = if dead && kind == LORD { 3 } else if w >= 2.0 || dead || kind == LORD && w >= 1.0 { 2 } else { 1 };
                us[i].hold = us[i].hold.max(stop);
                us[j].hold = us[j].hold.max(stop);
                let steal = us[i].perk.steal * dmg;
                us[i].hp = (us[i].hp + steal).min(us[i].max_hp());
                if kind == NACHTMAHR && us[j].threat() && rng(&mut us[j].rng) % 100 < 25 {
                    let mut v = std::mem::take(&mut us[j]);
                    self.frighten(&mut v, 70);
                    us[j] = v;
                }
                let (el, pow) = us[i].weapon();
                let metal = matches!(us[j].kind, ROSTKNECHT | PALADIN | KNIGHT | SOLDIER | RITTER | DUNKELRITTER | ARCHANGEL) as u8 as f32;
                self.event(E_IMPACT, us[j].x, us[j].z, w + if kind == LORD { 10.0 } else { 0.0 } + if us[j].kind == LORD { 20.0 } else { 0.0 } + metal * 40.0 + dead as u8 as f32 * 80.0);
                self.sear(us, j, dmg * pow, id, el);
                if self.finale.n > 0 {
                    return;
                }
            } else if was == C_BLOCK && us[i].attacking() {
                // Das Element schlägt teilweise durch den Schild
                let (el, pow) = us[i].weapon();
                self.sear(us, j, dmg * pow * 0.35, id, el);
                if self.finale.n > 0 {
                    return;
                }
                us[i].hold = us[i].hold.max(1);
                // Leichte Hiebe prallen von einem guten Schild ab
                if v.push < 24.0 && us[j].guard() >= 0.8 {
                    us[i].begin(C_FLINCH, 9);
                    us[i].combo = 0;
                }
            }
        }
    }

    /// Ein Treffer kommt an: Rolle, Parade und Block entscheiden, was davon übrig bleibt. true bei offenem Treffer.
    pub fn strike(&mut self, us: &mut [Unit], j: usize, mut dmg: f32, push: f32, melee: Option<usize>, from: (f32, f32), by: u32) -> bool {
        if self.finale.n > 0 {
            return false;
        }
        let mv = melee.filter(|&i| us[i].attacking()).map(|i| &MOVES[us[i].mv as usize]);
        let flags = mv.map_or(0, |m| m.flags);
        let v = &mut us[j];
        let (x, z) = (v.x, v.z);
        if (v.act == C_ROLL && (1..=v.roll().0).contains(&v.act_t)) || v.act == C_CRIT || (v.act == C_DOWN && v.act_t < v.act_n.saturating_sub(3)) {
            self.event(E_DODGE, x, z, v.kind as f32);
            return false;
        }
        let side = v.facing(from.0, from.1);
        if let (Some(i), true) = (melee, side > 0.3 && v.act == C_PARRY && PARRY.contains(&v.act_t) && flags & SLAM == 0) {
            v.stam = (v.stam + 20.0).min(v.max_stam());
            v.hold = 2;
            us[i].begin(C_OPEN, 38);
            (us[i].poise, us[i].combo, us[i].hold) = (0.0, 0, 2);
            self.event(E_PARRY, x, z, us[j].kind as f32);
            return false;
        }
        if side > 0.2 && v.act == C_BLOCK {
            let g = v.guard();
            v.tire(dmg * (1.35 - g) * mv.map_or(1.0, |m| m.brk));
            let l = (x - from.0).hypot(z - from.1).max(0.05);
            v.knock((x - from.0) / l, (z - from.1) / l, 0.012 + push * 0.0006);
            if v.stam > 0.0 {
                self.event(E_BLOCK, x, z, us[j].kind as f32);
                self.hurt(us, j, dmg * (1.0 - g), by);
            } else {
                v.begin(C_OPEN, 30);
                self.event(E_BREAK, x, z, us[j].kind as f32);
                self.hurt(us, j, dmg * (1.0 - g * 0.6), by);
            }
            return false;
        }
        if side < -0.45 && melee.is_some() {
            dmg *= 1.3 + melee.map_or(0.0, |i| us[i].perk.crit * 0.5);
        }
        // Offene Treffer schmerzen den Lord mehr als seine Kreaturen: Deckung und Ausweichen sollen zählen
        if us[j].kind == LORD {
            dmg *= LORD_PAIN;
        }
        self.hurt(us, j, dmg, by);
        if self.finale.n > 0 {
            return false;
        }
        let v = &mut us[j];
        if v.hp > 0.0 && !matches!(v.act, C_OPEN | C_DOWN) && v.kind != WORKER {
            v.poise += push;
            // Wer schon ausholt, steht fester. Schwere Bewegungen noch mehr.
            let (w, a, _) = v.phases();
            let tough = if v.attacking() && v.act_t * 2 >= w && v.act_t < w + a { if MOVES[v.mv as usize].flags & HYPER != 0 { 2.2 } else { 1.25 } } else { 1.0 };
            if v.poise > v.max_poise() * tough {
                let down = flags & DOWN != 0 && !heavy(v.kind) && v.id != self.nemesis;
                v.poise = -25.0;
                v.combo = 0;
                v.begin(if down { C_DOWN } else { C_STAGGER }, if down { 30 } else { 13 });
                self.event(E_STAGGER, x, z, us[j].kind as f32);
            } else if matches!(v.act, C_NONE | C_DRINK | C_BLOCK) && push >= 9.0 {
                v.begin(C_FLINCH, 6);
                v.shaken = 1;
            }
        }
        true
    }

    /// Konter in die offene Deckung oder Stich in den Rücken
    fn crit(&mut self, us: &mut [Unit], i: usize) {
        let (id, side) = (us[i].id, hero(us[i].kind));
        let Ok(j) = us.binary_search_by_key(&us[i].target, |o| o.id) else { return };
        if !self.target_for(side, &us[j]) || gap(&us[i], &us[j]) > 0.95 {
            return;
        }
        let back = us[j].facing(us[i].x, us[i].z) < 0.0;
        let class = if us[i].kind == LORD && us[i].perk.class == 4 { 1.6 } else { 1.0 };
        let dmg = def(us[i].kind).dmg * level_factor(us[i].level) * (1.0 + us[i].perk.dmg) * (if back { 3.0 } else { 3.9 } + us[i].perk.crit * 2.0) * class;
        let (dx, dz) = (us[i].dx, us[i].dz);
        self.event(E_CRIT, us[j].x, us[j].z, us[j].kind as f32 + if us[i].kind == LORD { 100.0 } else { 0.0 });
        self.hurt(us, j, dmg, id);
        if self.finale.n > 0 {
            return;
        }
        us[j].knock(dx, dz, 0.07);
        let big = heavy(us[j].kind) || us[j].id == self.nemesis;
        us[j].begin(if big { C_STAGGER } else { C_DOWN }, if big { 24 } else { 34 });
        (us[j].poise, us[j].combo) = (-40.0, 0);
        (us[i].hold, us[j].hold) = (3, 3);
    }
    /// Gegner in Griffweite, der sich kontern oder von hinten erstechen lässt
    fn open_foe(&self, us: &[Unit], i: usize) -> Option<usize> {
        let (u, side) = (&us[i], hero(us[i].kind));
        (0..us.len()).find(|&j| {
            let o = &us[j];
            if j == i || !self.target_for(side, o) || u.facing(o.x, o.z) < 0.3 {
                return false;
            }
            let q = gap(u, o);
            let back = (matches!(u.kind, LORD | SCHURKE) || u.level >= 3) && o.facing(u.x, u.z) < -0.6 && o.id != self.nemesis && !matches!(o.act, C_ROLL | C_DOWN) && q < 0.4 && u.dx * o.dx + u.dz * o.dz > 0.4;
            back || (o.act == C_OPEN && q < u.reach() + 0.14 + def(o.kind).radius)
        })
    }
    fn begin_crit(&mut self, us: &mut [Unit], i: usize, j: usize) {
        // Beide in Stellung bringen, das Opfer kommt nicht mehr weg
        let (dx, dz, q) = { let q = gap(&us[i], &us[j]).max(0.05); ((us[j].x - us[i].x) / q, (us[j].z - us[i].z) / q, q) };
        let id = us[j].id;
        let u = &mut us[i];
        (u.dx, u.dz, u.target) = (dx, dz, id);
        u.begin(C_CRIT, 0);
        let step = (q - 0.3).clamp(-0.1, 0.25);
        slide(self.n, &self.map, &mut u.x, &mut u.z, dx * step, dz * step, 0.07, u.kind == LORD);
        us[j].begin(C_OPEN, 24);
    }

    /// Geschoss verlässt die Hand
    fn release(&mut self, us: &mut [Unit], i: usize) {
        let u = &us[i];
        let (mut dx, mut dz) = (u.dx, u.dz);
        let magic = if matches!(u.kind, ARCHER) { u.perk.dmg } else { u.perk.magic + u.perk.dmg * 0.5 };
        let (mut dmg, v, life) = if u.kind == LORD { (34.0, 0.34, 55) } else { (def(u.kind).dmg, 0.3, 45) };
        // Magier schleudern ganz, was sie beherrschen, Pfeile tragen nur einen Teil davon
        let (el, pow) = match u.kind {
            LORD => (crate::element::FIRE, 1.0),
            MAGE => (if u.elem > 0 { u.elem } else { crate::element::FIRE }, 1.0),
            _ => u.weapon(),
        };
        dmg *= level_factor(u.level) * (1.0 + magic) * if u.hex > 0 { 0.65 } else { 1.0 };
        if let Some(j) = us.binary_search_by_key(&u.target, |o| o.id).ok().filter(|_| u.kind != LORD) {
            let (ex, ez) = (us[j].x - u.x, us[j].z - u.z);
            let q = (ex * ex + ez * ez).sqrt().max(0.01);
            (dx, dz) = (ex / q, ez / q);
        }
        self.shots.push(Shot { x: u.x, z: u.z, dx: dx * v, dz: dz * v, dmg, life, kind: u.kind, hero: hero(u.kind), owner: u.id, el, pow, ..Default::default() });
        self.event(E_SHOT, us[i].x, us[i].z, us[i].kind as f32);
    }

    /// Bewegung wählen, die auf diese Entfernung trifft. `open`: Zeitfenster des Gegners in Ticks, 0 = keins.
    fn pick_move(&self, u: &Unit, list: &[u8], q: f32, tr: f32, guarded: bool, open: u16, crowd: usize, r: u32) -> Option<u8> {
        let weigh = |mv: u8| {
            let v = &MOVES[mv as usize];
            let far = u.reach() * v.reach + tr + v.lunge * 0.8;
            if q > far {
                return 0;
            }
            let mut w = 10u32;
            // Sprünge nur aus der Entfernung, für die sie gedacht sind
            if v.lunge > 0.8 {
                w = if q > 0.75 { 22 } else { 2 };
            }
            if guarded {
                w = (w as f32 * v.brk * v.brk) as u32;
            }
            if v.arc < 0.0 {
                w = if self.cramped(u, v) { 1 } else { w / 2 + 14 * crowd as u32 };
            }
            if open > 0 {
                w = if v.wind <= open { (v.dmg * 14.0) as u32 } else { 1 };
            }
            w.max(1)
        };
        let sum: u32 = list.iter().map(|&k| weigh(k)).sum();
        let mut roll = r % sum.max(1);
        list.iter().copied().find(|&k| {
            let w = weigh(k);
            if w == 0 {
                return false;
            }
            if roll < w { true } else { roll -= w; false }
        })
    }

    /// Nächster Schlag einer Kette
    fn follow_up(&mut self, us: &mut [Unit], i: usize) {
        let left = us[i].combo - 1;
        us[i].combo = 0;
        let Ok(j) = us.binary_search_by_key(&us[i].target, |o| o.id) else { return };
        if !self.target_for(hero(us[i].kind), &us[j]) || us[i].stam < 18.0 {
            return;
        }
        let (q, tr) = (gap(&us[i], &us[j]), def(us[j].kind).radius);
        let r = rng(&mut us[i].rng);
        let Some(mv) = self.pick_move(&us[i], moveset(us[i].kind).1, q - 0.1, tr, us[j].act == C_BLOCK, 0, 0, r) else { return };
        let (dx, dz) = ((us[j].x - us[i].x) / q.max(0.05), (us[j].z - us[i].z) / q.max(0.05));
        let u = &mut us[i];
        u.turn(dx, dz, 0.8);
        u.swing(mv);
        u.rush |= 1;
        u.combo = left;
        u.cd += MOVES[mv as usize].wind + MOVES[mv as usize].rec;
    }

    /// Schritt relativ zum Gegner: vor (+) und seitlich, ohne in Wände zu laufen
    fn pace(&self, u: &mut Unit, dx: f32, dz: f32, ahead: f32, side: f32, pace: f32) {
        for s in [side, -side, 0.0] {
            let (mx, mz) = (dx * ahead - dz * s, dz * ahead + dx * s);
            let l = mx.hypot(mz);
            if l > 0.05 && !blocked(self.n, &self.map, u.x + mx / l * 0.16, u.z + mz / l * 0.16, 0.08, false) {
                let k = def(u.kind).speed * (1.0 + u.perk.speed) * pace * if u.slow > 0 { 0.35 } else { 1.0 } / l.max(1.0);
                (u.vx, u.vz) = (mx * k, mz * k);
                u.anim = A_WALK;
                return;
            }
        }
    }
    fn dodge(&self, u: &mut Unit, dx: f32, dz: f32, back: f32, r: u32) -> bool {
        let s = if r % 2 == 0 { 1.0 } else { -1.0 };
        for s in [s, -s, 0.0] {
            let (rx, rz) = (-dx * back - dz * s, -dz * back + dx * s);
            let l = rx.hypot(rz).max(0.05);
            let (rx, rz) = (rx / l, rz / l);
            if !blocked(self.n, &self.map, u.x + rx * 0.6, u.z + rz * 0.6, 0.1, false) {
                (u.ax, u.az) = (rx, rz);
                u.tire(COST_ROLL);
                u.begin(C_ROLL, 0);
                // Wuchtige Gestalten machen nur einen Satz zurück
                u.mv = !u.nimble() as u8;
                if u.mv == 0 {
                    (u.dx, u.dz) = (rx, rz);
                }
                return true;
            }
        }
        false
    }

    /// Verhalten im Kampf für alle außer dem Lord. Läuft, solange keine Handlung läuft oder nur der Schild oben ist.
    pub fn fight(&mut self, us: &mut [Unit], i: usize) {
        let n = self.n;
        let side = hero(us[i].kind);
        let Some(j) = us.binary_search_by_key(&us[i].target, |u| u.id).ok().filter(|&j| self.target_for(side, &us[j])) else {
            return us[i].idle();
        };
        let (me, foe) = (&us[i], &us[j]);
        let (tx, tz, tr) = (foe.x, foe.z, def(foe.kind).radius);
        let q = gap(me, foe).max(0.01);
        let (dx, dz) = ((tx - me.x) / q, (tz - me.z) / q);
        let sees = clear_line(n, &self.map, me.x, me.z, tx, tz, 0.0);
        // Was tut der Gegner gerade?
        let (fw, fa, fr) = foe.phases();
        let ft = foe.act_t;
        let threat = foe.attacking() && foe.facing(me.x, me.z) > MOVES[foe.mv as usize].arc.min(0.4) - 0.15;
        let fr_reach = foe.reach() * MOVES[foe.mv as usize].reach + MOVES[foe.mv as usize].lunge * 0.7 + def(me.kind).radius;
        let danger = threat && ft + 5 >= fw && ft < fw + fa && q < fr_reach + 0.08;
        // Zeitfenster, in dem er sich nicht wehren kann
        let open = match foe.act {
            C_STAGGER | C_OPEN | C_FLINCH => foe.act_n.saturating_sub(ft),
            C_DRINK => 24u16.saturating_sub(ft),
            C_LIGHT | C_HEAVY if ft >= fw + fa => (fw + fa + fr).saturating_sub(ft),
            _ => 0,
        };
        let (guarded, lying) = (foe.act == C_BLOCK, foe.act == C_DOWN);
        // Wie viele stehen näher dran, wie viele schlagen gerade zu?
        let (mid, target) = (me.id, me.target);
        let (mut ahead, mut busy, mut crowd) = (0, 0, 0);
        // Seitlicher Druck durch Mitstreiter, damit sich der Kreis verteilt statt zu klumpen
        let mut press = 0.0f32;
        for o in us.iter().filter(|o| o.id != mid && o.hp > 0.0) {
            if hero(o.kind) == side && o.target == target && o.task == T_FIGHT && def(o.kind).range < 2.0 {
                let k = gap(o, foe);
                let near = gap(o, me);
                if near < 0.7 {
                    press += ((me.x - o.x) * -dz + (me.z - o.z) * dx) / near.max(0.08).powi(2);
                }
                ahead += (k < q - 0.02 || (k < q + 0.02 && o.id < mid)) as usize;
                busy += (o.attacking() && o.act_t <= o.phases().0 + 3) as usize;
            } else if hero(o.kind) != side && gap(o, me) < 0.6 {
                crowd += 1;
            }
        }
        let lord = foe.kind == LORD;
        // Kämpft der Lord selbst gegen diesen Helden, machen ihm die eigenen Leute Platz
        let duel = !side && self.lord.state == EGO && gap(&us[0], foe) < 0.95;
        let big = heavy(foe.kind) || foe.id == self.nemesis;
        let limit = if duel { 1 } else if lord { 2 } else if big { 4 } else { 3 };
        let turns = if lord || duel { 1 } else { 2 };
        // Wohin lohnt es sich zu gehen: in den Rücken des Gegners
        let flank = if press.abs() > 0.6 { press.signum() } else if foe.dx * dz - foe.dz * dx > 0.0 { 1.0 } else { -1.0 };
        let lead = if lord && self.lord.state == EGO && foe.act == C_NONE { (self.lord.mx, self.lord.mz) } else { (0.0, 0.0) };
        let nemesis = me.id == self.nemesis;
        let tick = self.tick;

        let mut u = std::mem::take(&mut us[i]);
        let df = def(u.kind);
        let ranged = df.range > 2.0;
        let (r1, r2) = (rng(&mut u.rng), rng(&mut u.rng));
        let (luck, luck2) = (r1 % 100, r2 % 100);
        let lv = u.level as u32;
        // Reaktionsvermögen in Prozent je Tick
        let wit = (4 + 2 * lv).min(20);
        if nemesis && u.hp < u.max_hp() * 0.5 && u.rush & 2 == 0 {
            // Zweite Hälfte: schneller und wütender
            u.rush |= 2;
            u.cd = 0;
            self.event(E_RAGE, u.x, u.z, u.kind as f32);
        }
        'plan: {
            if !sees || q > 8.0 {
                if u.path.is_empty() {
                    u.think = 0;
                } else {
                    self.follow(&mut u);
                }
                break 'plan;
            }
            let shield = u.shielded();
            if u.act == C_BLOCK {
                u.turn(dx, dz, 0.4);
            }
            // 1. Auf einen heranfliegenden Hieb reagieren
            if danger && u.stam > COST_ROLL && luck < wit * 2 {
                if shield && u.act != C_BLOCK {
                    (u.dx, u.dz) = (dx, dz);
                    if lv >= 3 && luck2 < 24 {
                        u.tire(COST_PARRY);
                        u.begin(C_PARRY, 0);
                    } else {
                        u.begin(C_BLOCK, 14 + (r2 % 16) as u16);
                    }
                    break 'plan;
                }
                if !shield && (u.nimble() || luck2 < 30) && self.dodge(&mut u, dx, dz, 0.7, r2) {
                    break 'plan;
                }
            }
            // Wer eben getroffen wurde, löst sich aus der Serie: Schild hoch, Satz zurück oder Gegenhieb
            if u.shaken > 0 && !ranged {
                u.shaken = 0;
                if q < 0.9 && luck < 30 + 6 * lv {
                    if luck2 < 25 + 2 * lv {
                        u.cd = 0;
                    } else if shield {
                        u.begin(C_BLOCK, 14 + (r2 % 14) as u16);
                        break 'plan;
                    } else if u.stam > COST_ROLL && self.dodge(&mut u, dx, dz, 1.2, r2) {
                        break 'plan;
                    }
                }
            }
            // 2. Erfahrene Helden trinken einmal, wenn sie Luft haben
            if side && !u.sip && lv >= 3 && matches!(u.kind, KNIGHT | PALADIN | DIGGER | SOLDIER | RITTER) && u.hp < u.max_hp() * 0.35 && q > 0.95 && !danger {
                u.sip = true;
                u.begin(C_DRINK, 0);
                break 'plan;
            }
            // 3. Schützen
            if ranged {
                u.path.clear();
                if q < 0.55 && u.cd < 10 && u.stam > 20.0 && luck < 12 {
                    (u.dx, u.dz) = (dx, dz);
                    u.swing(SHOVE);
                    u.cd = 24;
                } else if q < 0.9 && u.stam > 45.0 && luck < wit && self.dodge(&mut u, dx, dz, 1.4, r2) {
                } else if q <= df.range && u.cd == 0 && u.stam > 18.0 && (!lying || luck < 20) {
                    // Geübte zielen dorthin, wo der Lord gleich ist
                    let f = if lv >= 3 { q * 0.3 } else { 0.0 };
                    let (ax, az) = (dx * q + lead.0 * f, dz * q + lead.1 * f);
                    let l = ax.hypot(az).max(0.01);
                    (u.dx, u.dz) = (ax / l, az / l);
                    u.tire(14.0);
                    u.begin(C_SHOOT, 0);
                    let (w, a, r) = u.phases();
                    u.cd = w + a + r + df.cd / 4 + (r2 % (df.cd as u32 / 2)) as u16;
                } else {
                    u.turn(dx, dz, 0.4);
                    let ahead = if q < 2.2 { -1.0 } else if q > df.range * 0.85 { 1.0 } else { 0.0 };
                    let s = if (u.id + tick / 70) % 2 == 0 { 0.5 } else { -0.5 };
                    self.pace(&mut u, dx, dz, ahead, s, if q < 1.4 { 0.9 } else { 0.5 });
                }
                break 'plan;
            }
            u.path.clear();
            u.turn(dx, dz, 0.45);
            u.anim = A_IDLE;
            // 4. Kein Platz am Gegner: Kreis halten, in den Rücken wandern
            if ahead >= limit {
                let want = 1.0 + 0.12 * (ahead - limit).min(4) as f32;
                let go = if q < want - 0.1 { -1.0 } else if q > want + 0.25 { 1.0 } else { 0.0 };
                if go > 0.0 && q > 1.9 && clear_line(n, &self.map, u.x, u.z, tx, tz, 0.08) {
                    self.head(&mut u, dx, dz, q);
                } else {
                    self.pace(&mut u, dx, dz, go, flank * 0.7, 0.6);
                }
                if shield && u.act == C_NONE && q < 1.4 && u.stam > 40.0 && luck < 8 {
                    u.begin(C_BLOCK, 30);
                }
                break 'plan;
            }
            // 5. Außer Atem: absetzen, bis die Ausdauer zurück ist
            if u.stam < 24.0 {
                u.cd = u.cd.max(12);
            }
            let fierce = u.rush & 2 != 0;
            // Erfahrene nutzen einen ungedeckten Rücken
            if lv >= 3 && u.cd < 12 && u.stam > 30.0 && luck < wit && q < 0.42 && !lying {
                us[i] = u;
                if let Some(k) = self.open_foe(us, i).filter(|&k| k == j && us[j].kind != WORKER) {
                    us[i].cd = 44;
                    return self.begin_crit(us, i, k);
                }
                u = std::mem::take(&mut us[i]);
            }
            // 6. Angreifen: wenn die Zeit reif ist oder der Gegner sich eine Blöße gibt
            let punish = open >= 5 && luck < wit * 2 + 6 && u.cd < 30;
            if (u.cd == 0 || punish) && u.stam > 26.0 && busy < turns && !lying && !(danger && luck2 < 60) {
                if foe_open(&us[j]) && q < u.reach() + tr + 0.14 {
                    us[i] = u;
                    us[i].cd = 40;
                    return self.begin_crit(us, i, j);
                }
                let list = moveset(u.kind).0;
                // Der Erzfeind lernt in der zweiten Hälfte den Bodenschlag dazu
                let more: Vec<u8> = list.iter().copied().chain(fierce.then_some(37)).collect();
                if let Some(mv) = self.pick_move(&u, &more, q, tr, guarded, if punish { open } else { 0 }, crowd, r1 >> 8) {
                    (u.dx, u.dz) = (dx, dz);
                    u.swing(mv);
                    u.combo = if luck2 < 30 + 4 * lv { 1 + (luck2 % 3 == 0) as u8 } else { 0 };
                    let v = &MOVES[mv as usize];
                    // Verzögerte Schläge erwischen den, der zu früh rollt
                    if lv >= 2 && v.wind >= 9 && !punish && r2 >> 8 & 3 == 0 {
                        u.act_n = 3 + (r2 >> 10) as u16 % 7;
                    }
                    if lord && v.wind >= 12 {
                        self.event(E_WINDUP, u.x, u.z, u.kind as f32);
                    }
                    let calm = 10 + (r2 >> 14) % 24;
                    u.cd = v.wind + v.act + v.rec + if fierce { calm / 3 } else { calm.saturating_sub(lv) } as u16;
                    break 'plan;
                }
                // Zu weit weg: heran, hinter dem Schild, wenn einer da ist
                if shield && q < 1.5 && u.act == C_NONE && luck < 10 {
                    u.begin(C_BLOCK, 20);
                }
                let pace = if u.act == C_BLOCK { 0.65 } else { 1.0 };
                if q < 1.4 {
                    self.pace(&mut u, dx, dz, 1.0, flank * 0.25, pace);
                } else if clear_line(n, &self.map, u.x, u.z, tx, tz, 0.08) {
                    self.head(&mut u, dx, dz, q);
                } else {
                    self.pace(&mut u, dx, dz, 1.0, flank * 0.4, pace);
                    u.think = 0;
                }
                break 'plan;
            }
            // 7. Lauern: knapp außer Reichweite umkreisen und Deckung halten
            let want = u.reach() + tr + if lord { 0.46 } else { 0.2 };
            let ahead = if q < want - 0.12 || u.stam < 24.0 { -1.0 } else if q > want + 0.3 { 1.0 } else { 0.0 };
            if shield && u.act == C_NONE && q < 1.3 && u.stam > 35.0 && luck < 4 {
                u.begin(C_BLOCK, 14 + (r2 % 20) as u16);
            }
            if ahead > 0.0 && q > 1.6 && clear_line(n, &self.map, u.x, u.z, tx, tz, 0.08) {
                self.head(&mut u, dx, dz, q);
            } else {
                let s = if (u.id + tick / 45) % 3 == 0 && press.abs() < 0.6 { -flank } else { flank };
                self.pace(&mut u, dx, dz, ahead, s * 0.6, if ahead < 0.0 { 0.75 } else { 0.5 });
            }
        }
        us[i] = u;
    }

    /// Eingaben des Spielers in Handlungen umsetzen
    pub fn command_lord(&mut self, us: &mut [Unit], l: &mut Lord) {
        let n = self.n;
        let keys = l.keys as u16 | (l.more as u16) << 8;
        let hit = std::mem::take(&mut l.hit);
        // Eingaben während einer Handlung werden kurz vorgemerkt
        for (bit, act) in [(1u16, 1u8), (16, 2), (64, 3), (128, 5), (256, 7), (1024, 9), (2, 8), (4, 20), (8, 21), (2048, 30)] {
            if hit & bit != 0 {
                (l.want, l.want_t) = (act, 10);
            }
        }
        l.want_t = l.want_t.saturating_sub(1);
        if l.want_t == 0 {
            l.want = 0;
        }
        let (ox, oz) = (us[0].x, us[0].z);
        let (wind, active, rec) = us[0].phases();
        let class = us[0].perk.class.min(4) * PER_CLASS;
        let u = &mut us[0];
        let len = (l.mx * l.mx + l.mz * l.mz).sqrt();
        let moving = len > 0.1;
        let turn = match u.act {
            C_NONE | C_BLOCK => 0.5,
            C_LIGHT | C_HEAVY | C_SHOOT if u.act_t < wind => 0.3,
            C_DRINK => 0.2,
            _ => 0.0,
        };
        if turn > 0.0 && !u.still_now && l.fx * l.fx + l.fz * l.fz > 0.5 {
            u.turn(l.fx, l.fz, turn);
        }
        // Schwerer Hieb: gehalten lädt er sich kurz vor dem Schlag weiter auf
        if u.attacking() && u.mv == class + 3 && keys & 16 != 0 && u.act_t + 2 == wind && u.act_n < CHARGE {
            u.act_n += 1;
            u.act_t -= 1;
            if u.act_n == CHARGE {
                self.event(E_CHARGED, ox, oz, 0.0);
            }
        }
        // Folgehieb und Rolle brechen den Rest der Erholung ab
        let late = |f: f32| us[0].attacking() && us[0].act_t as f32 >= (wind + active) as f32 + rec as f32 * f;
        let chain = late(0.35) && matches!(l.want, 1 | 2 | 30);
        let cancel = late(0.5) && l.want == 3;
        let rolled = us[0].act == C_ROLL && us[0].act_t >= 9 && matches!(l.want, 1..=3 | 30);
        if (matches!(us[0].act, C_NONE | C_BLOCK) || chain || cancel || rolled) && !us[0].still_now && l.want > 0 {
            let want = l.want;
            let mut done = true;
            let u = &mut us[0];
            match want {
                1 | 2 | 9 | 30 if u.stam > 0.0 && (want != 30 || l.mana >= ART_MANA) => {
                    // Ohne Zielfixierung zum nächsten Gegner vor der Klinge drehen
                    let (dx, dz) = if l.fx * l.fx + l.fz * l.fz > 0.5 { (l.fx, l.fz) } else { (u.dx, u.dz) };
                    let mut best = (1.45f32, dx, dz);
                    for o in us.iter().filter(|o| o.foe()) {
                        let (ex, ez) = (o.x - ox, o.z - oz);
                        let q = (ex * ex + ez * ez).sqrt().max(0.01);
                        if q < best.0 && (ex * dx + ez * dz) / q > 0.25 {
                            best = (q, ex / q, ez / q);
                        }
                    }
                    (us[0].dx, us[0].dz) = (best.1, best.2);
                    (l.fx, l.fz) = (best.1, best.2);
                    if let Some(j) = self.open_foe(us, 0).filter(|_| want == 1) {
                        us[0].tire(12.0);
                        self.begin_crit(us, 0, j);
                    } else {
                        let u = &mut us[0];
                        let run = keys & 512 != 0 && moving && u.act == C_NONE;
                        let kind = class / PER_CLASS;
                        // Drei Hiebe, dann der Abschluss. Auf den schweren Hieb folgt ein zweiter anderer.
                        let next = if !chain { class } else if u.mv >= class && u.mv < class + 2 { u.mv + 1 } else if u.mv == class + 2 { special(kind, 0) } else { class };
                        let twice = chain && u.mv == class + 3;
                        let hopped = rolled && u.mv == 1;
                        u.swing(match want {
                            9 => KICK,
                            30 => special(kind, 3),
                            2 if twice => special(kind, 1),
                            2 if !run => class + 3,
                            _ if hopped => special(kind, 2),
                            _ if rolled => class + 5,
                            _ if run => class + 4,
                            _ => next,
                        });
                        if want == 30 {
                            l.mana -= ART_MANA;
                            self.event(E_ART, ox, oz, kind as f32);
                        }
                    }
                }
                3 if u.stam > 0.0 => {
                    (u.ax, u.az) = if moving { (l.mx / len, l.mz / len) } else { (-u.dx, -u.dz) };
                    if moving {
                        (u.dx, u.dz) = (u.ax, u.az);
                    }
                    u.tire(if moving { COST_ROLL } else { 14.0 });
                    u.begin(C_ROLL, 0);
                    u.mv = !moving as u8;
                    self.event(E_ROLL, ox, oz, 0.0);
                }
                5 if u.stam > 0.0 => {
                    u.tire(COST_PARRY);
                    u.begin(C_PARRY, 0);
                }
                7 if l.flask > 0 && u.hp < u.max_hp() => {
                    l.flask -= 1;
                    u.begin(C_DRINK, 0);
                }
                8 if l.mana >= 18.0 && l.fire == 0 => {
                    l.fire = 14;
                    l.mana -= 18.0;
                    u.begin(C_SHOOT, 0);
                }
                20 if l.heal == 0 && u.level >= SPELL_HEAL.0 && l.mana >= SPELL_HEAL.1 => {
                    // Dunkler Segen: heilt den Lord und Kreaturen in der Nähe
                    l.heal = 160;
                    l.mana -= SPELL_HEAL.1;
                    let f = level_factor(u.level) * (1.0 + u.perk.magic);
                    self.event(E_SPELL, ox, oz, 0.0);
                    for o in us.iter_mut().filter(|o| !hero(o.kind) && o.hp > 0.0 && !o.held) {
                        if (o.x - ox).abs().max((o.z - oz).abs()) < 5.0 {
                            o.hp = (o.hp + if o.kind == LORD { 70.0 } else { 50.0 } * f).min(o.max_hp());
                        }
                    }
                }
                21 if l.wave == 0 && u.level >= SPELL_WAVE.0 && l.mana >= SPELL_WAVE.1 => {
                    // Schockwelle: Schaden, Rückstoß und Verlangsamung rundum
                    l.wave = 200;
                    l.mana -= SPELL_WAVE.1;
                    let (id, dmg) = (u.id, 28.0 * level_factor(u.level) * (1.0 + u.perk.magic));
                    self.event(E_SPELL, ox, oz, 1.0);
                    for j in 1..us.len() {
                        let (ex, ez) = (us[j].x - ox, us[j].z - oz);
                        let q = (ex * ex + ez * ez).sqrt();
                        if us[j].foe() && q < 2.6 && clear_line(n, &self.map, ox, oz, us[j].x, us[j].z, 0.0) {
                            let o = &mut us[j];
                            o.slow = 80;
                            for _ in 0..6 {
                                slide(n, &self.map, &mut o.x, &mut o.z, ex / q.max(0.1) * 0.12, ez / q.max(0.1) * 0.12, 0.1, false);
                            }
                            self.hurt(us, j, dmg, id);
                            us[j].begin(C_STAGGER, 16);
                        }
                    }
                }
                _ => done = false,
            }
            if done {
                (l.want, l.want_t) = (0, 0);
            }
        }
        let u = &mut us[0];
        if keys & 32 != 0 {
            if u.act == C_NONE && u.stam > 0.0 {
                u.begin(C_BLOCK, 0);
            }
        } else if u.act == C_BLOCK {
            u.begin(C_NONE, 0);
        }
        // Laufen, Sprinten, Schleichen hinter dem Schild
        let mut s = def(LORD).speed * (1.0 + u.perk.speed) * match u.act { C_NONE => 1.0, C_BLOCK => 0.5, C_DRINK => 0.35, _ => 0.0 };
        if u.still_now {
            s = 0.0;
        }
        if moving && s > 0.0 {
            if keys & 512 != 0 && u.act == C_NONE && u.stam > 0.0 {
                s *= 1.5;
                u.stam = (u.stam - 0.55).max(0.0);
                u.rest = if u.stam == 0.0 { 20 } else { 3 };
            }
            if self.map[u.at(n)] == WATER {
                s *= 0.5;
            }
            if u.slow > 0 {
                s *= 0.35;
            }
            // Rückwärts und seitwärts geht es langsamer als vorwärts
            let ahead = (l.mx * u.dx + l.mz * u.dz) / len.max(0.1);
            if keys & 512 == 0 && ahead < 0.3 {
                s *= 0.82;
            }
            let k = s / len.max(1.0);
            // Anlaufen und Abbremsen statt sofort volles Tempo
            (u.gx, u.gz) = (u.gx + (l.mx * k - u.gx) * 0.55, u.gz + (l.mz * k - u.gz) * 0.55);
            u.anim = A_WALK;
        } else {
            (u.gx, u.gz) = (u.gx * 0.35, u.gz * 0.35);
        }
        if u.gx.abs() + u.gz.abs() > 0.002 {
            slide(n, &self.map, &mut u.x, &mut u.z, u.gx, u.gz, 0.08, true);
        }
    }
}
fn foe_open(o: &Unit) -> bool {
    o.act == C_OPEN && o.act_t > 2
}
/// Wucht einer Bewegung für Klang und Bild: 0 leicht, 1 normal, 2 schwer, 3 gewaltig
pub fn weight(u: &Unit) -> f32 {
    let p = MOVES[u.mv as usize].push * if u.kind == LORD { 1.0 + 0.5 * u.act_n as f32 / CHARGE as f32 } else { 1.0 };
    if p < 14.0 { 0.0 } else if p < 40.0 { 1.0 } else if p < 75.0 { 2.0 } else { 3.0 }
}
