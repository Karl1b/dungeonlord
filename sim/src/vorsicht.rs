//! Vorsicht: Solange das Herz nicht ruft, gehen Kreaturen Helden aus dem Weg. Nur wenige Mutige wagen kurze Scharmützel.
use crate::ai::*;
use crate::defs::*;
use crate::gemuet::*;
use crate::nav::*;
use crate::world::*;

/// Kommt ein sichtbarer Held näher, weicht man aus. Wer schon läuft, will mehr Abstand.
const SHY: f32 = 6.0;
const SHY_ON: f32 = 9.0;
/// Auf diese Entfernung wehrt man sich
pub const CONTACT: f32 = 1.6;
/// So viele greifen einen Helden und seine Umgebung zugleich an
const SKIRMISH: usize = 2;
const AROUND: f32 = 9.0;
/// So lange hält der Mut, in Ticks. Danach sind andere an der Reihe.
const PLUCK: u32 = 20 * 15;
/// Umkreis um Banner und Lord, in dem gekämpft wird
const GUARD: f32 = 7.0;
/// Ruft das Herz, zählen zuerst Feinde in diesem Umkreis (Wegfelder)
const SIEGE: u16 = 12;

impl World {
    /// Traut sich diese Kreatur gerade etwas zu?
    fn plucky(&self, u: &Unit) -> bool {
        if !creature(u.kind) || u.hp <= 0.0 || u.held || u.leaving || u.fainted() || u.has(TR_COWARD) || matches!(u.task, T_SLEEP | T_BOUND) {
            return false;
        }
        if u.has(TR_BOLD) || u.kind == DOMINA {
            return true;
        }
        let shift = (self.tick + u.id * 37) / PLUCK;
        u.hp > u.max_hp() * 0.6 && crate::halle::hash(u.id as usize, shift as usize) % 100 < if u.kind == ORK { 50 } else { 20 }
    }
    /// Gehört zu den wenigen, die diesen Helden gerade angreifen dürfen
    pub fn skirmisher(&self, us: &[Unit], u: &Unit, o: &Unit) -> bool {
        self.plucky(u) && us.iter().filter(|c| c.id < u.id && dist(c, o) < AROUND && self.plucky(c)).take(SKIRMISH).count() < SKIRMISH
    }
    /// Wache am Banner und Gefolge des Lords stellen sich dem Kampf
    pub fn on_guard(&self, us: &[Unit], u: &Unit, o: &Unit) -> bool {
        let n = self.n;
        let by = |x: f32, z: f32| (u.x - x).hypot(u.z - z) < GUARD && (o.x - x).hypot(o.z - z) < GUARD;
        let b = self.banner as usize;
        (b > 0 && by((b % n) as f32 + 0.5, (b / n) as f32 + 0.5)) || (matches!(self.lord.state, EGO | RETURN) && us.first().is_some_and(|l| l.kind == LORD && by(l.x, l.z)))
    }
    /// Reihenfolge der Gegner. Ruft das Herz, zählt wer dort steht, nicht der Nachzügler am Eingang.
    pub fn urgency(&self, o: &Unit, q: f32) -> f32 {
        if self.danger && q > 3.0 && self.dh[o.at(self.n)] > SIEGE { q + 500.0 } else { q }
    }
    /// Ausweichen: weg vom Feind, am liebsten Richtung Herz, nie mitten durch ihn hindurch. None, wenn er weit genug weg ist.
    pub fn shy_away(&self, us: &[Unit], u: &Unit, at: usize, near: f32) -> Option<Plan> {
        if near > if u.task == T_FLEE { SHY_ON } else { SHY } && u.flash == 0 {
            return None;
        }
        let n = self.n;
        let foes: Vec<(usize, usize)> = us.iter().filter(|o| o.foe() && dist(o, u) < 14.0).map(|o| (o.x as usize, o.z as usize)).collect();
        let mut map = self.map.clone();
        for &(x, z) in &foes {
            for t in (z.saturating_sub(1)..=(z + 1).min(n - 1)).flat_map(|b| (x.saturating_sub(1)..=(x + 1).min(n - 1)).map(move |a| b * n + a)).filter(|&t| t != at) {
                map[t] = ROCK;
            }
        }
        let (tile, path) = nearest(n, &map, at, 40, |t, _| {
            let gap = foes.iter().map(|f| (t % n).abs_diff(f.0) + (t / n).abs_diff(f.1)).min().unwrap_or(99) as u16;
            // Nicht alle auf dasselbe Feld
            Some(self.dh[t].min(60) + 12 * 10u16.saturating_sub(gap) + (crate::halle::hash(t, u.id as usize) % 5) as u16)
        })?;
        Some(Plan { set: true, task: T_FLEE, tile, path, target: 0 })
    }
}
