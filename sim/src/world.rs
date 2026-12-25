//! Weltzustand, Kartenerzeugung, Befehle des Spielers und Spielstand.
use crate::defs::*;
use crate::mesh::{self, Mesh, CHUNK};
use crate::nav::*;
use crate::par::each_mut;
use crate::save::{Ar, Io};
use crate::trupp::Band;
use crate::halle::{self, Top};
use crate::licht::{self, Block, Lamp, Light};
use crate::{adern, ai, io_fields, kampf};
pub use crate::beute::{places, weakest, Item, Perk};
pub use crate::arten::{brave, flies, heavy, turncoat, ROUTED};
pub use crate::finale::Finale;
pub use crate::gemuet::{raise_cost, Bond};
pub use crate::hand::{Grip, HAND};
pub use crate::ritual::*;
pub use crate::wirtschaft::{split, Drop, Stock, G_BODY, G_DUNG, G_ITEM, G_KRAUT, G_MEAT, G_MUG, G_SHROOM, G_WET};

pub fn rng(s: &mut u32) -> u32 {
    *s ^= *s << 13;
    *s ^= *s >> 17;
    *s ^= *s << 5;
    *s
}

#[derive(Clone, Default)]
pub struct Unit {
    pub id: u32,
    pub kind: u8,
    pub level: u8,
    pub task: u8,
    pub anim: u8,
    pub flash: u8,
    pub evac: u8,
    pub held: bool,
    pub leaving: bool,
    pub x: f32,
    pub z: f32,
    pub dx: f32,
    pub dz: f32,
    pub vx: f32,
    pub vz: f32,
    pub ox: f32,
    pub oz: f32,
    pub hp: f32,
    pub exp: f32,
    pub hunger: f32,
    pub tired: f32,
    pub mood: f32,
    pub cd: u16,
    pub think: u16,
    pub timer: u16,
    pub still: u16,
    pub tile: u16,
    pub evac_at: u16,
    pub bed: u16,
    pub carry: u16,
    pub owed: u16,
    pub target: u32,
    pub rng: u32,
    /// Zusätzliche Lebenspunkte durch Ausrüstung
    pub extra: f32,
    /// Restzeit einer Verlangsamung durch Leim oder Schockwelle
    pub slow: u16,
    pub path: Vec<u16>,
    /// Laufende Kampfhandlung (kampf.rs), Ticks seit Beginn, Dauer
    pub act: u8,
    pub act_t: u16,
    pub act_n: u16,
    pub combo: u8,
    pub stam: f32,
    /// Ticks, bis sich die Ausdauer wieder füllt
    pub rest: u8,
    /// Angestaute Wucht, über der Grenze taumelt die Einheit
    pub poise: f32,
    pub ax: f32,
    pub az: f32,
    /// Ausrüstung einer Kreatur. Der Lord trägt aus dem Lager.
    pub gear: Vec<Item>,
    /// Was ein Wühler gerade trägt, höchstens ein Stück. Bei Helden: aufgelesene Beute.
    pub pack: Vec<Drop>,
    /// Eigenes Gold aus dem Sold
    pub purse: u16,
    /// Freigabe eines Gefangenen: Bit 0 Nahrung
    pub usage: u8,
    /// Laufende Bewegung aus kampf::MOVES. Bei Rollen: 1 = nur ein Satz zurück
    pub mv: u8,
    /// Ticks Trefferstopp
    pub hold: u8,
    /// Steht in diesem Tick still, folgt aus `hold`
    pub still_now: bool,
    /// Bit 0: Folgeschlag, holt kürzer aus. Bit 1: rasend
    pub rush: u8,
    /// Hat seinen Heiltrank schon getrunken
    pub sip: bool,
    /// Eben zusammengezuckt
    pub shaken: u8,
    /// Wen dieser Hieb schon getroffen hat
    pub struck: Vec<u32>,
    /// Rückstoß, klingt ab
    pub kx: f32,
    pub kz: f32,
    /// Laufgeschwindigkeit des Lords
    pub gx: f32,
    pub gz: f32,
    /// Furcht, Fluch, Segen, Blutrausch in Ticks. Furcht ROUTED heißt: endgültig auf der Flucht
    pub fear: u16,
    pub hex: u16,
    pub bless: u16,
    pub fury: u16,
    /// Abklingzeit der Sonderfähigkeit
    pub spell: u16,
    /// Hat schon so lange auf andere gewartet
    pub wait: u16,
    /// Soldaten: Kameraden im Schildwall. Kreaturen: Kumpels, die nebenan kämpfen
    pub pals: u8,
    /// Zwei Wesenszüge, siehe gemuet.rs
    pub nature: (u8, u8),
    /// Was sie von anderen hält
    pub bonds: Vec<Bond>,
    /// Offener Wunsch und seine Frist, sonst die Zeit bis zum nächsten
    pub want: u8,
    pub want_t: u16,
    /// Trotz von 0 bis 100
    pub spite: f32,
    /// Eifer nach einer Respektschelle, in Ticks
    pub zeal: u16,
    /// Treueschwur: 1 steht noch aus, 2 läuft gerade
    pub vow: u8,
    /// Von einem Wühler gestört, in Ticks
    pub irk: u16,
    /// Nummer des Heldentrupps, 0 = keiner
    pub band: u32,
    pub kills: u16,
    pub since: u32,
    /// Wer ihn zuletzt getroffen hat
    pub by: u32,
    /// Rang eines Helden (erzaehler.rs), Schutz vor Fallen von 0 bis 1, noch unter dem Schutz des gesegneten Bodens
    pub rank: u8,
    pub ward_trap: f32,
    pub sacred: bool,
    /// Durch einen Todesstoß gefallen, lässt sich nicht mehr gefangen nehmen
    pub doomed: bool,
    /// Element der Waffe und sein Anteil am Schaden, Schutz gegen ein Element. Nur Helden, Kreaturen haben Ausrüstung.
    pub elem: u8,
    pub epow: f32,
    pub ward_el: u8,
    pub ward: f32,
    /// Brennt noch so lange, Schaden je halbe Sekunde, wer es war
    pub burn: u16,
    pub burn_d: f32,
    pub burn_by: u32,
    /// Unterkühlt, Eistreffer bisher, unter Strom
    pub chill: u16,
    pub frost: u8,
    pub shock: u8,
    /// Fliegt durch die Luft, Geschwindigkeit in gx, gz (element.rs)
    pub fling: u8,
    /// Rausch und Entzug in Ticks, Gewöhnung von 0 bis 100 (kraut.rs)
    pub high: u16,
    pub cold: u16,
    pub habit: f32,
    /// Eben von der Hand abgesetzt: sucht Arbeit in der Nähe, in Ticks
    pub local: u16,
    /// Bestellung in der Wirtschaft und was gerade vor ihm steht: 1 Bier, 2 Fleisch, 3 Kraut
    pub order: u8,
    pub mug: u8,
    pub mug_t: u16,
    /// Raucht oder bekommt gerade Premium
    pub fine: bool,
    /// Benommen nach dem Fall aus der Hand, in Ticks
    pub daze: u16,
    /// Wohlig gelassen, auch noch lange nach der Tüte oder wenn nebenan geraucht wird: fängt keinen Streit an, in Ticks
    pub mellow: u16,
    /// Gerade ausgezogen, nimmt sich noch nichts Neues
    pub bare: u16,
    /// Abgeleitet aus der Ausrüstung
    pub perk: Perk,
}
impl Io for Unit {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; id kind level task anim flash evac held leaving x z dx dz vx vz ox oz hp exp hunger tired mood
            cd think timer still tile evac_at bed carry owed target rng extra slow path act act_t act_n combo stam rest poise ax az gear
            pack purse usage mv hold rush sip shaken struck kx kz gx gz fear hex bless fury spell wait pals bonds want want_t spite zeal vow irk band kills since doomed
            elem epow ward_el ward burn burn_d burn_by chill frost shock fling order mug mug_t high cold habit local by rank ward_trap bare sacred fine daze mellow);
        self.nature.0.io(a);
        self.nature.1.io(a);
    }
}
impl Unit {
    pub fn max_hp(&self) -> f32 {
        def(self.kind).hp * level_factor(self.level) + self.extra
    }
    /// Kampffähiger Held, also weder bewusstlos noch gefangen oder auf dem Heimweg
    pub fn threat(&self) -> bool {
        hero(self.kind) && self.hp > 0.0 && !self.held && !matches!(self.task, ai::T_DOWN | ai::T_JAIL | ai::T_FREED | ai::T_BOUND)
    }
    /// Element der Waffe und sein Anteil am Schaden
    pub fn weapon(&self) -> (u8, f32) {
        if self.perk.elem > 0 { (self.perk.elem, self.perk.epow) } else if self.elem > 0 { (self.elem, self.epow) } else if self.kind == DAEMON { (crate::element::FIRE, 0.35) } else { (0, 0.0) }
    }
    pub fn at(&self, n: usize) -> usize {
        self.z as usize * n + self.x as usize
    }
    pub fn idle(&mut self) {
        self.task = ai::T_IDLE;
        self.think = 0;
        self.path.clear();
    }
}

#[derive(Clone, Copy, Default)]
pub struct Shot {
    pub x: f32,
    pub z: f32,
    pub dx: f32,
    pub dz: f32,
    pub dmg: f32,
    pub life: u16,
    pub kind: u8,
    pub hero: bool,
    pub owner: u32,
    /// Element und sein Anteil, dazu wen ein durchschlagendes Geschoss schon getroffen hat
    pub el: u8,
    pub pow: f32,
    pub seen: [u32; 6],
}
impl Io for Shot {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; x z dx dz dmg life kind hero owner el pow seen);
    }
}
#[derive(Clone, Copy, Default)]
pub struct Corpse {
    pub x: f32,
    pub z: f32,
    pub age: u16,
    pub kind: u8,
}
impl Io for Corpse {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; x z age kind);
    }
}

#[derive(Clone, Copy, Default)]
pub struct Rumour {
    pub why: u8,
    pub delta: f32,
    pub tick: u32,
}
impl Io for Rumour {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; why delta tick);
    }
}
/// Verlauf der laufenden Heldengruppe, Grundlage der adaptiven Anpassung
#[derive(Clone, Copy, Default)]
pub struct Watch {
    pub heart: f32,
    pub crew: u32,
    pub lost: u32,
    pub fainted: u32,
    pub start: u16,
    pub near: u16,
}
impl Io for Watch {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; heart crew lost fainted start near);
    }
}

#[derive(Default, Clone, Copy)]
pub struct Stats {
    pub slain: u32,
    pub mined: u32,
    pub dug: u32,
    pub filled: u32,
    pub lost: u32,
    pub left: u32,
    pub waves: u32,
    pub caught: u32,
    pub freed: u32,
    pub stolen: u32,
    /// Eigene Kreaturen, die bewusstlos wurden
    pub fainted: u32,
    /// Umsatz der Wirtschaft
    pub tavern: u32,
    /// Mit Kraut am Eingang verdient
    pub export: u32,
    /// Kraut in Bündeln: geerntet, verkauft, geraucht. _p ist jeweils der Anteil Premium.
    pub grown: u32,
    pub grown_p: u32,
    pub sold: u32,
    pub sold_p: u32,
    pub smoked: u32,
    pub smoked_p: u32,
    /// Kompost: Leichen und Dünger
    pub bodies: u32,
    pub dung: u32,
    /// In der Wirtschaft serviert
    pub beers: u32,
    pub roasts: u32,
    /// Alle Einnahmen, gezahlter Sold
    pub gold_in: u32,
    pub wages: u32,
    pub quarrels: u32,
    pub saved: u32,
    pub bosses: u32,
    pub butchered: u32,
    pub broken: u32,
    pub forged: u32,
    pub levels: u32,
    /// Tode des Lords
    pub falls: u32,
    pub born: u32,
    /// Köpfe in der größten Welle, Wellen, die dem Herz nahe kamen
    pub biggest: u32,
    pub near: u32,
}
impl Stats {
    /// Reihenfolge wie STATISTIK in web/protokoll.js
    pub fn list(&self) -> Vec<u32> {
        let mut a = Ar::writer();
        self.clone().io(&mut a);
        let b = a.finish();
        b[8..b.len() - 8].chunks_exact(4).map(|b| u32::from_le_bytes(b.try_into().unwrap())).collect()
    }
}
impl Io for Stats {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; slain mined dug filled lost left waves caught freed stolen fainted tavern export grown grown_p sold sold_p smoked smoked_p bodies dung beers roasts gold_in wages quarrels saved bosses butchered broken forged levels falls born biggest near);
    }
}

#[derive(Clone, Copy, Default)]
pub struct Room {
    pub kind: u8,
    pub tiles: u32,
    pub eff: f32,
    /// Zuschlag durch Türen und Zahl der offenen Zugänge
    pub shut: f32,
    pub open: u32,
}

#[derive(Clone, Copy)]
pub struct Event {
    pub code: u8,
    pub x: f32,
    pub z: f32,
    pub a: f32,
}

pub const SEAT: u8 = 0;
pub const EGO: u8 = 1;
pub const RETURN: u8 = 2;
pub const DEAD: u8 = 3;

#[derive(Default, Clone, Copy)]
pub struct Lord {
    pub state: u8,
    pub mana: f32,
    pub fire: u16,
    pub heal: u16,
    pub wave: u16,
    pub wait: u16,
    pub mx: f32,
    pub mz: f32,
    pub keys: u8,
    /// Trank, Sprint
    pub more: u8,
    /// Zuletzt gemeldete Tasten und neue Anschläge seit dem letzten Tick
    pub prev: u16,
    pub hit: u16,
    /// Blickziel
    pub fx: f32,
    pub fz: f32,
    /// Vorgemerkte Handlung und wie lange sie noch gilt
    pub want: u8,
    pub want_t: u8,
    pub flask: u8,
}
impl Io for Lord {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; state mana fire heal wave wait mx mz keys more prev hit fx fz want want_t flask);
    }
}

pub struct World {
    pub n: usize,
    pub seed: u32,
    pub rng: u32,
    pub tick: u32,
    pub map: Vec<u8>,
    pub hp: Vec<u16>,
    pub mark: Vec<u8>,
    pub work: Vec<u8>,
    pub room: Vec<u8>,
    pub store: Vec<u16>,
    /// Falle oder Tür je Feld und ihr Zustand: UNBUILT, 0 = bereit, sonst Nachladezeit
    pub trap: Vec<u8>,
    pub trap_t: Vec<u16>,
    pub parts: f32,
    pub loose: Vec<u16>,
    /// Kraut auf den Tischen der Wirtschaft
    pub jar: Vec<u8>,
    /// Hebel im Trockenraum: true = in die Wirtschaft, sonst Export
    pub to_bar: bool,
    /// Verkaufte Bündel, die die Helden am Treffpunkt noch rauchen
    pub buzz: u16,
    pub portal: u16,
    pub stairs: Vec<u16>,
    pub heart_hp: f32,
    pub heart_gold: u32,
    pub units: Vec<Unit>,
    pub next_id: u32,
    pub shots: Vec<Shot>,
    pub corpses: Vec<Corpse>,
    pub lord: Lord,
    pub wave_no: u32,
    pub wave_in: u32,
    pub bands: Vec<Band>,
    pub tale: crate::erzaehler::Tale,
    /// Name des Raums je Feld: Art * 1024 + laufende Nummer + 1, 0 = kein Raum
    pub names: Vec<u16>,
    /// Weg des nächsten Helden bis zum Herz
    pub close: u16,
    /// Helden, die gerade am Herz stehen
    pub crowd: u32,
    pub wave_at: u16,
    pub payday: u32,
    /// So viele Schritte aus RESEARCH sind erforscht
    pub research: u8,
    pub research_pts: f32,
    pub fame: f32,
    pub rumours: Vec<Rumour>,
    pub stash: Vec<Item>,
    pub drops: Vec<Drop>,
    pub difficulty: u8,
    pub adaptive: bool,
    pub adapt: f32,
    pub alarm: u16,
    pub quiet: [u16; 9],
    pub over: bool,
    pub stats: Stats,
    pub trophies: u32,
    /// Trophäen insgesamt, auch ausgegebene
    pub nemeses: u32,
    pub nemesis: u32,
    /// Schmiede: Auftrag, laufendes Stück (Stufe 0 = keins) und Fortschritt
    pub forge_off: bool,
    pub forge_tier: u8,
    pub forge_slot: u8,
    pub forge: f32,
    /// Freigelassene, die als Rächer zurückkommen
    pub grudges: Vec<Grudge>,
    /// Sammelpunkt der Kreaturen, 0 = keiner
    pub banner: u16,
    /// Fallen, von denen die Helden wissen
    pub known: Vec<u8>,
    /// Geflohene haben zu Hause von den Fallen erzählt
    pub told: bool,
    /// Was die Hand des Bösen hält, das Letzte zuerst wieder heraus
    pub hand: Vec<Grip>,
    pub slap_t: u8,
    pub finale: Finale,
    /// Hebel am Gefängnis: Wühler bringen Gefangene in die Schlachterei
    pub feed: bool,
    /// Kreaturenarten, die schon einmal durch den Spalt kamen, als Bits
    pub seen: u32,
    /// Kampfkraft der bisher stärksten Welle
    pub peak: f32,
    /// Trophäen der Anführer am Herz: Art, Stufe * 256, dazu 4096 gefangen oder geflohen (nur der Helm), 8192 Erzfeind
    pub skulls: Vec<u16>,
    /// Ab hier stehen die Ereignisse des laufenden Ticks
    pub fresh: usize,

    // Abgeleitet, wird nach dem Laden neu berechnet
    pub dh: Vec<u16>,
    pub dig: Vec<u16>,
    /// Weg der Helden ohne Graben, Türen kosten extra
    pub hh: Vec<u16>,
    pub room_id: Vec<u16>,
    pub rooms: Vec<Room>,
    pub room_tiles: [u32; ROOMS],
    pub claims: Vec<u8>,
    pub stock: Stock,
    /// Aufteilung der Wirtschaften, siehe kneipe.rs (B_)
    pub bar: Vec<u8>,
    /// Bewusstlose Helden, die noch niemand abholt: Feld und Kennung
    pub downs: Vec<(usize, u32)>,
    /// Bewusstlose Kreaturen, die ein Wühler jetzt holen könnte
    pub faints: Vec<(usize, u32)>,
    pub raid: bool,
    /// Das Herz ist in Gefahr und ruft alle Kreaturen
    pub danger: bool,
    /// Wo gerade gekämpft wird: Ort und Held
    pub brawls: Vec<(f32, f32, u32)>,
    pub gold_cap: u32,
    pub claimed: u32,
    /// Nur wenn gesetzt, werden Netze und Licht berechnet. Tests kommen ohne aus.
    pub fancy: bool,
    stale: bool,
    /// Nur der Weg der Helden ist veraltet
    pub paths_old: bool,
    /// Decken, wie sie gerade zu sehen sind, und wohin sie wachsen
    pub tops: Vec<Top>,
    pub goal: Vec<Top>,
    rising: bool,
    /// Niedrigster Punkt der Decke je Feld in Fünfzigsteln, für die Kamera
    pub high: Vec<u8>,
    pub high_new: bool,
    pub lamps: Vec<Lamp>,
    pub lights: Vec<Light>,
    pub blocks: Vec<Block>,
    pub veins: adern::Net,
    /// Reiz je Feld: Hier laufen schwarze Pulse von einem Helden zum Herz
    pub trace: Vec<u8>,
    pub trace_new: bool,
    /// Fackeln in Gängen: Ort, Viertel, letzter Betrieb
    embers: std::collections::HashMap<(u32, u32), (u8, u32)>,
    pub glim: Vec<u8>,
    pub glim_new: bool,
    pub veins_new: bool,
    veins_old: bool,
    pub amb_out: Vec<u8>,
    glow: [Vec<f32>; 3],
    shown: Vec<u8>,
    pub tiles_out: Vec<u8>,
    dirty: Vec<bool>,
    changed: bool,
    pub objs: bool,
    pub meshes: Vec<Mesh>,
    pub events: Vec<Event>,
    pub stuck: u32,
    pub(crate) grid_start: Vec<u32>,
    pub(crate) grid_items: Vec<u32>,
}

/// Markiert alle Chunks im Umkreis r
fn spread(v: &mut [bool], per: usize, x: f32, z: f32, r: f32) {
    let c = |a: f32| (a.max(0.0) as usize / CHUNK).min(per - 1);
    for cz in c(z - r)..=c(z + r) {
        for cx in c(x - r)..=c(x + r) {
            v[cz * per + cx] = true;
        }
    }
}

impl World {
    fn empty(n: usize) -> World {
        let z = n * n;
        let c = n / CHUNK;
        World {
            n, seed: 0, rng: 1, tick: 0,
            map: vec![EARTH; z], hp: vec![0; z], mark: vec![0; z], work: vec![0; z], room: vec![0; z], store: vec![0; z], trap: vec![0; z], trap_t: vec![0; z], parts: 0.0, loose: vec![0; z], jar: vec![0; z], to_bar: false, buzz: 0,
            portal: 0, stairs: vec![], heart_hp: HEART_HP, heart_gold: 1200,
            units: vec![], next_id: 1, shots: vec![], corpses: vec![],
            lord: Lord { mana: 100.0, flask: kampf::FLASKS, ..Default::default() },
            wave_no: 0, wave_in: 20 * 300, bands: vec![], tale: Default::default(), names: vec![0; z], close: FAR, crowd: 0, wave_at: 0, payday: PAYDAY,
            research: 0, research_pts: 0.0,
            fame: 3.0, rumours: vec![], stash: vec![], drops: vec![], difficulty: 2, adaptive: true, adapt: 1.0,
            alarm: 0, quiet: [0; 9], over: false, stats: Stats::default(), trophies: 0, nemeses: 0, nemesis: 0, forge_off: false, forge_tier: 0, forge_slot: 0, forge: 0.0, grudges: vec![], banner: 0, known: vec![0; z], told: false, hand: vec![], slap_t: 0, finale: Finale::default(), feed: false, seen: 0, peak: 0.0, skulls: vec![], fresh: 0, stock: Stock::default(), bar: vec![0; z],
            dh: vec![], dig: vec![], hh: vec![], room_id: vec![0; z], rooms: vec![], room_tiles: [0; ROOMS], claims: vec![0; z], downs: vec![], faints: vec![], raid: false, danger: false, brawls: vec![], gold_cap: 0, claimed: 0,
            fancy: false, stale: false, paths_old: false, tops: vec![Top::default(); z], goal: vec![], rising: false, high: vec![58; z], high_new: true, lamps: vec![], lights: vec![], blocks: vec![], veins: adern::Net::default(), trace: vec![0; z], trace_new: true, embers: Default::default(), glim: vec![], glim_new: true, veins_new: false, veins_old: true, amb_out: vec![0; z * 4],
            glow: [vec![0.0; z], vec![0.0; z], vec![0.0; z]], shown: vec![255; z], tiles_out: vec![0; z * 4],
            dirty: vec![true; c * c], changed: true, objs: true, meshes: vec![], events: vec![], stuck: 0,
            grid_start: vec![0; z + 2], grid_items: vec![],
        }
    }

    pub fn new(seed: u32, n: usize, par: bool) -> World {
        let mut w = World::empty(n);
        w.seed = seed;
        let mut s = seed.wrapping_mul(0x9E37_79B9) | 1;
        for _ in 0..8 {
            rng(&mut s);
        }
        let c = (n / 2) as i32;
        let scale = (n * n / 4096) as u32;
        let blob = |map: &mut [u8], s: &mut u32, cx: i32, cy: i32, r: i32, kind: u8| {
            for y in -r..=r {
                for x in -r..=r {
                    let (px, py) = (cx + x, cy + y);
                    if x * x + y * y <= r * r + (rng(s) % 3) as i32 - 1 && px > 1 && py > 1 && px < n as i32 - 2 && py < n as i32 - 2 {
                        map[py as usize * n + px as usize] = kind;
                    }
                }
            }
        };
        // Zufallsort mit Mindestabstand zum Herz
        let spot = |s: &mut u32, min: i32, max: i32| loop {
            let (x, y) = ((rng(s) % n as u32) as i32, (rng(s) % n as u32) as i32);
            let q = (x - c).abs().max((y - c).abs());
            if q >= min && q <= max && x > 4 && y > 4 && x < n as i32 - 5 && y < n as i32 - 5 {
                return (x, y);
            }
        };
        let far = c - 5;
        for (count, min, rad, kind) in [(12 * scale, 13, 2, ROCK), (3 * scale, 14, 2, WATER), (2 * scale, 15, 1, LAVA), (16 * scale, 11, 1, GOLD), (5 * scale, 14, 2, GOLD)] {
            for _ in 0..count {
                let (x, y) = spot(&mut s, min, far);
                blob(&mut w.map, &mut s, x, y, rad, kind);
            }
        }
        for _ in 0..2 {
            // Lava in erreichbarer Nähe, ohne sie kommen keine Dämonen
            let (mut x, mut y) = spot(&mut s, 13, 17);
            // Schräg zum Herz, damit sie keinem geraden Gang im Weg liegt
            while (x - c).abs().min((y - c).abs()) < 7 {
                (x, y) = spot(&mut s, 13, 17);
            }
            blob(&mut w.map, &mut s, x, y, 1, LAVA);
        }
        for _ in 0..3 {
            // Sichere Goldadern in Herznähe
            let (x, y) = spot(&mut s, 9, 11);
            blob(&mut w.map, &mut s, x, y, 1, GOLD);
        }
        for _ in 0..2 * scale {
            let (x, y) = spot(&mut s, 17, far);
            w.map[y as usize * n + x as usize] = GEM;
        }
        let carve = |map: &mut [u8], cx: i32, cy: i32, r: i32, kind: u8| {
            for y in cy - r..=cy + r {
                for x in cx - r..=cx + r {
                    map[y as usize * n + x as usize] = kind;
                }
            }
        };
        let side = (rng(&mut s) % 4) as usize;
        let dirs = [(1, 0), (0, 1), (-1, 0), (0, -1)];
        let off = (rng(&mut s) % 9) as i32 - 4;
        let (dx, dy) = dirs[side];
        let (px, py) = (c + dx * 13 + dy * off, c + dy * 13 + dx * off);
        carve(&mut w.map, px, py, 1, FLOOR);
        w.portal = (py as usize * n + px as usize) as u16;
        w.map[w.portal as usize] = PORTAL;
        // Treppen an den übrigen drei Seiten
        for k in 1..4 {
            let (dx, dy) = dirs[(side + k) % 4];
            let off = (rng(&mut s) % (n as u32 / 2)) as i32 - n as i32 / 4;
            let r = c - 4;
            let (x, y) = (c + dx * r + dy * off, c + dy * r + dx * off);
            carve(&mut w.map, x, y, 2, FLOOR);
            let t = y as usize * n + x as usize;
            w.map[t] = STAIRS;
            w.stairs.push(t as u16);
        }
        carve(&mut w.map, c, c, 5, WALL);
        carve(&mut w.map, c, c, 4, CLAIMED);
        carve(&mut w.map, c, c, 2, HEART);
        for i in 0..n {
            for j in [i, (n - 1) * n + i, i * n, i * n + n - 1, n + i, (n - 2) * n + i, i * n + 1, i * n + n - 2] {
                w.map[j] = ROCK;
            }
        }
        // Fels und Lava dürfen weder Treppen noch Spalt abriegeln
        hero_field(n, &w.map, true, &[], &mut w.dig);
        for t in w.stairs.iter().copied().chain([w.portal + 1]).collect::<Vec<_>>() {
            if w.dig[t as usize] == FAR {
                let (mut x, mut y) = (t as i32 % n as i32, t as i32 / n as i32);
                while (x - c).abs() > 5 || (y - c).abs() > 5 {
                    if (x - c).abs() > (y - c).abs() { x -= (x - c).signum() } else { y -= (y - c).signum() }
                    let i = y as usize * n + x as usize;
                    if matches!(w.map[i], ROCK | LAVA) {
                        w.map[i] = EARTH;
                    }
                }
            }
        }
        for i in 0..n * n {
            w.hp[i] = tile_hp(w.map[i]);
        }
        w.rng = s;
        let (hx, hz) = w.front();
        w.add_unit(LORD, 1, hx, hz);
        for k in 0..CREW {
            // Im Kreis ums Herz
            let (s, c0) = (k as f32 / CREW as f32 * std::f32::consts::TAU).sin_cos();
            let m = (3.55 + (k % 2) as f32 * 0.6) / s.abs().max(c0.abs());
            w.add_unit(WORKER, 1, c as f32 + 0.5 + s * m, c as f32 + 0.5 + c0 * m);
        }
        w.wave_at = w.stairs[(rng(&mut w.rng) % 3) as usize];
        // Mit leeren Händen fängt niemand an
        for slot in [0, 4] {
            w.stash.push(Item { id: w.next_id, slot, tier: 1, roll: 40, worn: true, ..Default::default() });
            w.next_id += 1;
        }
        w.dress_lord();
        w.units[0].hp = w.units[0].max_hp();
        w.refresh(par);
        w
    }

    /// Nur für Tests: größerer Herzraum mit vier Wühlern, damit Aufbauten Platz haben
    pub fn wide(seed: u32, n: usize, par: bool) -> World {
        let mut w = World::new(seed, n, par);
        w.cmd(85, 5, 0, 0, 0, 0);
        w.cmd(83, 0, 0, 0, 0, 0);
        w.units.truncate(5);
        let (hx, hz) = w.front();
        for (k, u) in w.units[1..].iter_mut().enumerate() {
            (u.x, u.z) = (hx - 1.5 + k as f32, hz + 1.0);
        }
        for i in w.stash.iter_mut() {
            i.id -= CREW - 4;
        }
        w.next_id -= CREW - 4;
        w.events.clear();
        w.refresh(par);
        w
    }

    pub fn heart_max(&self) -> f32 {
        HEART_HP
    }

    /// Platz vor dem Thron
    pub fn front(&self) -> (f32, f32) {
        (self.n as f32 / 2.0 + 0.5, self.n as f32 / 2.0 + 3.5)
    }

    pub fn add_unit(&mut self, kind: u8, level: u8, x: f32, z: f32) -> u32 {
        let id = self.next_id;
        self.next_id += 1;
        let mut r = (self.seed ^ id.wrapping_mul(0x9E37_79B9)) | 1;
        for _ in 0..4 {
            rng(&mut r);
        }
        let mut f = || (rng(&mut r) % 1000) as f32 / 1000.0;
        let (ox, oz) = (f() * 0.4 - 0.2, f() * 0.4 - 0.2);
        let (hunger, tired) = (f() * 30.0, f() * 30.0);
        let mut u = Unit { id, kind, level, x, z, dz: 1.0, ox, oz, hunger, tired, mood: 80.0, rng: r, think: (id % 8) as u16, stam: 100.0, since: self.tick, ..Default::default() };
        if creature(kind) {
            let mut r = u.rng.rotate_left(9) | 1;
            u.born(&mut r);
        }
        if hero(kind) {
            u.ward_trap = crate::erzaehler::trap_ward(kind, level, false, 0);
        }
        u.hp = u.max_hp();
        self.units.push(u);
        id
    }

    pub fn event(&mut self, code: u8, x: f32, z: f32, a: f32) {
        if self.events.len() < 400 {
            self.events.push(Event { code, x, z, a });
        }
    }
    /// Meldung, die sich frühestens nach 30 Sekunden wiederholt.
    pub fn notice(&mut self, slot: usize, code: u8, x: f32, z: f32) {
        if self.quiet[slot] == 0 {
            self.quiet[slot] = 600;
            self.event(code, x, z, 0.0);
        }
    }

    // Gold
    pub fn store_cap(&self, t: usize) -> u32 {
        let r = self.rooms.get(self.room_id[t] as usize).map_or(1.0, |r| r.eff);
        (STORE_CAP * r) as u32
    }
    pub fn gold(&self) -> u32 {
        self.heart_gold + (0..self.store.len()).filter(|&i| self.room[i] == R_TREASURY).map(|i| self.store[i] as u32).sum::<u32>()
    }
    pub fn spend(&mut self, amount: u32) -> bool {
        if self.gold() < amount {
            return false;
        }
        let mut rest = amount;
        self.stats.gold_in += amount;
        for i in (0..self.store.len()).rev() {
            if rest == 0 {
                return true;
            }
            if self.room[i] == R_TREASURY && self.store[i] > 0 {
                let k = rest.min(self.store[i] as u32);
                self.store[i] -= k as u16;
                rest -= k;
                self.objs = true;
            }
        }
        self.heart_gold -= rest;
        true
    }
    pub fn drop_gold(&mut self, t: usize, amount: u32) {
        self.loose[t] = (self.loose[t] as u32 + amount).min(60000) as u16;
        self.objs = true;
    }

    pub fn set_tile(&mut self, t: usize, kind: u8) {
        self.map[t] = kind;
        self.hp[t] = tile_hp(kind);
        self.work[t] = 0;
        self.mark[t] = 0;
        let (x, y) = ((t % self.n) as i32, (t / self.n) as i32);
        let c = self.n / CHUNK;
        for (dx, dy) in [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)] {
            let (cx, cy) = ((x + dx).max(0) as usize / CHUNK, (y + dy).max(0) as usize / CHUNK);
            self.dirty[cy.min(c - 1) * c + cx.min(c - 1)] = true;
        }
        self.changed = true;
        self.objs = true;
    }

    /// Von Anfang an bekannt oder erforscht? Räume nach Nummer, Fallen mit 100 dazu
    pub fn known(&self, k: u8) -> bool {
        RESEARCH.iter().position(|&s| s == k).is_none_or(|p| p < self.research as usize)
    }
    pub fn worker_cost(&self) -> u32 {
        let k = self.units.iter().filter(|u| u.kind == WORKER).count() as u32;
        // Verluste ersetzen ist billig. Mehr als zum Start zu halten, ist ein Luxus.
        if k < 2 { 0 } else if k < CREW { 60 } else { 1000 + 250 * (k - CREW) }
    }

    /// Feld direkt am Herz: bleibt immer frei, damit niemand eingeschlossen wird.
    pub fn heart_ring(&self, t: usize) -> bool {
        [t - 1, t + 1, t - self.n, t + self.n].iter().any(|&j| self.map[j] == HEART)
    }
    pub fn fillable(&self, t: usize) -> bool {
        matches!(self.map[t], FLOOR | CLAIMED) && self.room[t] == R_NONE && self.trap[t] == 0 && !self.heart_ring(t) && !self.holy(t)
    }
    pub fn buildable(&self, t: usize) -> bool {
        self.map[t] == CLAIMED && self.room[t] == R_NONE && self.trap[t] == 0 && !self.holy(t)
    }
    /// Türen brauchen links und rechts oder oben und unten eine Wand.
    pub fn trap_fits(&self, t: usize, kind: u8) -> bool {
        let solid = |j: usize| !open(self.map[j]);
        self.buildable(t) && !self.heart_ring(t) && (!crate::fallen::is_door(kind) || (solid(t - 1) && solid(t + 1)) || (solid(t - self.n) && solid(t + self.n)))
    }

    /// Befehl des Spielers. Liefert die Zahl betroffener Felder oder 1 bei Erfolg.
    pub fn cmd(&mut self, op: u32, a: i32, b: i32, c: i32, d: i32, e: i32) -> u32 {
        if self.over {
            return 0;
        }
        let lim = self.n as i32 - 2;
        let rect = |n: usize| {
            let (x0, y0, x1, y1) = (a.min(c).max(1), b.min(d).max(1), a.max(c).min(lim), b.max(d).min(lim));
            (y0..=y1).flat_map(move |y| (x0..=x1).map(move |x| y as usize * n + x as usize))
        };
        let mut count = 0;
        match op {
            // Markieren: e = 1 graben, 2 aufschütten, 0 löschen
            1 => {
                for t in rect(self.n) {
                    let new = match e {
                        1 if diggable(self.map[t]) => MARK_DIG,
                        2 if self.fillable(t) => MARK_FILL,
                        0 => 0,
                        _ => continue,
                    };
                    if self.mark[t] != new {
                        if self.mark[t] == MARK_FILL {
                            self.work[t] = 0;
                        }
                        self.mark[t] = new;
                        count += 1;
                    }
                }
            }
            // Raum bauen
            2 if is_room(e) && self.known(e as u8) => {
                for t in rect(self.n) {
                    if self.buildable(t) {
                        if !self.spend(ROOM_COST[e as usize]) {
                            self.event(E_NOGOLD, 0.0, 0.0, 0.0);
                            break;
                        }
                        self.set_tile(t, CLAIMED);
                        self.room[t] = e as u8;
                        self.store[t] = 0;
                        count += 1;
                    }
                }
                if count > 0 {
                    self.event(E_BUILD, a as f32, b as f32, e as f32);
                }
            }
            // Raum verkaufen
            3 => {
                let mut back = 0.0;
                for t in rect(self.n) {
                    let k = self.trap[t] as usize;
                    if k > 0 {
                        if self.trap_t[t] != WRECK {
                            back += TRAP_COST[k].0 as f32 * REFUND;
                            self.parts += TRAP_COST[k].1 * if self.trap_t[t] == UNBUILT { 1.0 } else { REFUND };
                        }
                        self.trap[t] = 0;
                        self.trap_t[t] = 0;
                        self.set_tile(t, CLAIMED);
                        count += 1;
                    }
                    let r = self.room[t];
                    if r != R_NONE {
                        back += ROOM_COST[r as usize] as f32 * REFUND;
                        let s = self.store[t] as u32;
                        self.room[t] = R_NONE;
                        self.store[t] = 0;
                        let jar = std::mem::take(&mut self.jar[t]) as u16;
                        self.set_tile(t, CLAIMED);
                        let (x, z) = ((t % self.n) as f32 + 0.5, (t / self.n) as f32 + 0.5);
                        match r {
                            // Gold im Lager ist gebucht und liegt danach eben in den übrigen Kammern
                            R_TREASURY if s > 0 => self.income(s),
                            R_TAVERN if jar > 0 => {
                                for (tier, n) in [(0, jar & 15), (1, jar >> 4)] {
                                    if n > 0 {
                                        self.drops.push(Drop { x, z, kind: G_KRAUT, n, item: Item { tier, ..Default::default() }, ..Default::default() });
                                    }
                                }
                            }
                            R_DRY => {
                                let (wet, dry, pw, pd) = (s as u16 & 255, s as u16 >> 8, jar & 15, jar >> 4);
                                for (kind, n, tier) in [(G_WET, wet - pw, 0), (G_WET, pw, 1), (G_KRAUT, dry - pd, 0), (G_KRAUT, pd, 1)] {
                                    if n > 0 {
                                        self.drops.push(Drop { x, z, kind, n, item: Item { tier, ..Default::default() }, ..Default::default() });
                                    }
                                }
                            }
                            R_COMPOST => {
                                (0..s as u16 & 255).for_each(|_| self.corpses.push(Corpse { x, z, age: 0, kind: SOLDIER }));
                                if s >> 8 > 0 {
                                    self.drops.push(Drop { x, z, kind: G_DUNG, n: s as u16 >> 8, ..Default::default() });
                                }
                            }
                            R_PANTRY | R_BUTCHER => {
                                // Vorräte liegen jetzt offen herum
                                for (kind, n) in [(G_SHROOM, s as u16 & 255), (G_MEAT, s as u16 >> 8)] {
                                    if n > 0 {
                                        self.drops.push(Drop { x, z, kind, n, ..Default::default() });
                                    }
                                }
                            }
                            R_ARMORY => {
                                let (out, keep): (Vec<Item>, Vec<Item>) = self.stash.iter().partition(|i| i.at as usize == t && !i.worn);
                                self.stash = keep;
                                self.stash.iter_mut().filter(|i| i.at as usize == t).for_each(|i| i.at = 0);
                                self.drops.extend(out.into_iter().map(|item| Drop { x, z, item, ..Default::default() }));
                            }
                            _ => {}
                        }
                        for u in &mut self.units {
                            if u.bed as usize == t {
                                u.bed = 0;
                            }
                        }
                        count += 1;
                    }
                }
                self.income(back as u32);
            }
            // Hand des Bösen: Einheit aufnehmen, Ding aufheben, Letztes ablegen (Koordinaten in 1/256 Feld), Respektschelle
            4 => count = self.grab_unit(a as u32),
            23 => count = self.grab_thing(a as f32 / 256.0, b as f32 / 256.0),
            5 => count = self.release_hand(a as f32 / 256.0, b as f32 / 256.0),
            24 => count = self.slap(a as u32),
            // Zulage für eine Kreatur
            25 => count = self.pay_raise(a as u32),
            // Hebel im Trockenraum auf Feld (a, b) umlegen
            26 => {
                let t = b.clamp(1, lim) as usize * self.n + a.clamp(1, lim) as usize;
                if self.latch(t) {
                    self.feed = !self.feed;
                    self.objs = true;
                    self.event(E_LEVER, a as f32 + 0.5, b as f32 + 0.5, 2.0 + self.feed as u8 as f32);
                    count = 1;
                } else if self.smith_lever(t) {
                    self.forge_off = !self.forge_off;
                    self.objs = true;
                    self.event(E_LEVER, a as f32 + 0.5, b as f32 + 0.5, 4.0 + !self.forge_off as u8 as f32);
                    count = 1;
                } else if self.lever(t) {
                    self.to_bar = !self.to_bar;
                    self.objs = true;
                    self.event(E_LEVER, a as f32 + 0.5, b as f32 + 0.5, self.to_bar as u8 as f32);
                    count = 1;
                }
            }
            // Tür abschließen oder aufschließen, solange niemand darin steht
            28 => {
                let t = b.clamp(1, lim) as usize * self.n + a.clamp(1, lim) as usize;
                let new = match self.map[t] { DOOR => DOOR_SHUT, IRON => IRON_SHUT, DOOR_SHUT => DOOR, IRON_SHUT => IRON, _ => return 0 };
                let (x, z) = (a as f32 + 0.5, b as f32 + 0.5);
                if new >= DOOR_SHUT && self.units.iter().any(|u| u.hp > 0.0 && !u.held && (u.x - x).abs() < 0.62 && (u.z - z).abs() < 0.62) {
                    self.event(E_REFUSE, x, z, crate::hand::V_BLOCKED as f32);
                    return 0;
                }
                let hp = self.hp[t];
                self.set_tile(t, new);
                self.hp[t] = hp;
                self.event(E_LOCK, x, z, (new >= DOOR_SHUT) as u8 as f32);
                count = 1;
            }
            // Einen Wühler in die Hand nehmen, den faulsten zuerst
            27 => count = self.grab_worker(),
            // Ego-Ansicht an oder aus
            6 => {
                let l = &mut self.lord;
                if a != 0 && l.state != DEAD {
                    if l.state == SEAT {
                        let (x, z) = (self.n as f32 / 2.0 + 0.5, self.n as f32 / 2.0 + 3.5);
                        (self.units[0].x, self.units[0].z) = (x, z);
                    }
                    self.units[0].path.clear();
                    (l.keys, l.more, l.prev, l.hit, l.want, l.fx, l.fz) = (0, 0, 0, 0, 0, 0.0, 0.0);
                    l.state = EGO;
                    count = 1;
                } else if a == 0 && l.state == EGO {
                    l.state = RETURN;
                    self.units[0].path.clear();
                    count = 1;
                }
            }
            // Eingabe des Lords: Bewegung und Blick in 1/1024, Tasten
            7 => {
                let k = |v: i32| (v as f32 / 1024.0).clamp(-1.0, 1.0);
                let l = &mut self.lord;
                (l.mx, l.mz, l.keys, l.more) = (k(a), k(b), e as u8, (e >> 8) as u8);
                (l.fx, l.fz) = (k(c), k(d));
                // Auch ein Klick, der kürzer als ein Tick ist, zählt
                l.hit |= e as u16 & !l.prev;
                l.prev = e as u16;
            }
            // Wühler beschwören
            8 => {
                let cost = self.worker_cost();
                if self.spend(cost) {
                    let (x, z) = self.front();
                    self.add_unit(WORKER, 1, x, z);
                    count = 1;
                } else {
                    self.event(E_NOGOLD, 0.0, 0.0, 0.0);
                }
            }
            // Nächste Heldengruppe sofort rufen
            10 if self.wave_in > 0 && self.difficulty > 0 => {
                self.wave_in = 1;
                count = 1;
            }
            // Gefangener: 0 töten, 1 freilassen, Freigaben umschalten: 2 Nahrung, 4 Folter
            11 => {
                if let Some(u) = self.units.iter_mut().find(|u| u.id == a as u32 && hero(u.kind) && !u.held && matches!(u.task, ai::T_JAIL | ai::T_BOUND)) {
                    if (2..=4).contains(&b) {
                        let bit = 1 << (b - 2);
                        if bit == USE_RACK && u.usage & BROKEN != 0 {
                            return 0;
                        }
                        u.usage ^= bit;
                        return 1;
                    }
                    let (id, t) = (u.id, u.at(self.n));
                    self.store[t] = 0;
                    self.objs = true;
                    if b == 0 {
                        u.hp = 0.0;
                    } else {
                        self.set_free(id);
                    }
                    count = 1;
                }
            }
            // Sammelpunkt setzen (Feld a, b) oder mit a < 0 aufheben
            21 => {
                let t = if a < 0 { 0 } else { b.clamp(1, lim) as usize * self.n + a.clamp(1, lim) as usize };
                if t == 0 || (walk(self.map[t]) && self.dh[t] != FAR && t as u16 != self.banner) {
                    self.banner = t as u16;
                    for u in self.units.iter_mut().filter(|u| creature(u.kind)) {
                        u.think = u.think.min(1 + (u.id % 8) as u16);
                        if u.task == ai::T_RALLY {
                            u.idle();
                        }
                    }
                    count = 1;
                }
            }
            // Ausrüstung anlegen oder ablegen, verkaufen, alles Schwächere verkaufen
            12 => {
                if let Some(k) = self.stash.iter().position(|i| i.id == a as u32) {
                    let (slot, on) = (self.stash[k].slot, !self.stash[k].worn);
                    if on {
                        // Kein Platz frei: das schwächste Stück ablegen
                        let mut worn: Vec<usize> = (0..self.stash.len()).filter(|&j| self.stash[j].worn && self.stash[j].slot == slot).collect();
                        if worn.len() >= places(slot) {
                            worn.sort_by(|&p, &q| self.stash[p].score().total_cmp(&self.stash[q].score()));
                            self.stash[worn[0]].worn = false;
                        }
                    }
                    self.stash[k].worn = on;
                    if on {
                        self.stash[k].at = 0;
                    }
                    self.dress_lord();
                    count = 1;
                }
            }
            13 => {
                if let Some(k) = self.stash.iter().position(|i| i.id == a as u32 && !i.worn) {
                    let gold = self.stash.remove(k).price();
                    self.income(gold);
                    count = 1;
                }
            }
            14 => {
                let top: Vec<f32> = (0..SLOTS as u8).map(|s| weakest(self.stash.iter().filter(|i| i.worn), s)).collect();
                let (keep, gone): (Vec<Item>, Vec<Item>) = self.stash.iter().partition(|i| i.worn || i.score() > top[i.slot as usize]);
                self.stash = keep;
                self.income(gone.iter().map(|i| i.price()).sum());
                count = gone.len() as u32;
            }
            // Schwierigkeit und adaptiver Modus
            15 if (0..5).contains(&a) => {
                self.difficulty = a as u8;
                self.adaptive = b != 0;
                let (lo, hi) = DIFF_RANGE[a as usize];
                self.adapt = self.adapt.clamp(lo, hi);
                if a == 0 {
                    // Friedlich gilt sofort: Laufende Angriffe ziehen ab
                    for u in self.units.iter_mut().filter(|u| u.threat()) {
                        u.task = ai::T_FREED;
                        u.leaving = true;
                        (u.think, u.timer) = (0, 0);
                    }
                }
                count = 1;
            }
            // Falle oder Tür setzen
            16 if e > 0 && (e as usize) < TRAPS && self.known(100 + e as u8) => {
                let (gold, parts) = TRAP_COST[e as usize];
                for t in rect(self.n) {
                    if !self.trap_fits(t, e as u8) {
                        continue;
                    }
                    if self.parts < parts {
                        self.event(E_NOPARTS, 0.0, 0.0, 0.0);
                        break;
                    }
                    if !self.spend(gold) {
                        self.event(E_NOGOLD, 0.0, 0.0, 0.0);
                        break;
                    }
                    self.parts -= parts;
                    self.set_tile(t, CLAIMED);
                    self.trap[t] = e as u8;
                    self.trap_t[t] = UNBUILT;
                    count += 1;
                }
                if count > 0 {
                    self.event(E_BUILD, a as f32, b as f32, e as f32);
                }
            }
            // Nur für Tests und Messläufe: Einheiten erzeugen (Art, Anzahl, Stufe)
            90 => {
                for k in 0..b {
                    let (x, z) = self.front();
                    let t = if hero(a as u8) { self.stairs[k as usize % self.stairs.len()] as usize } else { 0 };
                    let (x, z) = if t > 0 { ((t % self.n) as f32 + 0.5, (t / self.n) as f32 + 0.5) } else { (x - 1.0 + (k % 3) as f32, z + 0.5) };
                    self.add_unit(a as u8, c.max(1) as u8, x, z);
                    if let Some(u) = self.units.last_mut().filter(|_| d > 0) {
                        u.vow = 1; // wie eben durch den Spalt gekommen
                    }
                    count += 1;
                }
            }
            // Nur für Tests: eine Einheit (Art) auf ein Feld (x, z) stellen, Stufe d
            86 => {
                self.add_unit(a as u8, d.max(1) as u8, b as f32 + 0.5, c as f32 + 0.5);
                count = 1;
            }
            // Nur für Tests: Umkreis a um das Herz beanspruchen und ummauern
            85 => {
                let (c, r) = (self.n / 2, a.clamp(3, 12) as usize);
                for y in c - r - 1..=c + r + 1 {
                    for x in c - r - 1..=c + r + 1 {
                        let (t, q) = (y * self.n + x, x.abs_diff(c).max(y.abs_diff(c)));
                        if self.map[t] != HEART && self.room[t] == R_NONE && self.trap[t] == 0 {
                            if q <= r { self.set_tile(t, CLAIMED) } else if !open(self.map[t]) { self.set_tile(t, WALL) }
                        }
                    }
                }
                count = 1;
            }
            // Nur für Tests: Kraut a in jeden Trockenraum, b in jede Wirtschaft, Gewöhnung c, Rausch d
            84 => {
                for t in 0..self.map.len() {
                    match self.room[t] {
                        R_DRY => {
                            self.store[t] = (a as u16 % 10).min(crate::kraut::DRY_CAP) << 8;
                            self.jar[t] = if e > 0 { (self.store[t] >> 8) as u8 * 16 } else { 0 };
                        }
                        R_GROW if a > 9 => self.store[t] = (a as u16 / 10).min(crate::kraut::RIPE) + if e > 0 { 2 << 8 } else { 0 },
                        R_TAVERN if self.bar_store(t) => self.jar[t] = (b as u8).min(crate::kraut::JAR_CAP) * if e > 0 { 16 } else { 1 },
                        R_COMPOST if e > 0 => self.store[t] = 1 + (2 << 8),
                        _ => {}
                    }
                }
                self.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| (u.habit, u.high) = (c as f32, d as u16));
                self.objs = true;
            }
            // Nur für Tests: Gold
            91 => self.heart_gold += a as u32,
            92 => self.parts += a as f32,
            93 => {
                self.wave_no = a as u32;
                self.fame = self.fame.max(b as f32);
                // c Anführer für die Schädelsammlung
                (0..c as u16).for_each(|k| self.skulls.push(KNIGHT as u16 + k * 5 % 13 + 256 * 5 | if k % 7 == 6 { 8192 } else { 0 } | if k % 5 == 3 { 4096 } else { 0 }));
                self.objs = true;
            }
            // Nur für Tests: Einheiten vor den Lord stellen (Art, Anzahl, Stufe)
            95 => {
                let (x, z, dx, dz) = (self.units[0].x, self.units[0].z, self.units[0].dx, self.units[0].dz);
                for k in 0..b {
                    let s = k as f32 * 0.45 - (b - 1) as f32 * 0.225;
                    let (px, pz) = (x + dx * 1.4 - dz * s, z + dz * 1.4 + dx * s);
                    if !blocked(self.n, &self.map, px, pz, 0.1, true) {
                        self.add_unit(a as u8, c.max(1) as u8, px, pz);
                        count += 1;
                    }
                }
            }
            // Nur für Tests: jüngster Held wird Anführer mit a % Leben, der Lord bekommt b %
            98 => {
                if let Some(u) = self.units.iter_mut().rev().find(|u| hero(u.kind)) {
                    u.hp = u.max_hp() * a as f32 / 100.0;
                    (u.band, u.think) = (u32::MAX, 0);
                    self.bands.push(Band { no: u32::MAX, leader: u.id, size: 1, ..Default::default() });
                }
                let u = &mut self.units[0];
                u.hp = u.max_hp() * b as f32 / 100.0;
            }
            // Nur für Tests: Wunsch b und Trotz c der Kreatur a, dazu Zuneigung d zur Kreatur e
            99 => {
                if let Some(u) = self.units.iter_mut().find(|u| u.id == a as u32) {
                    (u.want, u.want_t, u.spite) = (b as u8, 130, c as f32);
                    if e > 0 {
                        u.feel(e as u32, d as i16);
                    }
                }
            }
            // Nur für Tests: Element a mit Anteil b % für alle Helden, Falle sofort fertig (100)
            89 => self.units.iter_mut().filter(|u| hero(u.kind)).for_each(|u| (u.elem, u.epow, u.ward_el, u.ward) = (a.clamp(0, 3) as u8, b as f32 / 100.0, a.clamp(0, 3) as u8, b as f32 / 100.0)),
            88 => self.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| (u.purse, u.tired, u.hunger, u.mood) = (a as u16, 10.0, b as f32, 60.0)),
            87 => (0..self.trap.len()).filter(|&t| self.trap_t[t] == UNBUILT && !crate::fallen::is_door(self.trap[t])).collect::<Vec<_>>().into_iter().for_each(|t| {
                self.finish_trap(t);
            }),
            // Nur für Tests: alles erforscht, oder a Schritte
            83 if a > 0 => {
                self.research = a as u8 - 1;
                self.study(RESEARCH_COST);
            }
            83 => self.research = RESEARCH.len() as u8,
            // Nur für Tests: Gegenstand (Platz, Stufe, Güteklasse) ins Lager
            96 => self.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| u.hunger = a as f32),
            94 => {
                let id = self.next_id;
                self.next_id += 1;
                let mut r = self.rng;
                let i = Item::make(&mut r, id, a as u8 % SLOTS as u8, b as u8, (c as u8).min(2));
                self.rng = r;
                // d: Element des Stücks
                self.stash.push(Item { since: self.tick, elem: d.clamp(0, 3) as u8, power: 80, ..i });
                count = 1;
            }
            _ => {}
        }
        count
    }

    /// Stärke des getragenen Stücks je Platz
    pub fn gear(&self, slot: usize) -> f32 {
        self.stash.iter().find(|i| i.worn && i.slot as usize == slot).map_or(0.0, |i| i.might())
    }
    pub fn dress_lord(&mut self) {
        let p = Perk::of(self.stash.iter().filter(|i| i.worn));
        Self::dress(&mut self.units[0], p);
    }
    /// Wirkung der Ausrüstung übernehmen, der Anteil der Lebenspunkte bleibt
    pub fn dress(u: &mut Unit, p: Perk) {
        let f = u.hp / u.max_hp();
        (u.perk, u.extra) = (p, p.life);
        u.hp = u.max_hp() * f;
    }
    /// Bestes Stück im Lager, das diese Kreatur brauchen kann. Wer zuerst kommt, nimmt es sich.
    pub fn wish(&self, u: &Unit) -> Option<usize> {
        if self.stash.is_empty() || u.bare > 0 {
            return None;
        }
        let own: Vec<f32> = (0..SLOTS as u8).map(|s| weakest(u.gear.iter(), s)).collect();
        let mut best: Option<(f32, usize)> = None;
        for (k, i) in self.stash.iter().enumerate() {
            let s = i.slot as usize;
            if i.worn {
                continue;
            }
            let gain = i.score() - own[s];
            if gain > 0.15 && best.is_none_or(|b| gain > b.0) {
                best = Some((gain, k));
            }
        }
        best.map(|b| b.1)
    }
    /// Kreatur nimmt Stück k, das ersetzte Stück geht ins Lager zurück
    pub fn hand_out(&mut self, u: &mut Unit, k: usize) {
        let spot = self.stash[k].at;
        let i = Item { at: 0, ..self.stash.remove(k) };
        if u.gear.iter().filter(|g| g.slot == i.slot).count() >= places(i.slot) {
            let worst = (0..u.gear.len()).filter(|&j| u.gear[j].slot == i.slot).min_by(|&p, &q| u.gear[p].score().total_cmp(&u.gear[q].score())).unwrap();
            let old = u.gear.remove(worst);
            // Das alte Stück bleibt am selben Haken
            self.stash.push(Item { since: 0, at: spot, ..old });
        }
        u.gear.push(i);
        let p = Perk::of(u.gear.iter());
        Self::dress(u, p);
    }
    /// Beutestück einlagern. Ist die Kiste voll, wird das schwächste Stück verkauft.
    pub fn take_item(&mut self, k: usize) {
        let d = self.drops.remove(k);
        self.stash.push(Item { since: self.tick, worn: false, at: 0, ..d.item });
        self.event(E_ITEM, d.x, d.z, (d.item.rarity as u32 * 256 + d.item.slot as u32 * 16 + d.item.tier as u32) as f32);
        if self.stash.len() > STASH {
            let weak = (0..self.stash.len()).filter(|&j| !self.stash[j].worn).min_by(|&p, &q| self.stash[p].score().total_cmp(&self.stash[q].score()));
            if let Some(j) = weak {
                let gold = self.stash.remove(j).price();
                self.income(gold);
            }
        }
    }
    pub fn add_fame(&mut self, why: u8, delta: f32) {
        let new = (self.fame + delta).clamp(0.0, 100.0);
        let real = new - self.fame;
        self.fame = new;
        if real == 0.0 {
            return;
        }
        // Gleiche Gründe innerhalb von zwei Minuten zusammenfassen
        if let Some(r) = self.rumours.iter_mut().find(|r| r.why == why && self.tick - r.tick < 2400) {
            r.delta += real;
            return;
        }
        self.rumours.push(Rumour { why, delta: real, tick: self.tick });
        if self.rumours.len() > 6 {
            self.rumours.remove(0);
        }
    }
    pub fn cells_free(&self, us: &[Unit]) -> bool {
        // Zwei Felder je Gefangenem
        self.room_tiles[R_PRISON as usize] / 2 > us.iter().filter(|u| matches!(u.task, ai::T_DOWN | ai::T_JAIL | ai::T_BOUND) && hero(u.kind) && u.hp > 0.0).count() as u32
    }

    /// Einnahme direkt in die Lager, Überschuss ins Herz.
    pub fn income(&mut self, amount: u32) {
        let mut rest = amount;
        for t in 0..self.store.len() {
            if rest == 0 {
                break;
            }
            if self.room[t] == R_TREASURY {
                let k = rest.min(self.store_cap(t).saturating_sub(self.store[t] as u32));
                self.store[t] += k as u16;
                rest -= k;
            }
        }
        self.heart_gold += rest;
        self.objs = true;
    }

    /// Wegfelder, Räume, Licht und betroffene Chunks nach Änderungen neu berechnen.
    /// Neue Netze sammeln sich in `meshes`, bis der nächste Tick beginnt.
    pub fn refresh(&mut self, par: bool) {
        if !self.changed {
            if std::mem::take(&mut self.paths_old) {
                let wary = self.wary();
                hero_field(self.n, &self.map, false, &wary, &mut self.hh);
            }
            return;
        }
        self.changed = false;
        self.paths_old = false;
        let wary = self.wary();
        self.compute_rooms();
        let n = self.n;
        let map = &self.map;
        let mut jobs = vec![(0, std::mem::take(&mut self.dh)), (1, std::mem::take(&mut self.dig)), (2, std::mem::take(&mut self.hh))];
        each_mut(par, 1, &mut jobs, |_, (k, f)| if *k == 0 { heart_field(n, map, None, f) } else { hero_field(n, map, *k == 1, &wary, f) });
        self.hh = jobs.pop().unwrap().1;
        self.dig = jobs.pop().unwrap().1;
        self.dh = jobs.pop().unwrap().1;
        self.stale = true;
    }

    /// Nach Änderungen einmal je Tick aufrufen.
    pub fn draw(&mut self, par: bool) {
        if !self.fancy {
            return;
        }
        if std::mem::take(&mut self.stale) {
            self.paint(par);
            self.veins_old = true;
        }
        if self.rising && self.tick % 2 == 0 {
            self.raise(par);
        }
        // Adern wachsen gemächlich nach, höchstens zweimal je Sekunde
        if self.veins_old && self.tick % 10 == 0 {
            self.grow_veins();
        }
        if self.tick % 2 == 0 {
            self.sense();
        }
        if self.tick % 8 == 0 {
            self.tend_lamps(par);
        }
    }

    /// Wo Helden auf Adern treten, läuft der Reiz bis ins Herz
    fn sense(&mut self) {
        let n = self.n;
        let mut want = vec![0u8; n * n];
        for u in self.units.iter().filter(|u| u.threat()) {
            let t = u.at(n);
            if self.map[t] == CLAIMED || gate(self.map[t]) {
                self.veins.trace(n, &self.map, t, &mut want);
            }
        }
        for (v, w) in self.trace.iter_mut().zip(&want) {
            let new = if *w > 0 { v.saturating_add(40) } else { v.saturating_sub(14) };
            self.trace_new |= new != *v;
            *v = new;
        }
    }

    /// Fackeln in Gängen brennen herunter, wenn lange niemand vorbeikommt, und flammen auf, sobald sich etwas nähert.
    fn tend_lamps(&mut self, par: bool) {
        const BIN: usize = 3;
        const BURN: u32 = 20 * 22;
        let n = self.n;
        let k = n / BIN + 1;
        let mut busy = vec![false; k * k];
        for u in self.units.iter().filter(|u| u.hp > 0.0 && !u.held && (u.kind != LORD || matches!(self.lord.state, EGO | RETURN))) {
            let (x, z) = (u.x as usize / BIN, u.z as usize / BIN);
            for b in z.saturating_sub(1)..=(z + 1).min(k - 1) {
                for a in x.saturating_sub(1)..=(x + 1).min(k - 1) {
                    busy[b * k + a] = true;
                }
            }
        }
        let mut turned = vec![];
        for l in self.lamps.iter_mut().filter(|l| l.kind == licht::TORCH && l.p > 0.0) {
            // Nur in Gängen und leeren Sälen, Räume bleiben beleuchtet
            let t = (l.z + l.dz * 0.4) as usize * n + (l.x + l.dx * 0.4) as usize;
            if self.room[t] != R_NONE {
                continue;
            }
            let e = self.embers.entry((l.x.to_bits(), l.z.to_bits())).or_insert((4, self.tick));
            let near = busy[l.z as usize / BIN * k + l.x as usize / BIN];
            if near {
                e.1 = self.tick;
            }
            // Wenige Lampen je Durchgang, jede kostet neue Lichtblöcke
            if turned.len() >= 6 {
                continue;
            }
            let want = if near { (e.0 + 2).min(4) } else if self.tick.saturating_sub(e.1) > BURN + (4 - e.0 as u32) * 60 { e.0.saturating_sub(1) } else { e.0 };
            if want != e.0 {
                e.0 = want;
                l.lv = want;
                turned.push((l.x, l.z));
            }
        }
        if turned.is_empty() {
            return;
        }
        self.lights = licht::lights(n, &self.map, &self.room, &self.lamps);
        let per = n / CHUNK;
        let mut lit = vec![false; per * per];
        for (x, z) in turned {
            spread(&mut lit, per, x, z, 7.5);
        }
        self.trim_lamps();
        self.relight(&lit, par);
    }
    fn trim_lamps(&mut self) {
        self.glim = self.lamps.iter().map(|l| (l.power() * 200.0) as u8).collect();
        self.glim_new = true;
    }

    /// Decken wandern auf ihre neue Höhe zu, statt zu springen
    fn raise(&mut self, par: bool) {
        const STEP: f32 = 0.05;
        let (n, per) = (self.n, self.n / CHUNK);
        let mut upper = vec![false; per * per];
        self.rising = false;
        for t in n..n * n - n {
            let (now, goal) = (&mut self.tops[t], &self.goal[t]);
            if now.h == goal.h {
                continue;
            }
            for (a, b) in now.h.iter_mut().zip(goal.h) {
                *a = if (*a - b).abs() <= STEP { b } else { *a + STEP * (b - *a).signum() };
            }
            self.rising |= now.h != goal.h;
            for (x, y) in [(t % n - 1, t / n), (t % n + 1, t / n), (t % n, t / n - 1), (t % n, t / n + 1)] {
                upper[y.min(n - 1) / CHUNK * per + x.min(n - 1) / CHUNK] = true;
            }
        }
        // Netze aus demselben Tick ersetzen
        self.meshes.retain(|m| m.chunk < mesh::UPPER || !upper[(m.chunk - mesh::UPPER) as usize]);
        let old = self.meshes.len();
        self.meshes.extend((0..per * per).filter(|&c| upper[c]).map(|c| Mesh { chunk: c as u32 + mesh::UPPER, verts: vec![] }));
        let (map, tops) = (&self.map, &self.tops);
        each_mut(par, 1, &mut self.meshes[old..], |_, m| mesh::build_top(n, map, tops, m));
        self.measure();
    }
    fn measure(&mut self) {
        for (h, t) in self.high.iter_mut().zip(&self.tops) {
            *h = (t.h.iter().fold(9.0f32, |a, &b| a.min(b)) * 50.0).min(255.0) as u8;
        }
        self.high_new = true;
    }

    fn grow_veins(&mut self) {
        // Unter Möbeln und Fallen werden Adern dünn, sonst wachsen sie hindurch
        let busy: Vec<bool> = (0..self.n * self.n).map(|t| self.trap[t] > 0 || self.furniture(t).is_some()).collect();
        self.veins = adern::build(self.n, &self.map, &self.dh, &busy);
        (self.veins_new, self.veins_old) = (true, false);
    }

    /// Alles rein Optische: Decken, Lampen, Lichtkarte, Netze. Beeinflusst die Simulation nicht.
    fn paint(&mut self, par: bool) {
        let n = self.n;
        let per = n / CHUNK;
        let tops = halle::compute(n, &self.map, &self.room, &self.room_id, &self.rooms);
        let mut lamps = licht::place(n, &self.map, &self.room, &tops);
        for l in lamps.iter_mut().filter(|l| l.kind == licht::TORCH) {
            if let Some(e) = self.embers.get(&(l.x.to_bits(), l.z.to_bits())) {
                l.lv = e.0;
            }
        }
        let lights = licht::lights(n, &self.map, &self.room, &lamps);
        let mut upper = vec![false; per * per];
        let mut lit = vec![self.lights.is_empty(); per * per];
        let mark = |v: &mut [bool], x: f32, z: f32, r: f32| spread(v, per, x, z, r);
        for t in 0..n * n {
            let (x, z) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5);
            let shut = |k: u8| !open(k) || door(k);
            let turned = shut(self.map[t]) != shut(self.shown[t]);
            if self.goal.is_empty() || tops[t] != self.goal[t] || self.map[t] != self.shown[t] {
                mark(&mut upper, x, z, 1.0);
            }
            if turned {
                // So weit, wie eine Lampe hinter diesem Feld noch reicht
                let far = lights.iter().chain(&self.lights).map(|l| l.r + 1.2 - ((l.x - x).powi(2) + (l.z - z).powi(2)).sqrt()).fold(1.5, f32::max);
                mark(&mut lit, x, z, far);
            }
        }
        // Lampen, die dazukamen oder verschwanden
        let key = |l: &Light| [l.x, l.y, l.z, l.c[0], l.c[1], l.r].map(f32::to_bits);
        for (a, b) in [(&lights, &self.lights), (&self.lights, &lights)] {
            let known: std::collections::HashSet<_> = b.iter().map(key).collect();
            for l in a.iter().filter(|l| !known.contains(&key(l))) {
                mark(&mut lit, l.x, l.z, l.r + 1.0);
            }
        }
        if self.goal.is_empty() {
            self.tops.clone_from(&tops);
        } else {
            for t in 0..n * n {
                let fresh = !open(self.shown[t]) || door(self.shown[t]) != door(self.map[t]);
                (self.tops[t].look, self.tops[t].wide) = (tops[t].look, tops[t].wide);
                if fresh || !open(self.map[t]) {
                    // Frisch gegraben: niedrig beginnen, dann hebt sich die Decke
                    self.tops[t].h = if door(self.map[t]) || !open(self.map[t]) { tops[t].h } else { [mesh::WALL_H; 9] };
                }
            }
            self.rising = true;
        }
        self.shown.copy_from_slice(&self.map);
        (self.goal, self.lamps, self.lights) = (tops, lamps, lights);
        self.trim_lamps();
        self.measure();

        let old = self.meshes.len();
        for (c, d) in self.dirty.iter_mut().enumerate() {
            if std::mem::take(d) {
                self.meshes.push(Mesh { chunk: c as u32, verts: vec![] });
            }
            if upper[c] {
                self.meshes.push(Mesh { chunk: c as u32 + mesh::UPPER, verts: vec![] });
            }
        }
        let (map, room, tops) = (&self.map, &self.room, &self.tops);
        each_mut(par, 1, &mut self.meshes[old..], |_, m| if m.chunk >= mesh::UPPER { mesh::build_top(n, map, tops, m) } else { mesh::build(n, map, room, m) });
        self.relight(&lit, par);
    }

    /// Lichtkarte der markierten Chunks neu rechnen, danach das indirekte Licht
    fn relight(&mut self, lit: &[bool], par: bool) {
        let n = self.n;
        let per = n / CHUNK;
        self.blocks.retain(|b| !lit[b.chunk as usize]);
        let (map, lights) = (&self.map, &self.lights);
        let old = self.blocks.len();
        self.blocks.extend((0..per * per).filter(|&c| lit[c]).map(|c| Block { chunk: c as u32, ..Default::default() }));
        each_mut(par, 1, &mut self.blocks[old..], |_, b| licht::bake(n, map, lights, b));
        if self.blocks.len() == old {
            return;
        }
        // Indirektes Licht: Mittel je Feld verteilt sich über offene Nachbarn
        for b in &self.blocks[old..] {
            let (cx, cz) = (b.chunk as usize % per * CHUNK, b.chunk as usize / per * CHUNK);
            for (i, m) in b.mean.iter().enumerate() {
                for k in 0..3 {
                    self.glow[k][(cz + i / CHUNK) * n + cx + i % CHUNK] = m[k];
                }
            }
        }
        for k in 0..3 {
            let (mut a, mut b) = (self.glow[k].clone(), vec![0.0; n * n]);
            for _ in 0..8 {
                mesh::diffuse(n, &a, &mut b, &self.map);
                std::mem::swap(&mut a, &mut b);
            }
            for i in n..n * n - n {
                let v = if open(self.map[i]) { a[i] } else { a[i - 1].max(a[i + 1]).max(a[i - n]).max(a[i + n]) * 0.7 };
                self.amb_out[i * 4 + k] = ((v / licht::PEAK).min(1.0).sqrt() * 255.0) as u8;
            }
        }
    }

    /// Markierte Felder, zu denen kein Arbeiter gelangen kann, auch nicht über andere Markierungen.
    pub fn unreachable(&self) -> Vec<usize> {
        let n = self.n;
        let near = |t: usize| [t - 1, t + 1, t - n, t + n];
        let marked: Vec<usize> = (n..n * n - n).filter(|&t| self.mark[t] != 0).collect();
        if marked.is_empty() {
            return marked;
        }
        let mut ok = vec![false; n * n];
        let mut stack: Vec<usize> = marked.iter().copied().filter(|&t| self.dh[t] != FAR || near(t).iter().any(|&j| self.dh[j] != FAR)).collect();
        stack.iter().for_each(|&t| ok[t] = true);
        while let Some(t) = stack.pop() {
            if self.mark[t] != MARK_DIG && !walk(self.map[t]) {
                continue;
            }
            for j in near(t) {
                // Nach dem Graben geht es über Markierungen und offene Felder weiter
                if !ok[j] && (self.mark[j] == MARK_DIG || walk(self.map[j])) {
                    ok[j] = true;
                    stack.push(j);
                } else if !ok[j] && self.mark[j] != 0 {
                    ok[j] = true;
                }
            }
        }
        marked.into_iter().filter(|&t| !ok[t]).collect()
    }

    /// Markierungen und Grabfortschritt für die Anzeige. Liefert die Zahl unerreichbarer Markierungen.
    pub fn overlay(&mut self) -> usize {
        for i in 0..self.n * self.n {
            let t = self.map[i];
            let full = tile_hp(t).max(1);
            let p = if gate(t) { (full - self.hp[i].min(full)) as u32 * 255 / full as u32 } else if open(t) { self.work[i] as u32 * 255 / 100 } else { (full.saturating_sub(self.hp[i]) as u32) * 255 / full as u32 };
            // Rot: geschlossen (für Schatten in Ecken), Blau: Markierung, Alpha: Fortschritt
            self.tiles_out[i * 4] = if open(t) { 0 } else { 255 };
            self.tiles_out[i * 4 + 1] = 0;
            self.tiles_out[i * 4 + 2] = self.mark[i];
            self.tiles_out[i * 4 + 3] = if self.room[i] != R_NONE { 0 } else { p.min(255) as u8 };
        }
        let lost = self.unreachable();
        for &t in &lost {
            self.tiles_out[t * 4 + 1] = 255;
        }
        lost.len()
    }

    /// Anzeige einschalten und alles einmal vollständig aufbauen.
    pub fn show(&mut self, par: bool) {
        self.fancy = true;
        self.dirty.fill(true);
        self.shown.fill(255);
        self.lights.clear();
        self.goal.clear();
        self.stale = false;
        self.paint(par);
        self.grow_veins();
    }

    fn compute_rooms(&mut self) {
        let n = self.n;
        self.room_id.fill(u16::MAX);
        self.rooms.clear();
        self.room_tiles = [0; ROOMS];
        self.claimed = self.map.iter().filter(|&&t| t == CLAIMED).count() as u32;
        let mut stack = vec![];
        for i in n..n * n - n {
            let kind = self.room[i];
            if kind == R_NONE || self.room_id[i] != u16::MAX {
                continue;
            }
            let id = self.rooms.len() as u16;
            let (mut tiles, mut inner, mut walls, mut doors, mut open) = (0u32, 0u32, 0u32, 0u32, 0u32);
            stack.push(i);
            self.room_id[i] = id;
            while let Some(t) = stack.pop() {
                tiles += 1;
                for j in [t - 1, t + 1, t - n, t + n] {
                    if self.room[j] == kind {
                        inner += 1;
                        if self.room_id[j] == u16::MAX {
                            self.room_id[j] = id;
                            stack.push(j);
                        }
                    } else if self.map[j] == WALL {
                        walls += 1;
                    } else if door(self.map[j]) {
                        doors += 1;
                    } else if walk(self.map[j]) {
                        open += 1;
                    }
                }
            }
            let edge = (tiles * 4 - inner).max(1);
            let eff = 0.5 + 0.25 * tiles.min(25) as f32 / 25.0 + 0.35 * inner as f32 / (tiles * 4) as f32 + 0.15 * walls as f32 / edge as f32;
            // Türen halten Lärm und Zugluft draußen, am besten, wenn jeder Zugang eine hat
            let shut = if doors > 0 { DOOR_BASE + DOOR_FULL * doors as f32 / (doors + open) as f32 } else { 0.0 };
            self.rooms.push(Room { kind, tiles, eff: eff + shut, shut, open });
            self.room_tiles[kind as usize] += tiles;
        }
        self.name_rooms();
        self.furnish_bars();
        self.gold_cap = HEART_CAP + (0..n * n).filter(|&t| self.room[t] == R_TREASURY).map(|t| self.store_cap(t)).sum::<u32>();
    }

    /// Jeder Raum behält seinen Namen, solange ein Feld davon steht. Wachsen zwei zusammen, bleibt der erste.
    fn name_rooms(&mut self) {
        let mut own = vec![0u16; self.rooms.len()];
        let taken = |own: &[u16], k: u16| own.contains(&k);
        for t in 0..self.names.len() {
            let (id, k) = (self.room_id[t] as usize, self.names[t]);
            if id < own.len() && own[id] == 0 && k > 0 && (k - 1) / 1024 == self.room[t] as u16 && !taken(&own, k) {
                own[id] = k;
            }
        }
        for id in 0..own.len() {
            if own[id] == 0 {
                let base = self.rooms[id].kind as u16 * 1024 + 1;
                own[id] = (base..base + 1000).find(|&k| !taken(&own, k)).unwrap_or(base);
                if let Some(t) = self.room_id.iter().position(|&r| r as usize == id) {
                    self.event(E_ROOM, (t % self.n) as f32 + 0.5, (t / self.n) as f32 + 0.5, own[id] as f32);
                }
            }
        }
        for t in 0..self.names.len() {
            self.names[t] = own.get(self.room_id[t] as usize).copied().unwrap_or(0);
        }
    }

    fn io(&mut self, a: &mut Ar) {
        let mut n = self.n as u32;
        n.io(a);
        io_fields!(a, self; seed rng tick map hp mark work room store trap trap_t parts loose jar to_bar buzz portal stairs heart_hp heart_gold units next_id shots corpses
            lord wave_no wave_in bands tale names wave_at payday research research_pts
            fame rumours stash drops difficulty adaptive adapt alarm quiet over stats
            trophies nemeses nemesis forge_off forge_tier forge_slot forge grudges banner known told hand slap_t finale feed seen peak skulls);
    }
    pub fn save(&mut self) -> Vec<u8> {
        // Namen neuer Räume gehören zum Stand
        self.refresh(false);
        let mut a = Ar::writer();
        self.io(&mut a);
        a.finish()
    }
    pub fn load(buf: Vec<u8>, par: bool) -> Option<World> {
        let mut a = Ar::reader(buf)?;
        let mut n = 0u32;
        let start = a.buf.get(8..12)?;
        n = u32::from_le_bytes(start.try_into().ok()?).max(n);
        if !matches!(n, 64 | 96 | 128) {
            return None;
        }
        let mut w = World::empty(n as usize);
        w.io(&mut a);
        if !a.ok || !a.at_end() || !w.valid() {
            return None;
        }
        let lord = Perk::of(w.stash.iter().filter(|i| i.worn));
        for u in w.units.iter_mut().filter(|u| !hero(u.kind)) {
            u.perk = if u.kind == LORD { lord } else { Perk::of(u.gear.iter()) };
        }
        w.refresh(par);
        Some(w)
    }
    fn valid(&self) -> bool {
        let (n, z) = (self.n, self.n * self.n);
        let inside = |x: f32, y: f32| x >= 1.0 && y >= 1.0 && x < n as f32 - 1.0 && y < n as f32 - 1.0;
        let t = |t: u16| (t as usize) < z - n && t as usize >= n;
        [self.hp.len(), self.store.len(), self.loose.len(), self.trap_t.len(), self.trap.len(), self.known.len(), self.jar.len(), self.names.len()].iter().all(|&l| l == z)
            && [&self.map, &self.mark, &self.work, &self.room].iter().all(|v| v.len() == z)
            && self.map.iter().all(|&k| k <= LAST_TILE)
            && self.names.iter().all(|&k| k as usize <= ROOMS * 1024)
            && self.bands.iter().all(|b| b.rear.iter().all(|&e| (KNIGHT..=LAST_HERO).contains(&(e as u8)) && (1..=MAX_LEVEL).contains(&((e >> 8) as u8)) && e >> 16 <= 2) && (b.rear.is_empty() || t(b.at)))
            && self.trap.iter().all(|&r| (r as usize) < TRAPS)
            && self.room.iter().all(|&r| (r as usize) < ROOMS)
            && (0..z).all(|i| (i % n > 0 && i % n < n - 1 && i >= n && i < z - n) || self.map[i] == ROCK)
            && (self.banner == 0 || t(self.banner))
            && t(self.portal) && t(self.wave_at) && !self.stairs.is_empty() && self.stairs.iter().all(|&s| t(s))
            && self.research as usize <= RESEARCH.len()
            && self.units.first().is_some_and(|u| u.kind == LORD)
            && self.units.windows(2).all(|p| p[0].id < p[1].id)
            && self.units.iter().all(|u| inside(u.x, u.z) && (u.kind <= LAST_OWN || (KNIGHT..=LAST_HERO).contains(&u.kind)) && u.task <= ai::T_LAST && u.path.iter().all(|&p| t(p)) && (u.tile as usize) < z && (u.bed as usize) < z && (u.evac_at as usize) < z)
            && self.shots.iter().all(|s| inside(s.x, s.z))
            && self.corpses.iter().all(|s| inside(s.x, s.z))
            && self.drops.iter().all(|s| inside(s.x, s.z) && (s.kind != G_ITEM || s.item.valid()) && s.kind <= G_MUG)
            && self.stash.iter().all(|i| i.valid())
            && self.hand.len() <= HAND && self.hand.iter().all(|g| g.drop.kind <= G_MUG && (g.unit > 0 || g.drop.kind != G_ITEM || g.drop.item.valid()))
            && (self.finale.style as usize) < crate::finale::STYLES
            && self.units.iter().all(|u| u.nature.0 <= crate::gemuet::TRAITS && u.nature.1 <= crate::gemuet::TRAITS && u.want <= crate::gemuet::W_KRAUT)
            && self.units.iter().all(|u| u.elem < 4 && u.ward_el < 4 && u.order <= 3 && u.mug <= 3 && u.act <= kampf::C_LAST && (u.mv as usize) < kampf::MOVES.len() && u.gear.iter().all(|i| i.valid()) && u.pack.iter().all(|d| d.kind <= G_MUG && (d.kind != G_ITEM || d.item.valid())))
            && self.stash.iter().all(|i| (i.at as usize) < z)
            && self.forge_tier <= 5 && (self.forge_slot as usize) < SLOTS
            && (self.difficulty as usize) < 5 && self.skulls.iter().all(|&k| (KNIGHT..=LAST_HERO).contains(&(k as u8)))
            && self.grudges.iter().all(|g| (KNIGHT..=LAST_HERO).contains(&g.kind) && g.level <= MAX_LEVEL)
    }

    pub fn hash(&mut self) -> u64 {
        self.save().iter().fold(0xcbf2_9ce4_8422_2325u64, |h, &b| (h ^ b as u64).wrapping_mul(0x100_0000_01b3))
    }
}
