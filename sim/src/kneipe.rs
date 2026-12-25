//! Das Leben in der Wirtschaft: herumlungern, bestellen, trinken, essen, würfeln.
//! Jede Wirtschaft hat einen Tresen an einer Wand. Dahinter lagern und kochen Wühler, davor holen sie die Ware ab und tragen sie an die Tische.
use crate::ai::*;
use crate::defs::*;
use crate::gemuet::*;
use crate::halle::hash;
use crate::nav::*;
use crate::wirtschaft::*;
use crate::world::*;

pub const BEER: u8 = 1;
pub const MEAT: u8 = 2;
pub const KRAUT: u8 = 3;
pub const PRICE: [u16; 4] = [0, 3, 12, 10];
/// Aufpreis für Premiumkraut
pub const FINE: u16 = 14;
/// Aufteilung (World::bar): unteres Halbbyte die Aufgabe des Feldes, oberes die Wand dahinter (0 Nord, 1 Süd, 2 West, 3 Ost)
pub const B_GUEST: u8 = 1;
/// Durchgang im Tresen
pub const B_PASS: u8 = 2;
pub const B_SHELF: u8 = 3;
pub const B_BARREL: u8 = 4;
pub const B_KETTLE: u8 = 5;
pub const B_GRILL: u8 = 6;
/// Kleinste Wirtschaft und längster Tresen in Feldern
pub const BAR_MIN: usize = 5;
const BAR_MAX: usize = 9;
/// Kennzeichen einer Ware auf dem Tablett (Drop::age)
pub const TRAY: u16 = u16::MAX - 1;
/// So lange hält ein Krug, ein Braten oder eine Tüte
const LASTS: [u16; 4] = [0, 150, 190, 260];
/// Ohne Bedienung holt sich der Gast sein Bier nach dieser Zeit selbst
const PATIENCE: u16 = 420;
/// Anteil der Zeit in Prozent, den eine Kreatur in der Wirtschaft verbringen will
const BAR_SHARE: usize = 46;

impl World {
    /// Ist gerade Feierabend? Jede Kreatur hat ihren eigenen Tagesablauf.
    pub fn bar_hour(&self, u: &Unit) -> bool {
        let like = match u.kind { SCHRAT | ORK | SCHURKE => 10, HEXER | DUNKELRITTER => -8, _ => 0 };
        if self.room_tiles[R_TAVERN as usize] > 0 && u.craving() && self.stock.jars > 0 && u.purse >= PRICE[KRAUT as usize] {
            return true;
        }
        let want = BAR_SHARE as i32 + like + if u.has(TR_LAZY) { 12 } else if u.has(TR_BUSY) { -16 } else { 0 } + if u.has(TR_SOCIAL) { 8 } else { 0 };
        (hash(u.id as usize * 3 + 11, (self.tick / 1100) as usize) % 100) < want.max(5) as u32
    }
    pub fn plan_bar(&self, at: usize, u: &Unit, bother: &dyn Fn(usize) -> u16) -> Option<(u8, usize, Vec<u16>)> {
        if self.room_tiles[R_TAVERN as usize] == 0 || u.tired > 70.0 || (u.hunger > 80.0 && self.stock.meals == 0) {
            return None;
        }
        let spot = u.id as usize + self.tick as usize / 700;
        nearest(self.n, &self.map, at, FAR, |t, _| (self.bar[t] == B_GUEST && self.claims[t] < 2).then(|| bother(t) + (hash(t, spot) % 9) as u16 + if self.claims[t] == 0 { 3 } else { 0 })).map(|(t, p)| (T_LOUNGE, t, p))
    }

    /// Ein Tick am Tisch
    pub fn lounge(&mut self, us: &mut [Unit], i: usize) {
        let n = self.n;
        let at = us[i].at(n);
        let u = &mut us[i];
        let until = 700 + (u.id % 5) as u16 * 130;
        if self.bar[at] != B_GUEST || u.tired > 85.0 || (u.timer > until && u.mug_t == 0 && u.order == 0) || (u.hunger > 88.0 && self.stock.meals == 0 && u.mug != KRAUT) || (u.hunger > 55.0 && self.stock.meals > 0 && u.order == 0 && u.mug_t == 0) {
            (u.order, u.mug, u.mug_t, u.wait) = (0, 0, 0, 0);
            return u.idle();
        }
        // Mit wem sitzt man zusammen?
        let me = (u.x, u.z, u.id);
        let near = (1..us.len()).filter(|&j| j != i && creature(us[j].kind) && us[j].task == T_LOUNGE && us[j].path.is_empty()).map(|j| ((us[j].x - me.0).hypot(us[j].z - me.1), j)).filter(|q| q.0 < 1.6).min_by(|a, b| a.0.total_cmp(&b.0)).map(|q| q.1);
        let face = near.map_or(((at % n) as f32 + 0.5, (at / n) as f32 - 0.5), |j| (us[j].x, us[j].z));
        let u = &mut us[i];
        Self::face(u, face.0, face.1);
        if u.mug_t > 0 {
            u.mug_t -= 1;
            if u.mug == KRAUT {
                u.anim = A_SMOKE;
                u.mood = (u.mood + 0.03).min(100.0);
                if u.mug_t == 0 {
                    u.mug = 0;
                    let wish = u.want == W_KRAUT;
                    let fine = u.fine;
                    Self::puff(u, fine);
                    self.stats.smoked += 1;
                    self.stats.smoked_p += fine as u32;
                    if wish {
                        self.events.push(Event { code: E_PLEASED, x: u.x, z: u.z, a: u.id as f32 });
                    }
                }
                return;
            }
            u.anim = if u.mug == BEER { A_DRINK } else { A_FEAST };
            // Zum Bier gibt es Suppe, wenn der Magen knurrt
            u.hunger = (u.hunger - if u.mug == BEER && u.hunger < 30.0 { 0.12 } else { 0.44 }).max(0.0);
            u.mood = (u.mood + if u.mug == BEER { 0.05 } else { 0.1 }).min(100.0);
            if u.mug_t == 0 {
                u.mug = 0;
            }
            return;
        }
        if u.order > 0 {
            u.anim = A_LOLL;
            u.wait += 1;
            if u.wait > PATIENCE || self.stock.waiters.is_empty() && u.wait > 60 {
                let want = us[i].order;
                (us[i].order, us[i].wait) = (0, 0);
                if let Some((got, fine)) = self.take_out(at, want, us[i].purse) {
                    self.charge(&mut us[i], got, fine);
                }
            }
            return;
        }
        let beat = (self.tick + u.id * 37) % 120;
        if beat == 0 && self.stock.jars > 0 && u.purse >= PRICE[KRAUT as usize] && (u.craving() || u.high < 300 && rng(&mut u.rng) % 100 < if u.hooked() { 60 } else { 24 }) {
            (u.order, u.wait) = (KRAUT, 0);
            return;
        }
        let r = if beat == 0 { rng(&mut u.rng) % 100 } else { 100 };
        // Satte bestellen nicht jedes Mal nach, dann bleibt Zeit zum Würfeln
        if (r < 45 || beat == 0 && u.hunger > 25.0) && u.purse >= PRICE[1] && self.stock.meals > 0 {
            u.order = if self.stock.roast > 0 && u.purse >= PRICE[2] && (u.hunger > 25.0 || r < 30) { MEAT } else { BEER };
            u.wait = 0;
            return;
        }
        if let Some(j) = near {
            // Würfeln: um kleines Geld, der Jüngere hält den Becher
            if us[j].mug_t == 0 && us[j].order == 0 && us[i].purse >= 2 && us[j].purse >= 2 {
                us[i].anim = A_DICE;
                if us[i].id < us[j].id && (self.tick + us[i].id) % 100 == 0 {
                    let (w, l) = if rng(&mut us[i].rng) % 2 == 0 { (i, j) } else { (j, i) };
                    us[l].purse -= 2;
                    us[w].purse += 2;
                    us[w].mood = (us[w].mood + 3.0).min(100.0);
                    us[l].mood = (us[l].mood - 1.0).max(1.0);
                    let (x, z, k) = (us[w].x, us[w].z, us[w].id as f32);
                    self.event(E_DICE, x, z, k);
                }
                return;
            }
        }
        let u = &mut us[i];
        u.anim = A_LOLL;
        if u.mood < 75.0 {
            u.mood += 0.012;
        }
    }

    /// Feld hinter dem Tresen, auf dem Vorräte stehen
    pub fn bar_store(&self, t: usize) -> bool {
        self.bar[t] & 15 >= B_SHELF
    }
    /// Gläser für Kraut stehen im Regal und auf den Fässern
    pub fn jar_place(&self, t: usize) -> bool {
        matches!(self.bar[t] & 15, B_SHELF | B_BARREL)
    }
    fn stores<'a>(&'a self, at: usize) -> impl Iterator<Item = usize> + 'a {
        let room = self.room_id[at];
        (0..self.bar.len()).filter(move |&t| self.bar_store(t) && self.room_id[t] == room)
    }
    /// Ware aus dem Vorrat dieser Wirtschaft nehmen. Liefert, was es wirklich gab, und ob es Premium ist.
    pub fn take_out(&mut self, at: usize, want: u8, purse: u16) -> Option<(u8, bool)> {
        if self.room[at] != R_TAVERN {
            return None;
        }
        let leaf = |me: &World, fine: bool| me.stores(at).find(|&t| if fine { me.jar[t] >> 4 > 0 } else { me.jar[t] & 15 > 0 });
        let food = |me: &World, meat: bool| me.stores(at).find(|&t| if meat { me.store[t] >> 8 > 0 } else { me.store[t] & 255 > 0 });
        let got = if want == KRAUT {
            // Wer es sich leisten kann, raucht das gute
            let fine = purse >= PRICE[KRAUT as usize] + FINE && leaf(self, true).is_some() || leaf(self, false).is_none();
            let t = leaf(self, fine)?;
            self.jar[t] -= if fine { 16 } else { 1 };
            (KRAUT, fine)
        } else {
            let meat = want == MEAT && food(self, true).is_some() || food(self, false).is_none();
            let t = food(self, meat)?;
            if meat {
                self.store[t] -= 256;
            } else {
                // Aus einer Portion Pilze werden zwei Krüge
                self.work[t] ^= 1;
                self.store[t] -= (self.work[t] & 1) as u16;
            }
            (if meat { MEAT } else { BEER }, false)
        };
        self.objs = true;
        Some(got)
    }
    /// Die Ware steht vor dem Gast: kassieren und genießen. Das Gold ist sofort in der Schatzkammer verbucht.
    pub fn charge(&mut self, u: &mut Unit, got: u8, fine: bool) {
        // Wer gut Beute gemacht hat, lässt sich nicht lumpen
        let price = PRICE[got as usize] + if fine { FINE } else { 0 };
        let pay = (price * (1 + (u.purse / 150).min(3))).min(u.purse);
        u.purse -= pay;
        (u.order, u.wait) = (0, 0);
        (u.mug, u.mug_t, u.fine) = (got, LASTS[got as usize], fine);
        match got {
            MEAT => {
                self.stats.roasts += 1;
                u.mood = (u.mood + 14.0).min(100.0);
                u.spite = (u.spite - 5.0).max(0.0);
            }
            BEER => {
                self.stats.beers += 1;
                u.mood = (u.mood + 1.0).min(100.0);
            }
            _ => {}
        }
        if (got == MEAT && u.want == W_MEAT) || u.want == W_PARTY {
            please(u);
            self.events.push(Event { code: E_PLEASED, x: u.x, z: u.z, a: u.id as f32 });
        }
        self.stats.tavern += pay as u32;
        self.income(pay as u32);
        self.objs = true;
        self.event(E_SERVE, u.x, u.z, got as f32);
    }

    /// Bedienung einteilen, alle paar Ticks: Gäste zählen, Bestellungen sammeln
    pub fn staff(&self, s: &mut Stock) {
        s.orders.clear();
        s.waiters.clear();
        if self.room_tiles[R_TAVERN as usize] == 0 {
            return;
        }
        let guests = self.units.iter().filter(|u| creature(u.kind) && u.hp > 0.0 && matches!(u.task, T_LOUNGE | T_PARTY | T_DINE)).count();
        if guests == 0 {
            return;
        }
        let hands = self.units.iter().filter(|u| u.kind == WORKER && u.hp > 0.0 && !u.held && u.local == 0).map(|u| u.id).collect::<Vec<_>>();
        let k = if hands.len() < 3 { 0 } else { (1 + guests / 7).min(hands.len() / 3) };
        // Immer dieselben, damit niemand dauernd das Kleid wechselt
        s.waiters.extend(hands.into_iter().skip(1).take(k));
        s.orders.extend(self.units.iter().filter(|u| u.order > 0 && u.task == T_LOUNGE && u.path.is_empty()).map(|u| (u.at(self.n), u.id)));
    }
    /// Wege der Bedienung: Bestellung am Tresen abholen, zum Tisch tragen, sonst Tische wischen
    pub fn plan_waiter(&self, us: &[Unit], u: &Unit, at: usize) -> Option<Plan> {
        let n = self.n;
        let go = |task: u8, target: u32, (tile, path): (usize, Vec<u16>)| Plan { set: true, task, tile, target, path };
        if let Some(d) = u.pack.first().filter(|d| d.age == TRAY) {
            // Mit dem Tablett zum Gast, der darauf wartet
            let guest = us.iter().filter(|o| o.order > 0 && o.task == T_LOUNGE && ware(o.order) == d.kind).min_by(|a, b| (a.id != u.target).cmp(&(b.id != u.target)).then(dist(a, u).total_cmp(&dist(b, u))));
            let o = guest?;
            let g = o.at(n);
            return nearest(n, &self.map, at, FAR, |t, _| (t == g).then_some(0)).map(|w| go(T_SERVE, o.id, w));
        }
        let me = self.stock.waiters.iter().position(|&w| w == u.id)?;
        let mine = self.stock.orders.iter().enumerate().filter(|(k, _)| k % self.stock.waiters.len() == me).map(|q| *q.1).min_by_key(|o| o.0.abs_diff(at));
        if let Some((tile, id)) = mine {
            let room = self.room_id[tile];
            // Vor dem Tresen, dort wo etwas steht
            if let Some(w) = nearest(n, &self.map, at, FAR, |t, _| (self.bar[t] == B_GUEST && self.room_id[t] == room && self.counter(t).is_some_and(|c| self.bar_store(c))).then(|| 2 * us.iter().filter(|o| o.id != u.id && o.task == T_TAP && o.tile as usize == t).count() as u16)) {
                return Some(go(T_TAP, id, w));
            }
        }
        let salt = u.id as usize + self.tick as usize / 60;
        nearest(n, &self.map, at, FAR, |t, _| (self.bar[t] == B_GUEST).then(|| (hash(t, salt) % 12) as u16)).map(|w| go(T_SERVE, 0, w))
    }
    /// Feld hinter dem Tresen, wenn t direkt davor liegt
    pub fn counter(&self, t: usize) -> Option<usize> {
        let n = self.n;
        [(t - n, 0u8), (t + n, 1), (t - 1, 2), (t + 1, 3)].into_iter().find(|&(c, side)| self.bar[c] & 15 >= B_PASS && self.bar[c] >> 4 == side && self.room_id[c] == self.room_id[t]).map(|q| q.0)
    }
    /// Am Tresen: Bestellung aufs Tablett
    pub fn tap(&mut self, us: &mut [Unit], i: usize) {
        let at = us[i].at(self.n);
        if let Some(c) = self.counter(at) {
            let (x, z) = ((c % self.n) as f32 + 0.5, (c / self.n) as f32 + 0.5);
            Self::face(&mut us[i], x, z);
        }
        us[i].anim = A_WORK;
        us[i].timer += 1;
        if us[i].timer < 16 {
            return;
        }
        let id = us[i].target;
        let guest = us.binary_search_by_key(&id, |o| o.id).ok().filter(|&j| us[j].order > 0 && us[j].task == T_LOUNGE).map(|j| (us[j].order, us[j].purse));
        us[i].idle();
        let Some((want, purse)) = guest else { return };
        if let Some((got, fine)) = self.take_out(at, want, purse) {
            us[i].pack.push(Drop { kind: ware(got), n: 1, dish: true, age: TRAY, item: crate::beute::Item { tier: fine as u8, ..Default::default() }, ..Default::default() });
            us[i].target = id;
        } else if let Ok(j) = us.binary_search_by_key(&id, |o| o.id) {
            // Ausverkauft
            (us[j].order, us[j].wait) = (0, 0);
        }
    }
    /// Wühler ist am Tisch angekommen
    pub fn serve(&mut self, us: &mut [Unit], i: usize) {
        let u = &mut us[i];
        u.anim = A_WORK;
        u.timer += 1;
        let id = u.target;
        if id == 0 {
            if u.timer > 34 {
                u.idle();
            }
            return;
        }
        let Some(j) = us.binary_search_by_key(&id, |o| o.id).ok().filter(|&j| us[j].order > 0 && us[j].task == T_LOUNGE) else { return us[i].idle() };
        let (x, z) = (us[j].x, us[j].z);
        Self::face(&mut us[i], x, z);
        if us[i].timer > 10 {
            if let Some(d) = us[i].pack.pop() {
                let mut g = std::mem::take(&mut us[j]);
                self.charge(&mut g, match d.kind { G_MEAT => MEAT, G_KRAUT => KRAUT, _ => BEER }, d.item.tier > 0);
                us[j] = g;
            }
            us[i].idle();
        }
    }
    /// Weg hinter den Tresen, immer durch den Durchgang
    pub fn behind_bar(&self, at: usize, t: usize) -> Option<(usize, Vec<u16>)> {
        let n = self.n;
        if self.bar[at] & 15 >= B_PASS && self.room_id[at] == self.room_id[t] {
            return nearest(n, &self.map, at, FAR, |q, _| (q == t).then_some(0));
        }
        let pass = (0..self.bar.len()).find(|&q| self.bar[q] & 15 == B_PASS && self.room_id[q] == self.room_id[t])?;
        let (_, way) = nearest(n, &self.map, at, FAR, |q, _| (q == pass).then_some(0))?;
        let step = if self.bar[t] >> 4 < 2 { 1isize } else { n as isize } * if t > pass { -1 } else { 1 };
        let mut path = vec![];
        let mut q = t as isize;
        while q != pass as isize {
            path.push(q as u16);
            q += step;
        }
        path.extend(way);
        Some((t, path))
    }

    /// Tresen, Herd und Fässer einrichten. Erst ab fünf mal fünf Feldern, sonst bleibt die Wirtschaft geschlossen.
    pub fn furnish_bars(&mut self) {
        let n = self.n;
        self.bar.fill(0);
        let mut open = 0;
        for id in 0..self.rooms.len() {
            if self.rooms[id].kind != R_TAVERN {
                continue;
            }
            let inside = |t: usize| self.room_id[t] as usize == id;
            let tiles: Vec<usize> = (n..n * n - n).filter(|&t| inside(t)).collect();
            let mut best: Option<(i32, usize, u8)> = None;
            for (side, out, along) in [(0u8, -(n as isize), 1isize), (1, n as isize, 1), (2, -1, n as isize), (3, 1, n as isize)] {
                let at = |t: usize, a: isize, d: isize| (t as isize + a * along - d * out) as usize;
                let far = |t: usize, d: isize| { let p = t as isize - d * out; p > 0 && p < (n * n) as isize };
                for &t in &tiles {
                    let k = BAR_MIN as isize;
                    if t + (k as usize) * n >= n * n || !far(t, k) {
                        continue;
                    }
                    if !(0..k).all(|a| !inside(at(t, a, -1)) && (0..k).all(|d| inside(at(t, a, d)))) {
                        continue;
                    }
                    let walls = (0..k).filter(|&a| !open_tile(self.map[at(t, a, -1)])).count() as i32;
                    let score = walls * 10 + [6, 0, 3, 3][side as usize];
                    if best.is_none_or(|b| score > b.0) {
                        best = Some((score, t, side));
                    }
                }
            }
            // Vorräte aus der alten Einteilung mitnehmen
            let (mut soup, mut meat, mut leaf, mut fine) = (0u16, 0u16, 0u8, 0u8);
            for &t in &tiles {
                soup += self.store[t] & 255;
                meat += self.store[t] >> 8;
                leaf = leaf.saturating_add(self.jar[t] & 15);
                fine = fine.saturating_add(self.jar[t] >> 4);
            }
            let Some((_, t, side)) = best else { continue };
            let (out, along) = [(-(n as isize), 1isize), (n as isize, 1), (-1, n as isize), (1, n as isize)][side as usize];
            let fits = |t: isize| t > 0 && t < (n * n) as isize && inside(t as usize) && !inside((t + out) as usize) && (1..3).all(|d| inside((t - d * out) as usize));
            let (mut a, mut b) = (t as isize, t as isize + 4 * along);
            while ((b - a) / along) < BAR_MAX as isize - 1 && fits(a - along) {
                a -= along;
            }
            while ((b - a) / along) < BAR_MAX as isize - 1 && fits(b + along) {
                b += along;
            }
            tiles.iter().for_each(|&t| self.bar[t] = B_GUEST);
            let row: Vec<usize> = (0..=(b - a) / along).map(|k| (a + k * along) as usize).collect();
            for (k, &t) in row.iter().enumerate() {
                self.bar[t] = side << 4 | [B_PASS, B_SHELF, B_BARREL, B_KETTLE, B_GRILL, B_BARREL, B_SHELF, B_KETTLE, B_BARREL][k];
            }
            open += tiles.len() as u32;
            let kept: Vec<(u16, u8)> = tiles.iter().map(|&t| (self.store[t], self.jar[t])).collect();
            if tiles.iter().zip(&kept).any(|(&t, k)| (k.0 > 0 && !self.bar_store(t)) || (k.1 > 0 && !self.jar_place(t))) {
                for &t in &tiles {
                    (self.store[t], self.jar[t]) = (0, 0);
                    if self.bar_store(t) {
                        let a = soup.min(MEAL_CAP);
                        let b = meat.min(MEAL_CAP - a);
                        self.store[t] = a + (b << 8);
                        (soup, meat) = (soup - a, meat - b);
                    }
                    if self.jar_place(t) {
                        let a = fine.min(crate::kraut::JAR_CAP);
                        let b = leaf.min(crate::kraut::JAR_CAP - a);
                        self.jar[t] = a * 16 + b;
                        (fine, leaf) = (fine - a, leaf - b);
                    }
                }
            }
        }
        // Geschlossene Wirtschaften zählen nirgends mit
        self.room_tiles[R_TAVERN as usize] = open;
    }
}
fn open_tile(t: u8) -> bool {
    crate::defs::open(t)
}
/// Bestellung als Ware auf dem Tablett
fn ware(order: u8) -> u8 {
    match order { MEAT => G_MEAT, KRAUT => G_KRAUT, _ => G_MUG }
}
