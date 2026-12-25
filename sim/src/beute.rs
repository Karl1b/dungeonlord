//! Gegenstände: weiß (Grundwert), blau (ein Präfix und/oder ein Suffix), gelb (drei bis sechs Eigenschaften).
use crate::defs::*;
use crate::io_fields;
use crate::save::{Ar, Io};
use crate::world::rng;

// Eigenschaften. 1 bis 7 sind Präfixe, 8 bis 14 Suffixe. Reihenfolge wie AFFIX in web/texte.js.
pub const P_DMG: u8 = 1;
pub const P_ARMOR: u8 = 2;
pub const P_STAM: u8 = 3;
pub const P_MAGIC: u8 = 4;
pub const P_HASTE: u8 = 5;
pub const P_POISE: u8 = 6;
pub const P_BLOCK: u8 = 7;
pub const P_LIFE: u8 = 8;
pub const P_BREATH: u8 = 9;
pub const P_MANA: u8 = 10;
pub const P_STEAL: u8 = 11;
pub const P_SPEED: u8 = 12;
pub const P_REGEN: u8 = 13;
pub const P_CRIT: u8 = 14;
/// Höchstwert je Eigenschaft bei Stufe 5
const TOP: [f32; 15] = [0.0, 0.30, 0.22, 28.0, 0.35, 0.14, 22.0, 0.12, 45.0, 0.35, 0.4, 0.06, 0.12, 0.05, 0.6];

pub const WHITE: u8 = 0;
pub const BLUE: u8 = 1;
pub const YELLOW: u8 = 2;

#[derive(Clone, Copy, Default, Debug)]
pub struct Item {
    pub id: u32,
    pub slot: u8,
    pub tier: u8,
    /// Güte von 0 bis 100
    pub roll: u8,
    /// Vom Lord getragen
    pub worn: bool,
    pub rarity: u8,
    pub name: u16,
    /// Tick der Einlagerung
    pub since: u32,
    pub affix: [u8; 6],
    pub val: [u8; 6],
    /// Feld in der Waffenkammer, 0 = am Herz oder beim Träger
    pub at: u16,
    /// Element: Waffen teilen es aus, alles andere schützt davor. Stärke von 0 bis 100.
    pub elem: u8,
    pub power: u8,
}
impl Io for Item {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; id slot tier roll worn rarity name since affix val at elem power);
    }
}
impl Item {
    pub fn make(r: &mut u32, id: u32, slot: u8, tier: u8, rarity: u8) -> Item {
        let mut it = Item { id, slot, tier: tier.clamp(1, 5), roll: (rng(r) % 101) as u8, rarity, name: (rng(r) >> 8) as u16, ..Default::default() };
        let (pre, suf) = match rarity {
            BLUE => [(1, 1), (1, 0), (0, 1)][rng(r) as usize % 3],
            YELLOW => {
                let n = 3 + rng(r) % 4;
                let p = (n / 2 + rng(r) % 2).clamp(n.saturating_sub(3), 3);
                (p, n - p)
            }
            _ => (0, 0),
        };
        let mut k = 0;
        for (n, base) in [(pre, 1u32), (suf, 8)] {
            for _ in 0..n {
                let mut t = base + rng(r) % 7;
                while it.affix[..k].contains(&(t as u8)) {
                    t = base + (t - base + 1) % 7;
                }
                (it.affix[k], it.val[k]) = (t as u8, (rng(r) % 101) as u8);
                k += 1;
            }
        }
        it
    }
    /// Waffenart: 0 Schwert, 1 Großschwert, 2 Streitkolben, 3 Speer, 4 Dolche
    pub fn class(&self) -> u8 {
        (self.name % 5) as u8
    }
    /// Gewicht. Große Waffen und Platten bremsen die Rolle.
    pub fn weight(&self) -> f32 {
        let t = self.tier as f32;
        match self.slot {
            0 => [4.0, 9.0, 7.0, 5.0, 2.5][self.class() as usize],
            1 => 1.5 + 0.7 * t,
            2 => 3.0 + 2.0 * t,
            4 => 2.5 + 1.1 * t,
            5..=7 => 0.6 + 0.4 * t,
            _ => 0.2,
        }
    }
    /// Anteil des Schadens, den eine Waffe als Element dazugibt, sonst der Schutz davor
    pub fn spark(&self) -> f32 {
        let f = self.tier as f32 * (0.6 + self.power as f32 * 0.004);
        if self.elem == 0 { 0.0 } else if self.slot == 0 { 0.2 + 0.1 * f } else { 0.05 + 0.035 * f }
    }
    pub fn might(&self) -> f32 {
        self.tier as f32 * (0.85 + self.roll as f32 * 0.003)
    }
    /// Wirkung der k-ten Eigenschaft
    pub fn amount(&self, k: usize) -> f32 {
        TOP[self.affix[k] as usize] * (0.3 + 0.14 * self.tier as f32) * (0.5 + 0.005 * self.val[k] as f32)
    }
    /// Vergleichswert über alle Eigenschaften
    pub fn score(&self) -> f32 {
        self.might() + (0..6).filter(|&k| self.affix[k] > 0).map(|k| (0.3 + 0.14 * self.tier as f32) * (0.5 + 0.005 * self.val[k] as f32) * 0.9).sum::<f32>() + self.spark() * if self.slot == 0 { 1.4 } else { 2.0 }
    }
    pub fn price(&self) -> u32 {
        let s = self.score();
        (s * s * 10.0) as u32 + 15
    }
    pub fn valid(&self) -> bool {
        (self.slot as usize) < SLOTS && (1..=5).contains(&self.tier) && self.rarity <= YELLOW && self.elem < 4 && self.affix.iter().all(|&a| a <= P_CRIT)
    }
}

/// Summe aller getragenen Wirkungen
#[derive(Clone, Copy, Default)]
pub struct Perk {
    pub dmg: f32,
    pub armor: f32,
    pub stam: f32,
    pub magic: f32,
    pub haste: f32,
    pub poise: f32,
    pub block: f32,
    pub life: f32,
    pub breath: f32,
    pub mana: f32,
    pub steal: f32,
    pub speed: f32,
    pub regen: f32,
    pub crit: f32,
    /// Güte des Schildes, 0 = keiner
    pub shield: f32,
    pub score: f32,
    /// Waffenart, siehe `Item::class`
    pub class: u8,
    /// Gewicht des Getragenen
    pub load: f32,
    /// Element der Waffe, sein Anteil und der Schutz je Element
    pub elem: u8,
    pub epow: f32,
    pub ward: [f32; 4],
}
impl Perk {
    /// So viel lässt sich tragen, Ausdauer hilft
    pub fn limit(&self) -> f32 {
        30.0 + self.stam * 0.2
    }
    /// 0 leicht, 1 mittel, 2 schwer
    pub fn burden(&self) -> usize {
        let f = self.load / self.limit();
        (f > 0.35) as usize + (f > 0.78) as usize
    }
    pub fn of<'a>(items: impl Iterator<Item = &'a Item>) -> Perk {
        let mut p = Perk::default();
        for i in items {
            let m = i.might();
            p.score += i.score();
            p.load += i.weight();
            if i.elem > 0 && i.slot == 0 {
                (p.elem, p.epow) = (i.elem, i.spark());
            } else if i.elem > 0 {
                let w = &mut p.ward[i.elem as usize & 3];
                *w = 1.0 - (1.0 - *w) * (1.0 - i.spark());
            }
            match i.slot {
                0 => {
                    p.dmg += 0.18 * m;
                    p.class = i.class();
                }
                1 => p.life += 14.0 * m,
                2 => p.armor += 0.1 * m,
                3 => p.magic += 0.07 * m,
                4 => p.shield = m,
                5 => p.speed += 0.012 * m,
                6 => p.stam += 5.0 * m,
                7 => p.haste += 0.02 * m,
                _ => {
                    p.mana += 0.1 * m;
                    p.regen += 0.006 * m;
                }
            }
            for k in 0..6 {
                let v = i.amount(k);
                match i.affix[k] {
                    P_DMG => p.dmg += v,
                    P_ARMOR => p.armor += v,
                    P_STAM => p.stam += v,
                    P_MAGIC => p.magic += v,
                    P_HASTE => p.haste += v,
                    P_POISE => p.poise += v,
                    P_BLOCK => p.block += v,
                    P_LIFE => p.life += v,
                    P_BREATH => p.breath += v,
                    P_MANA => p.mana += v,
                    P_STEAL => p.steal += v,
                    P_SPEED => p.speed += v,
                    P_REGEN => p.regen += v,
                    P_CRIT => p.crit += v,
                    _ => {}
                }
            }
        }
        p.haste = p.haste.min(0.4);

        p.speed = p.speed.min(0.35);
        p
    }
}

/// Wie viele Stücke dieser Art man zugleich trägt
pub fn places(slot: u8) -> usize {
    if slot == 3 { 2 } else { 1 }
}
/// Schwächstes getragenes Stück, das `slot` belegt, oder 0, wenn noch Platz ist
pub fn weakest<'a>(worn: impl Iterator<Item = &'a Item>, slot: u8) -> f32 {
    let v: Vec<f32> = worn.filter(|i| i.slot == slot).map(|i| i.score()).collect();
    if v.len() < places(slot) { 0.0 } else { v.into_iter().fold(f32::MAX, f32::min) }
}
