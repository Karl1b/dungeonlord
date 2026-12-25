//! Todesstöße: Fällt der Lord oder der Anführer einer Heldengruppe im Nahkampf, läuft eine feste Szene ab.
//! Solange sie läuft, ist niemand verwundbar und alle Kämpfe ruhen.
use crate::ai::*;
use crate::defs::*;
use crate::kampf::*;
use crate::nav::*;
use crate::save::{Ar, Io};
use crate::{io_fields, world::*};

#[derive(Clone, Copy, Default)]
pub struct Finale {
    pub killer: u32,
    pub victim: u32,
    pub style: u8,
    pub t: u16,
    /// Dauer in Ticks, 0 = keine Szene
    pub n: u16,
}
impl Io for Finale {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; killer victim style t n);
    }
}

pub const STYLES: usize = 10;
/// Dauer, Abstand und die Augenblicke der Treffer als Anteil. Die Haltungen dazu stehen in web/haltung.js (FINALE, MARKEN, DAUER), gleiche Reihenfolge:
/// Schwert, Großschwert, Streitkolben, Speer, Dolche, Rohling, Bestie, Zauber, Ritterlich, Himmlisch
pub const SCENES: [(u16, f32, &[f32]); STYLES] = [
    (118, 0.34, &[0.3, 0.56, 0.72]),
    (128, 0.42, &[0.24, 0.66]),
    (120, 0.36, &[0.24, 0.62]),
    (130, 0.46, &[0.26, 0.7]),
    (116, 0.28, &[0.2, 0.3, 0.4, 0.68]),
    (126, 0.34, &[0.5, 0.74]),
    (114, 0.36, &[0.26, 0.46, 0.58, 0.7]),
    (120, 0.7, &[0.62]),
    (134, 0.36, &[0.22, 0.6]),
    (142, 0.32, &[0.52, 0.8]),
];

fn style_of(u: &Unit) -> u8 {
    match u.kind {
        LORD => u.perk.class.min(4),
        ORK | SCHRAT | ROSTKNECHT | DOMINA | DIGGER | DAEMON => 5,
        NACHTMAHR | UNICORN => 6,
        HEXE | HEXER | MORCHLING | MAGE | HEALER | PRIEST => 7,
        ANGEL | ARCHANGEL => 9,
        ZELLENGEIST | THIEF | SCHURKE | ARCHER => 4,
        _ => 8,
    }
}

impl World {
    /// Prüft beim tödlichen Treffer, ob die Szene beginnt. true: Der Tod wartet noch.
    pub fn begin_finale(&mut self, us: &mut [Unit], j: usize, by: u32) -> bool {
        let v = &us[j];
        let star = (v.kind == LORD && self.lord.state == EGO) || (self.leads(v.id) && v.threat());
        let Some(i) = us.binary_search_by_key(&by, |u| u.id).ok().filter(|&i| star && i != j && self.finale.n == 0) else { return false };
        let k = &us[i];
        let q = (k.x - v.x).hypot(k.z - v.z);
        if k.hp <= 0.0 || k.held || hero(k.kind) == hero(v.kind) || q > if style_of(k) == 7 { 7.0 } else { 1.75 } || (k.kind == LORD && self.lord.state != EGO) || !clear_line(self.n, &self.map, k.x, k.z, v.x, v.z, 0.0) {
            return false;
        }
        let style = style_of(k);
        let (n, gap, _) = SCENES[style as usize];
        // Gezaubert wird auch aus der Ferne, dann bleibt jeder, wo er steht
        let gap = if style == 7 { gap.max(q) } else { gap };
        let (dx, dz) = if q > 0.02 { ((v.x - k.x) / q, (v.z - k.z) / q) } else { (k.dx, k.dz) };
        self.finale = Finale { killer: k.id, victim: v.id, style, t: 0, n };
        // Auf festen Abstand bringen, der Mörder rückt nach, falls hinter dem Opfer kein Platz ist
        let push = gap - q;
        let v = &mut us[j];
        for _ in 0..8 {
            slide(self.n, &self.map, &mut v.x, &mut v.z, dx * push / 8.0, dz * push / 8.0, 0.08, true);
        }
        v.hp = 0.5;
        v.begin(C_DOOM, n);
        (v.mv, v.dx, v.dz, v.kx, v.kz, v.hold, v.gx, v.gz, v.fear) = (style, -dx, -dz, 0.0, 0.0, 0, 0.0, 0.0, 0);
        let (vx, vz) = (v.x, v.z);
        let k = &mut us[i];
        let rest = gap - (k.x - vx).hypot(k.z - vz);
        for _ in 0..8 {
            slide(self.n, &self.map, &mut k.x, &mut k.z, -dx * rest / 8.0, -dz * rest / 8.0, 0.08, true);
        }
        k.begin(C_GLORY, n);
        (k.mv, k.dx, k.dz, k.kx, k.kz, k.hold, k.gx, k.gz) = (style, dx, dz, 0.0, 0.0, 0, 0.0, 0.0);
        let a = style as f32 + if us[i].kind == LORD { 100.0 } else { 0.0 } + if us[j].kind == LORD { 200.0 } else { 0.0 };
        self.event(E_GLORY, vx, vz, a);
        true
    }

    /// Szene einen Tick weiterführen, vor allen Einheiten
    pub fn play_finale(&mut self, us: &mut [Unit]) {
        if self.finale.n == 0 {
            return;
        }
        let f = &mut self.finale;
        f.t += 1;
        let f = *f;
        let find = |id: u32| us.binary_search_by_key(&id, |u| u.id).ok();
        let (Some(i), Some(j)) = (find(f.killer), find(f.victim)) else {
            self.finale = Finale::default();
            return;
        };
        for u in [i, j] {
            us[u].act_t = f.t;
            us[u].anim = A_IDLE;
            us[u].path.clear();
        }
        let (n, _, marks) = SCENES[f.style as usize];
        let (x, z) = (us[j].x, us[j].z);
        for (k, m) in marks.iter().enumerate() {
            if f.t == (m * n as f32) as u16 {
                self.event(E_GORE, x, z, us[j].kind as f32 + if k + 1 == marks.len() { 100.0 } else { 0.0 });
            }
        }
        if f.t < f.n {
            return;
        }
        self.finale = Finale::default();
        us[i].begin(C_NONE, 0);
        us[j].begin(C_NONE, 0);
        (us[j].hp, us[j].doomed, us[j].by) = (0.0, true, f.killer);
        let lv = us[j].level;
        let k = &mut us[i];
        k.hp = (k.hp + k.max_hp() * 0.25).min(k.max_hp());
        k.stam = k.max_stam();
        k.kills = k.kills.saturating_add(1);
        if k.kind == LORD {
            self.lord.mana = (self.lord.mana + 30.0).min(100.0);
        }
        if !hero(k.kind) {
            k.mood = (k.mood + 20.0).min(100.0);
            World::learn(k, 14.0 * lv as f32, &mut self.events);
        }
    }

    /// Steht diese Einheit still, solange die Szene läuft?
    pub fn frozen(&self, u: &Unit) -> bool {
        self.finale.n > 0 && (u.id == self.finale.killer || u.id == self.finale.victim || u.task == T_FIGHT || u.kind == LORD || u.act > 0)
    }

    /// Der Anführer ist gefallen oder gefangen: Der Rest verliert kurz den Kopf
    pub fn leader_down(&mut self, us: &mut [Unit], k: usize) {
        let (x, z, kind) = (us[k].x, us[k].z, us[k].kind);
        let band = us[k].band;
        let dead = us[k].hp <= 0.0 || us[k].doomed;
        self.bands.iter_mut().filter(|b| b.no == band).for_each(|b| (b.leader, b.fell) = (0, dead));
        self.event(E_LEADER, x, z, kind as f32);
        for i in 1..us.len() {
            if us[i].threat() && us[i].band == band && (us[i].x - x).hypot(us[i].z - z) < 9.0 {
                let mut u = std::mem::take(&mut us[i]);
                self.frighten(&mut u, 90);
                us[i] = u;
            }
        }
    }
}
