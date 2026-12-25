//! Feste Tabellen: Felder, Einheiten, Räume, Forschung. Balancing passiert hier.

// Feldtypen. Alles ab FLOOR ist offen.
pub const ROCK: u8 = 0;
pub const EARTH: u8 = 1;
pub const GOLD: u8 = 2;
pub const GEM: u8 = 3;
pub const WALL: u8 = 4;
pub const FLOOR: u8 = 5;
pub const CLAIMED: u8 = 6;
pub const WATER: u8 = 7;
pub const LAVA: u8 = 8;
pub const HEART: u8 = 9;
pub const PORTAL: u8 = 10;
pub const STAIRS: u8 = 11;
pub const DOOR: u8 = 12;
pub const IRON: u8 = 13;
/// Barrikaden: Helden müssen sie einschlagen, eigene Leute klettern darüber, Schüsse und Blicke gehen darüber hinweg
pub const FENCE: u8 = 14;
pub const PALISADE: u8 = 15;
/// Abgeschlossene Türen: Auch eigene Leute kommen nicht durch
pub const DOOR_SHUT: u8 = 16;
pub const IRON_SHUT: u8 = 17;
pub const LAST_TILE: u8 = IRON_SHUT;

#[inline]
pub fn open(t: u8) -> bool {
    t >= FLOOR
}
#[inline]
pub fn walk(t: u8) -> bool {
    matches!(t, FLOOR | CLAIMED | WATER | STAIRS | DOOR | IRON | FENCE | PALISADE)
}
/// Türen lassen eigene Leute durch, Helden müssen sie einschlagen
#[inline]
pub fn door(t: u8) -> bool {
    matches!(t, DOOR | IRON | DOOR_SHUT | IRON_SHUT)
}
#[inline]
pub fn fence(t: u8) -> bool {
    matches!(t, FENCE | PALISADE)
}
/// Tür oder Barrikade: hält Helden auf
#[inline]
pub fn gate(t: u8) -> bool {
    t >= DOOR
}
#[inline]
pub fn diggable(t: u8) -> bool {
    matches!(t, EARTH | GOLD | GEM | WALL)
}

pub const MARK_DIG: u8 = 1;
pub const MARK_FILL: u8 = 2;

/// Widerstand beim Graben je Feldtyp
pub fn tile_hp(t: u8) -> u16 {
    match t {
        EARTH => 200,
        GOLD => 300,
        GEM => 2000,
        WALL => 1000,
        DOOR | DOOR_SHUT => 500,
        IRON | IRON_SHUT => 1500,
        FENCE => 420,
        PALISADE => 1400,
        _ => 0,
    }
}
pub const FILL_COST: u32 = 6;
pub const CARRY: u16 = 200;
/// Wühler zu Beginn. So viele kosten danach noch den Grundpreis.
pub const CREW: u32 = 20;
pub const HEART_CAP: u32 = 1500;
pub const HEART_HP: f32 = 2500.0;
/// Jede wievielte Heldengruppe führt ein Erzfeind an
pub const NEMESIS_EVERY: u32 = 7;
pub const STORE_CAP: f32 = 250.0;

// Räume
pub const R_NONE: u8 = 0;
pub const R_TREASURY: u8 = 1;
pub const R_LAIR: u8 = 2;
pub const R_FARM: u8 = 3;
pub const R_TRAIN: u8 = 4;
pub const R_LIBRARY: u8 = 5;
pub const R_PRISON: u8 = 6;
/// Macht aus Gefangenen und eigenen Leuten Heldenfleisch
pub const R_BUTCHER: u8 = 7;
/// Ausrüstung und Bauteile
pub const R_SMITH: u8 = 8;
pub const R_ARMORY: u8 = 9;
pub const R_PANTRY: u8 = 10;
pub const R_TAVERN: u8 = 11;
pub const R_TORTURE: u8 = 13;
/// Hier wächst Kraut, dort trocknet es (kraut.rs)
pub const R_GROW: u8 = 14;
pub const R_DRY: u8 = 15;
/// Aus Leichen wird Dünger (kompost.rs)
pub const R_COMPOST: u8 = 16;
pub const ROOMS: usize = 17;
pub const ROOM_COST: [u32; ROOMS] = [0, 25, 40, 50, 75, 50, 70, 65, 95, 35, 35, 60, 110, 95, 85, 55, 45];
/// Nummer 12 war die Alchemie und bleibt frei
pub const fn is_room(r: i32) -> bool {
    r > 0 && r < ROOMS as i32 && r != 12
}
/// Anteil des Preises, den ein Verkauf zurückgibt
pub const REFUND: f32 = 0.75;

// Einheiten. Ab 16 sind es Helden.
pub const LORD: u8 = 0;
pub const WORKER: u8 = 1;
pub const SCHRAT: u8 = 2;
pub const MORCHLING: u8 = 3;
/// Kommt nur, wenn ein Schlafplatz an Lava liegt. Flammen schaden allen Helden neben ihm.
pub const DAEMON: u8 = 4;
/// Dunkles Gegenstück zum Priester, forscht
pub const HEXER: u8 = 5;
pub const ROSTKNECHT: u8 = 6;
pub const ZELLENGEIST: u8 = 7;
/// Kämpft mit der Peitsche, foltert Gefangene und legt sich zum Spaß auch selbst auf die Bank
pub const DOMINA: u8 = 8;
/// Schläger mit Blutrausch, hört jeden Kampf
pub const ORK: u8 = 9;
/// Dunkles Gegenstück zur Hexenmeisterin: verflucht aus der Ferne, braut
pub const HEXE: u8 = 10;
/// Verbreitet Furcht, lebt von Träumen
pub const NACHTMAHR: u8 = 11;
/// Dunkles Gegenstück zum Langfinger
pub const SCHURKE: u8 = 12;
/// Dunkles Gegenstück zum Ritter
pub const DUNKELRITTER: u8 = 13;
pub const LAST_OWN: u8 = DUNKELRITTER;
pub const KNIGHT: u8 = 16;
pub const ARCHER: u8 = 17;
pub const THIEF: u8 = 18;
pub const HEALER: u8 = 19;
pub const DIGGER: u8 = 20;
pub const MAGE: u8 = 21;
pub const PALADIN: u8 = 22;
pub const SOLDIER: u8 = 23;
pub const RITTER: u8 = 24;
pub const PRIEST: u8 = 25;
pub const ANGEL: u8 = 26;
pub const ARCHANGEL: u8 = 27;
/// Stärke zwischen Engel und Erzengel, greift an wie der Nachtmahr
pub const UNICORN: u8 = 28;
pub const LAST_HERO: u8 = UNICORN;

#[inline]
pub fn hero(k: u8) -> bool {
    k >= 16
}
#[inline]
pub fn creature(k: u8) -> bool {
    k > WORKER && k < 16
}

pub struct UnitDef {
    pub hp: f32,
    pub dmg: f32,
    /// Ticks zwischen zwei Angriffen
    pub cd: u16,
    pub range: f32,
    pub speed: f32,
    pub sight: f32,
    pub wage: u32,
    pub radius: f32,
}
const fn d(hp: f32, dmg: f32, cd: u16, range: f32, speed: f32, sight: f32, wage: u32, radius: f32) -> UnitDef {
    UnitDef { hp, dmg, cd, range, speed, sight, wage, radius }
}
static DEFS: [UnitDef; 27] = [
    d(200.0, 18.0, 13, 0.72, 0.088, 0.0, 0, 0.091),   // Lord
    d(40.0, 4.0, 20, 0.30, 0.115, 0.0, 0, 0.061),      // Wühler
    d(130.0, 11.0, 24, 0.37, 0.075, 9.0, 18, 0.091),   // Grottenschrat
    d(75.0, 9.0, 30, 4.5, 0.06, 9.0, 14, 0.076),       // Morchling
    d(225.0, 16.0, 28, 0.44, 0.078, 10.0, 38, 0.1),    // Dämon
    d(72.0, 15.0, 36, 5.0, 0.064, 9.0, 28, 0.068),    // Hexer
    d(190.0, 13.0, 34, 0.40, 0.055, 8.0, 24, 0.099),  // Rostknecht
    d(80.0, 10.0, 18, 0.34, 0.1, 10.0, 22, 0.068),    // Zellengeist
    d(135.0, 12.0, 24, 0.42, 0.078, 9.0, 26, 0.076),   // Domina
    d(160.0, 14.0, 26, 0.42, 0.08, 10.0, 24, 0.091),   // Ork
    d(65.0, 11.0, 34, 5.0, 0.07, 9.0, 24, 0.068),     // Hexe
    d(115.0, 13.0, 18, 0.40, 0.125, 11.0, 28, 0.091), // Nachtmahr
    d(85.0, 11.0, 16, 0.34, 0.118, 10.0, 20, 0.065),  // Schurke
    d(200.0, 15.0, 26, 0.42, 0.066, 8.0, 34, 0.088),  // Dunkler Ritter
    d(100.0, 9.0, 22, 0.37, 0.07, 6.0, 0, 0.076),       // Landsknecht
    d(60.0, 8.0, 28, 4.5, 0.075, 7.0, 0, 0.068),      // Wilderer
    d(50.0, 5.0, 16, 0.30, 0.115, 3.0, 0, 0.065),     // Langfinger
    d(65.0, 4.0, 30, 3.5, 0.068, 5.0, 0, 0.068),      // Feldscherin
    d(120.0, 10.0, 26, 0.38, 0.06, 5.0, 0, 0.076),     // Stollenbrecher
    d(60.0, 17.0, 44, 5.0, 0.06, 7.5, 0, 0.068),      // Hexenmeisterin
    d(240.0, 17.0, 28, 0.44, 0.055, 6.0, 0, 0.091),    // Paladin
    d(90.0, 8.0, 22, 0.44, 0.072, 6.5, 0, 0.072),      // Soldat
    d(190.0, 15.0, 26, 0.42, 0.064, 7.0, 0, 0.088),    // Ritter
    d(75.0, 9.0, 34, 4.0, 0.064, 6.0, 0, 0.068),       // Priester
    d(170.0, 16.0, 22, 0.42, 0.095, 8.0, 0, 0.080),    // Engel
    d(430.0, 24.0, 32, 0.52, 0.075, 8.0, 0, 0.105),    // Erzengel
    d(290.0, 19.0, 22, 0.44, 0.115, 8.0, 0, 0.1),      // Einhorn
];
pub fn def(k: u8) -> &'static UnitDef {
    match k {
        0..=LAST_OWN => &DEFS[k as usize],
        KNIGHT..=LAST_HERO => &DEFS[(k - KNIGHT) as usize + 14],
        _ => &DEFS[14],
    }
}
#[inline]
pub fn level_factor(level: u8) -> f32 {
    1.0 + 0.15 * (level.max(1) - 1) as f32
}
pub fn exp_need(level: u8) -> f32 {
    80.0 + 60.0 * level as f32
}
pub const MAX_LEVEL: u8 = 10;

/// Lockräume: Kreatur, Raum, Felder je Kreatur. Der Dämon braucht statt eines Raums Lava am Schlafplatz (`World::lured`).
pub const LURE: [(u8, u8, u32); 20] = [
    (MORCHLING, R_COMPOST, 8),
    (MORCHLING, R_GROW, 7), (HEXE, R_DRY, 8),
    (DOMINA, R_TORTURE, 6), (ROSTKNECHT, R_SMITH, 5), (SCHRAT, R_TAVERN, 6), (MORCHLING, R_PANTRY, 9), (DUNKELRITTER, R_ARMORY, 8),
    (ZELLENGEIST, R_PRISON, 6), (SCHRAT, R_TREASURY, 5), (MORCHLING, R_FARM, 5), (DUNKELRITTER, R_SMITH, 10), (HEXER, R_LIBRARY, 5),
    (ORK, R_ARMORY, 6), (ORK, R_TRAIN, 6), (HEXE, R_LIBRARY, 8), (NACHTMAHR, R_LAIR, 14), (NACHTMAHR, R_TORTURE, 12), (SCHURKE, R_TREASURY, 10), (SCHURKE, R_TAVERN, 9),
];
/// So viele Nester an Lava braucht ein Dämon
pub const LAVA_BEDS: u32 = 2;

// Forschung: schaltet erst alle Räume frei, dann alle Fallen und Türen. Gegenstück: STUFEN in web/protokoll.js
/// Räume nach Nummer, Fallen mit 100 dazu
pub const RESEARCH: [u8; 21] = [
    R_PANTRY, R_TAVERN, R_GROW, R_DRY, R_PRISON, R_SMITH, R_ARMORY, R_COMPOST, R_BUTCHER, R_TORTURE,
    100 + TR_DOOR, 100 + TR_SPIKE, 100 + TR_FENCE, 100 + TR_GLUE, 100 + TR_FIRE, 100 + TR_IRON, 100 + TR_ICE, 100 + TR_BALL, 100 + TR_PALISADE, 100 + TR_BOLT, 100 + TR_CANNON,
];
/// Aufwand je Schritt. Ein bis zwei Hexer brauchen für die zehn Räume rund zehn Minuten.
pub const RESEARCH_COST: f32 = 38.0;

pub const PAYDAY: u32 = 20 * 240;
pub const RESPAWN: u16 = 20 * 30;

// Ereignisse für Meldungen, Töne und Effekte
pub const E_DUG: u8 = 1;
pub const E_FILLED: u8 = 2;
pub const E_HIT: u8 = 3;
pub const E_DEATH: u8 = 4;
pub const E_ARRIVE: u8 = 5;
pub const E_WAVE: u8 = 6;
pub const E_HEART: u8 = 7;
pub const E_NOSPACE: u8 = 8;
pub const E_NOGOLD: u8 = 9;
pub const E_LEVEL: u8 = 10;
pub const E_LEAVE: u8 = 11;
pub const E_PAYDAY: u8 = 12;
pub const E_UNPAID: u8 = 13;
pub const E_RESEARCH: u8 = 14;
pub const E_LORD_DEAD: u8 = 15;
pub const E_LORD_BACK: u8 = 16;
pub const E_OVER: u8 = 17;
pub const E_SHOT: u8 = 18;
pub const E_BUILD: u8 = 19;
pub const E_EVAC: u8 = 20;
pub const E_LOOT: u8 = 21;
pub const E_WAVE_DONE: u8 = 22;
pub const E_HUNGRY: u8 = 23;
pub const E_NOBED: u8 = 24;
pub const E_BREACH: u8 = 25;
pub const E_SWING: u8 = 26;
pub const E_EAT: u8 = 27;
pub const E_CAUGHT: u8 = 28;
pub const E_JAILED: u8 = 29;
pub const E_FREED: u8 = 30;
pub const E_STOLEN: u8 = 31;
pub const E_ITEM: u8 = 32;
pub const E_HEAL: u8 = 33;
pub const E_ESCAPED: u8 = 34;
pub const E_BASH: u8 = 35;
pub const E_TRAP: u8 = 36;
pub const E_NOPARTS: u8 = 37;
pub const E_SPELL: u8 = 38;
pub const E_READY: u8 = 39;
pub const E_NEMESIS: u8 = 40;
pub const E_TROPHY: u8 = 41;
pub const E_HEARTUP: u8 = 42;
pub const E_BLOCK: u8 = 43;
pub const E_PARRY: u8 = 44;
pub const E_BREAK: u8 = 45;
pub const E_STAGGER: u8 = 46;
pub const E_CRIT: u8 = 47;
pub const E_DODGE: u8 = 48;
pub const E_ROLL: u8 = 49;
pub const E_DRINK: u8 = 50;
pub const E_EQUIP: u8 = 51;
pub const E_COOK: u8 = 52;
pub const E_FORGED: u8 = 53;
pub const E_SLAY: u8 = 54;
pub const E_STOW: u8 = 55;
pub const E_CHEERS: u8 = 56;
pub const E_ROBBED: u8 = 57;
/// Nahkampftreffer: Wucht 0 bis 3, +10 vom Lord, +20 gegen den Lord, +40 auf Metall, +80 tödlich
pub const E_IMPACT: u8 = 58;
pub const E_WINDUP: u8 = 59;
pub const E_RAGE: u8 = 60;
pub const E_CHARGED: u8 = 61;
/// Das Herz ruft alle Kreaturen
pub const E_PANIC: u8 = 62;
pub const E_BOUND: u8 = 63;
pub const E_TORMENT: u8 = 64;
pub const E_BROKEN: u8 = 65;
/// Gefolterter läuft zu uns über
pub const E_DEFECT: u8 = 66;
/// Gefolterter schwört Rache
pub const E_VOW: u8 = 67;
/// Gefolterter erzählt Schauergeschichten
pub const E_HORROR: u8 = 68;
pub const E_AVENGER: u8 = 69;
pub const E_ROUT: u8 = 72;
/// Ein Held ist über die Treppe entkommen
pub const E_FLED: u8 = 73;
pub const E_DISARM: u8 = 74;
pub const E_BLESS: u8 = 75;
pub const E_HALLOW: u8 = 76;
pub const E_RISE: u8 = 77;
pub const E_FEAR: u8 = 78;
pub const E_FURY: u8 = 79;
pub const E_HEX: u8 = 80;
/// Hand: abgelegt, abgelehnt, Schelle
pub const E_PUT: u8 = 81;
pub const E_REFUSE: u8 = 82;
pub const E_SLAP: u8 = 83;
/// Gemüt, a ist die Kennung der Kreatur
pub const E_WISH: u8 = 84;
pub const E_PLEASED: u8 = 85;
pub const E_SULK: u8 = 86;
pub const E_QUARREL: u8 = 87;
pub const E_PEACE: u8 = 88;
/// Todesstoß beginnt, trifft; Anführer gefallen
pub const E_GLORY: u8 = 89;
pub const E_GORE: u8 = 90;
pub const E_LEADER: u8 = 91;
/// Klinge prallt an der Mauer ab
pub const E_CLANK: u8 = 94;
/// Trupp bricht vom Eingang auf, a = Anzahl
pub const E_MARCH: u8 = 95;
/// Kreatur tritt einen störenden Wühler weg, a ist ihre Kennung
pub const E_KICK: u8 = 96;
/// Rohe Pilze aus Not
pub const E_RAW: u8 = 97;
/// Treueschwur beginnt und ist geleistet, a ist die Kennung
pub const E_OATH: u8 = 98;
pub const E_SWORN: u8 = 99;
/// Ein Freund wurde geschlachtet, a ist die Kennung des Wütenden
pub const E_OUTRAGE: u8 = 100;
/// Zieht um, weil es die Nachbarn nicht erträgt
pub const E_MOVE: u8 = 101;
/// Schattenbrand des Hexers trifft
pub const E_BLIGHT: u8 = 102;
/// Elementtreffer: Element, +10 anfällig, +20 widerstanden
pub const E_ELEM: u8 = 103;
/// Blitz springt von hier zu dem Ort in a (pack_spot), +0,5 vom Blitzwerfer aus
pub const E_ARC: u8 = 104;
pub const E_FREEZE: u8 = 105;
/// Prallt an eine Mauer, a = Art, 100 = nur die Kugel
pub const E_SMASH: u8 = 106;
/// Zerstörte Falle neu gekauft, a = Art der Falle; es fehlt an Gold oder Bauteilen
pub const E_REBUY: u8 = 107;
pub const E_LACK: u8 = 108;
/// In der Wirtschaft serviert: 1 Bier, 2 Fleisch; Würfel gefallen, a = Kennung des Gewinners
pub const E_SERVE: u8 = 109;
pub const E_DICE: u8 = 110;
/// Helden befreien einen Gefangenen; stehlen Gold
pub const E_RESCUED: u8 = 111;
pub const E_GRAB: u8 = 112;
/// Waffenkunst des Lords, a = Waffenart
pub const E_ART: u8 = 113;
/// Feuerball platzt
pub const E_BOOM: u8 = 114;
/// Kraut verkauft, a = Gold. Kein Weg zum Eingang der Helden. Kreatur auf Entzug, a = Kennung. Hebel umgelegt, a = 1 Wirtschaft
pub const E_SOLD: u8 = 115;
pub const E_NOEXIT: u8 = 116;
pub const E_COLD: u8 = 117;
pub const E_LEVER: u8 = 118;
/// Eigene Kreatur bewusstlos, gerettet, a = Kennung. Kreatur steckt das Gold eines Gefallenen ein, a = Gold
pub const E_FAINT: u8 = 119;
pub const E_SAVED: u8 = 120;
pub const E_PURSE: u8 = 121;
/// Neuer Raum, a = Name (World::names)
pub const E_ROOM: u8 = 122;
/// Falle wirkt schwächer, a = Schutz in Prozent
pub const E_WARD: u8 = 123;
/// Das Herz bäumt sich auf
pub const E_SURGE: u8 = 124;
/// Dünger ist fertig; ein Beet ist gedüngt
pub const E_DUNG: u8 = 125;
pub const E_MANURE: u8 = 126;
/// Erste Kreatur ihrer Art kommt durch den Spalt, ein besonderer Anführer sammelt seinen Trupp, a = Kennung
pub const E_FIRST: u8 = 127;
pub const E_INTRO: u8 = 128;
/// Tür abgeschlossen (a = 1) oder aufgeschlossen
pub const E_LOCK: u8 = 129;
/// Schädel oder Helm eines Anführers kommt zum Herz, a = Zahl der Stücke
pub const E_SKULL: u8 = 130;
/// Ein Stück fällt von einer ausgezogenen Kreatur
pub const E_STRIP: u8 = 131;

// Türen: Zuschlag auf die Raumwirkung, dazu der volle, wenn kein Zugang offen bleibt
pub const DOOR_BASE: f32 = 0.05;
pub const DOOR_FULL: f32 = 0.10;
// Nahrung: Wirkung auf die Laune
pub const RAW_HUNGER: f32 = 78.0;
pub const RAW_SHROOM: f32 = -7.0;
pub const RAW_MEAT: f32 = 9.0;
pub const SOUP: f32 = 3.0;
pub const ROAST: f32 = 24.0;

// Fallen und Türen: Goldpreis, Bauteile
pub const TR_SPIKE: u8 = 1;
pub const TR_FIRE: u8 = 2;
pub const TR_GLUE: u8 = 3;
pub const TR_DOOR: u8 = 4;
pub const TR_IRON: u8 = 5;
pub const TR_BALL: u8 = 6;
pub const TR_ICE: u8 = 7;
pub const TR_BOLT: u8 = 8;
pub const TR_CANNON: u8 = 9;
/// Barrikaden aus Holz und Eisen
pub const TR_FENCE: u8 = 10;
pub const TR_PALISADE: u8 = 11;
pub const TRAPS: usize = 12;
pub const TRAP_COST: [(u32, f32); TRAPS] = [(0, 0.0), (40, 2.0), (80, 4.0), (30, 2.0), (40, 2.0), (120, 5.0), (110, 5.0), (50, 3.0), (150, 6.0), (200, 8.0), (15, 1.0), (60, 4.0)];
/// So viel halten Fallen aus, bis sie zerlegt sind. Türen und Barrikaden richten sich nach tile_hp.
pub const TRAP_HP: u16 = 300;
/// Nachladezeit in Ticks
pub const TRAP_WAIT: [u16; TRAPS] = [0, 90, 150, 70, 0, 0, 90, 110, 170, 360, 0, 0];
/// Zustand einer Falle, die noch kein Wühler aufgebaut hat
pub const UNBUILT: u16 = u16::MAX;
/// Von Helden zerstört, wird neu gekauft (fallen.rs)
pub const WRECK: u16 = u16::MAX - 1;

// Zauber des Lords: Stufe, ab der er sie beherrscht, und Mana
pub const SPELL_HEAL: (u8, f32) = (2, 40.0);
pub const SPELL_WAVE: (u8, f32) = (3, 45.0);

/// So nah am Herz (Wegfelder) steigt der Puls
pub const HEART_CALL: u16 = 7;
/// Höchstens ein Feld Abstand: Das Herz ruft um Hilfe
pub const HEART_CRY: u16 = 2;
/// Hat es gerufen, bleibt der Ruf bestehen, bis kein Feind mehr so nah ist
pub const HEART_HOLD: u16 = 10;
/// So weit hört man einen Kampf
pub const HEARING: f32 = 7.0;

/// Kampfkraft als Vergleichswert für Heldengruppen und Dungeonstärke
pub fn power(k: u8, level: u8) -> f32 {
    let d = def(k);
    let bonus = match k {
        THIEF => 1.6,
        HEALER | PRIEST => 2.0,
        ANGEL | UNICORN => 1.2,
        ARCHANGEL => 1.5,
        _ if d.range > 2.0 => 1.3,
        _ => 1.0,
    };
    (d.hp * d.dmg * 20.0 / d.cd as f32).sqrt() / 10.0 * bonus * level_factor(level)
}

/// Heldenklassen und die Bekanntheit, ab der sie sich für uns interessieren
pub const HERO_FROM: [(u8, f32); 13] = [(KNIGHT, 0.0), (SOLDIER, 2.0), (THIEF, 4.0), (ARCHER, 8.0), (DIGGER, 14.0), (HEALER, 18.0), (PRIEST, 21.0), (RITTER, 24.0), (MAGE, 28.0), (PALADIN, 38.0), (ANGEL, 50.0), (UNICORN, 59.0), (ARCHANGEL, 68.0)];

// Schwierigkeit: Friedlich, Leicht, Normal, Schwer, Albtraum
pub const DIFF_POWER: [f32; 5] = [0.0, 0.65, 1.05, 1.65, 2.5];
pub const DIFF_PAUSE: [f32; 5] = [1.0, 1.35, 1.0, 0.85, 0.7];
/// Grenzen der adaptiven Anpassung je Stufe
pub const DIFF_RANGE: [(f32, f32); 5] = [(1.0, 1.0), (0.5, 1.2), (0.55, 1.6), (0.7, 1.8), (0.85, 2.1)];

// Gründe für Änderungen der Bekanntheit
pub const F_WEALTH: u8 = 0;
pub const F_SIZE: u8 = 1;
pub const F_FREED: u8 = 2;
pub const F_THIEF: u8 = 3;
pub const F_VANISHED: u8 = 4;
pub const F_QUIET: u8 = 5;
pub const F_TORTURED: u8 = 6;
pub const F_FLED: u8 = 7;

// Ausrüstung: Waffe, Helm, Rüstung, Ring (zwei Plätze), Schild, Schuhe, Gürtel, Handschuhe, Amulett
pub const SLOTS: usize = 9;
pub const STASH: usize = 240;
