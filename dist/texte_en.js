// Englische Texte. Gleiche Namen und Reihenfolgen wie in texte.js, Regeln und Nummern kommen von dort.
import * as DE from './texte.js';
import { TRAP_COST, TRAP_PARTS } from './protokoll.js';
import { namensgeber } from './namen.js';
import * as N from './namen_en.js';
export { raumsalz, PUPPE, SCHLIMM } from './texte.js';
import { raumsalz } from './texte.js';
export const raumname = namensgeber(N.NAMEN, N.ZUTATEN, N.UEBERALL);
export const GEBIET = 'en-US';
export const TITEL = 'Dungeon Lord';
export const UNTERTITEL = '- in copyright infringement';
export const ALTER = ['Are you over 18?', 'Yes', 'No'];
export const FELD = ['Rock', 'Earth', 'Gold Vein', 'Gemstone', 'Reinforced Wall', 'Raw Floor', 'Claimed Floor', 'Water', 'Lava', 'Dungeon Heart', 'Deep Rift', 'Stairs to the Surface', 'Wooden Door', 'Iron Door', 'Wooden Barricade', 'Iron Barricade', 'Wooden Door, locked', 'Iron Door, locked'];
export const FELD_INFO = ['Cannot be dug.', 'Can be dug out.', 'Yields gold.', 'Inexhaustible, but tough.', 'Slows heroes down considerably.', 'Waiting for a Grubber.', '', 'Slows everyone who wades through.', 'Impassable.', 'If it falls, it is all over.', 'Connect it to your realm and creatures will come.', 'This is where heroes come down.', 'Holds up heroes, not your own people. Makes the room behind it more effective.', 'Holds up heroes for a very long time.', 'Heroes have to smash it or go around. Your own people climb over it.', 'Like the wooden barricade, but lasts a good three times as long.', 'Nobody gets through, not even your own people.', 'Nobody gets through, not even your own people.'];
export const RAUM = ['', 'Treasury', 'Lair', 'Mushroom Garden', 'Gym', 'Library', 'Prison', 'Butchery', 'Smithy', 'Armory', 'Pantry', 'Tavern', '', 'Torture Chamber', 'Growroom', 'Drying Room', 'Compost'];
export const DECKE = ['Raw rock ceiling.', 'Plain beamed ceiling. Build bigger and reinforce the walls to raise it.', 'Ribbed vault.', 'Grand vault.'];
export const RAUM_INFO = ['', 'Stores gold. Attracts Bugbears and Rogues.', 'One nest per tile, and every species furnishes it differently. No sleep, no morale. Grubbers bring the unconscious here. Where many dream, Nightmares come. Only those who sleep by lava attract Demons: one for every two nests right next to it.', 'Mushrooms grow by themselves. Only those who find nothing else eat them raw, and that spoils their mood. Attracts Morellings.', 'Bench presses, squats, punching bag, push-ups. Trains up to level 4 or 5, costs a little gold, and the next wages take priority. Idle Grubbers train along for free. Attracts Orcs.', 'Warlocks do research here on their own: first all rooms, then all doors and traps. Five tiles per Warlock, and more Warlocks finish faster. Attracts Warlocks and Witches.', 'Holds defeated heroes, one per two tiles. What becomes of them is up to your hand. Or the lever: set to Fodder, Grubbers take the prisoners to the Butchery on their own. Attracts Cell Wraiths.', 'Turns prisoners into hero meat, the best food in the dungeon. Your own creatures work too, and their gear is left over, but their friends will resent it. They will eat it all the same. Only the living go under the cleaver: throw them in by hand or set the lever in the Prison to Fodder. Four portions per hero, room for six per tile. The dead belong on the Compost.', 'Anvil, forge and workbench under one roof: parts for traps and doors, and gear for the troops. First a few parts, then whatever the troops lack, then parts for stock. The lever in the corner shuts down all Smithies. Attracts Rustwrights and Dark Knights.', 'Four items per tile. Grubbers store loot and forged goods, and creatures pick the best for themselves. Only heroes bring magic items. Attracts Orcs and Dark Knights.', 'Stores harvested mushrooms, six portions per tile. Without it everything stays in the garden and the Tavern serves nothing but meat. Attracts Morellings.', 'Needs an area of at least 5 x 5 tiles, otherwise it stays closed. Then a bar sets itself up, preferably along a wall. Behind it Grubbers cook, roast and stock up, in front of it they play barmaid, fetching orders and carrying them to the tables. Weed lifts the mood and makes smokers and bystanders alike forget their quarrels. This is where creatures spend their wages: 3 gold for soup and beer, 12 for hero meat, 10 for weed, 24 for premium. Attracts Bugbears and Rogues.', '', 'Breaks prisoners. Throw in one of your own creatures and it drops its gear. What they do afterwards, nobody knows beforehand. Attracts Dominatrices, who also enjoy a turn themselves, and Nightmares.', 'Weed grows here under violet lamps. Two bundles per ripe plant. Grubbers harvest it and hang it up in the Drying Room. Attracts Morellings.', 'Weed dries on the line here, six bundles per tile. The lever in the corner decides: Export sells it at the heroes\' entrance, Bar takes it to the Tavern. Flip it by hand. It applies to all Drying Rooms. Attracts Witches.', 'Grubbers throw corpses in here, four per tile. After a while each one turns into two sacks of fertilizer for the Growroom. Attracts Morellings.'];
export const GERAET = ['', '', 'Rack', 'St. Andrew\'s Cross', 'Tickling Chair'];
export const EIGENE_FOLTER = 'You can drop your own creatures here too. It hurts them and achieves nothing. For almost all of them.';
export const STEINE = ['Smoky Quartz', 'Amethyst', 'Emerald', 'Ruby', 'Blood Diamond'];
export const ANZAHL = (k, felder, falle) => k ? `${falle ? `${k} ${k > 1 ? 'locations' : 'location'}, ${felder} in total` : `${k} connected ${k > 1 ? 'rooms' : 'room'}, ${felder} tiles`}. Right-click shows ${k > 1 ? 'them one by one' : 'it'}.` : '';
export const FALLE = ['', 'Spike Plate', 'Flame Grate', 'Glue Trap', 'Wooden Door', 'Iron Door', 'Fireball Cannon', 'Ice Plate', 'Lightning Thrower', 'Cannon', 'Wooden Barricade', 'Iron Barricade'];
export const FALLE_INFO = ['', 'Harms the hero who steps on it.', 'Hits all heroes nearby.', 'Slows heroes for a few seconds.', 'Your own people walk through, heroes have to smash it. Right next to a room it raises that room\'s effectiveness by up to 15%. Needs walls on two sides.', 'Like the wooden door, but lasts three times as long.', 'Turns by itself and spits a fireball up to seven tiles straight ahead. It bursts and sets everyone nearby on fire.', 'Only heroes set it off, but then the frost slows everyone nearby, your own people included.', 'Chain lightning at close range. Jumps to up to five heroes.', 'Fires nine tiles straight ahead. Whoever the ball hits is hurled to the next wall and lies there dazed. Takes very long to reload.', 'Waist-high and cheap. Weaker heroes walk around it, strong ones sometimes smash it. Guns, spells and arrows pass over it, and your own people climb across.', 'Like the wooden barricade, only made of iron and a good three times as sturdy.'];
export const FALLEN = ['Traps and Doors', 'Opens the selection. Whatever heroes destroy is bought and rebuilt automatically, at full price every time. Damage slowly mends by itself. The ground around the heroes\' entrances is blessed, no trap holds there.'];
export const EINHEIT = { 0: 'Dungeon Lord', 1: 'Grubber', 2: 'Bugbear', 3: 'Morelling', 4: 'Demon', 5: 'Warlock', 6: 'Rustwright', 7: 'Cell Wraith', 8: 'Dominatrix', 9: 'Orc', 10: 'Witch', 11: 'Nightmare', 12: 'Rogue', 13: 'Dark Knight', 16: 'Mercenary', 17: 'Poacher', 18: 'Cutpurse', 19: 'Field Medic', 20: 'Tunneler', 21: 'Sorceress', 22: 'Paladin', 23: 'Soldier', 24: 'Knight', 25: 'Priest', 26: 'Angel', 27: 'Archangel', 28: 'Unicorn' };
export const EINHEITEN = { 2: 'Bugbears', 3: 'Morellings', 4: 'Demons', 5: 'Warlocks', 6: 'Rustwrights', 7: 'Cell Wraiths', 8: 'Dominatrices', 9: 'Orcs', 10: 'Witches', 11: 'Nightmares', 12: 'Rogues', 13: 'Dark Knights' };
export const EINHEIT_INFO = { 1: 'Digs, hauls, builds walls and carries the unconscious to bed. Weak and cowardly: it runs from every hero and only fights once the Heart is under attack and beating at half strength. Gets nimbler with every level.', 2: 'Broad, tough, hits hard.', 3: 'Spits spores from a distance.', 4: 'Only comes when nests lie right next to lava. In combat it burns anyone who stands too close. Fire hardly bothers it.', 5: 'Used to be a priest and thought better of it. Hurls shadowfire that hits and slows everyone nearby. Does research in the Library.', 6: 'Heavily armored, slow. Forges gear and builds traps.', 7: 'Quick and short on sleep. Once did time here itself.', 8: 'Wields the whip from a safe distance and tortures prisoners with devotion. Likes to lie down on the bench herself in her spare time. The more it hurts, the harder she hits.', 9: 'Hears every fight in half the dungeon and runs toward it. Every kill heals it and makes it faster.', 10: 'Curses from afar: her targets become slow and weak. Patches up creatures near her and does research in the Library.', 11: 'Scares weaker heroes until they run away. At night it grazes on the dreams of the sleeping.', 12: 'Fights with two daggers and prefers to stab people in the back. Whoever it kills drops gold from their pockets.', 13: 'Full plate and a broken oath. Does not fall over and stands in the way of the strongest.', 16: 'Volunteered for this.', 17: 'Shoots and keeps a distance.', 18: 'Only wants your gold, and then out again.', 19: 'Patches up other heroes.', 20: 'Digs fast and takes shortcuts through walls.', 21: 'Hits everything around the point of impact.', 22: 'Hardly to be hurt from the front. Surround this one.', 23: 'Comes in threes. Shoulder to shoulder, the shield wall protects them all better. Drive them apart.', 24: 'Full plate, does not fall over. Never touches a Grubber and seeks out the strongest opponent.', 25: 'Heals and blesses the whole group. Take out first.', 26: 'Flies over traps, glue and water. Its wounds close by themselves.', 27: 'Calls the fallen back to life, each of them once. Knows no fear and no traps.', 28: 'Pure white, golden horn, no pity whatsoever. Rids its companions of fear and curses and tramples anything that glitters or stinks.' };
export const TUT = ['stands around', 'is digging', 'is filling in earth', 'is claiming floor', 'is reinforcing a wall', 'is picking up gold', 'is hauling gold', 'is fighting', 'is sleeping', 'is choking down something raw', 'is training', 'is doing research', 'is collecting wages', 'is leaving the dungeon', 'is stepping aside', 'is marching on the Heart', 'is fleeing', 'is roaming about', 'is devouring a hero', 'is stealing gold', 'is fleeing with loot', 'is healing', 'lies unconscious on the floor', 'sits in a cell', 'is going home', 'is fetching a prisoner', 'is dragging a prisoner', 'is fetching a piece of loot', 'is building something', 'is making parts', 'is getting some gear', 'is harvesting mushrooms', 'is fetching ingredients', 'is storing something', 'is cooking', 'is butchering', 'is forging', 'is eating in the Tavern', 'is partying', 'is collecting a prisoner', 'is leading a prisoner away', 'is tied up', 'is stirring the vat', 'is torturing', 'is grazing on a dream', 'is fleeing to the stairs', 'stands at the banner', 'is brawling', 'is gathering at the entrance', 'is swearing loyalty to the Heart', 'sits in the Tavern', 'is serving in the Tavern', 'is freeing a prisoner', 'is selling weed to the heroes', 'lies unconscious on the floor', 'is picking up abandoned gear', 'is fetching an order from the bar'];
export const KNEIPE = { 6: 'is drinking a mushroom beer', 7: 'is gambling away the wages', 8: 'is loitering in the Tavern', 9: 'is tucking into hero meat', 10: 'is smoking weed' };
export const ELEMENT = ['Steel', 'Fire', 'Ice', 'Lightning'];
export const ELEMENT_INFO = ['', 'Keeps burning.', 'Slows. The third hit freezes.', 'Interrupts and jumps to the next target.'];
export const SELBSTBEDIENUNG = 'Your creatures help themselves in the Armory and take whatever is most useful to them. If you want something back, throw the creature into the Torture Chamber or the Butchery. It will drop to the floor.';
export const schritt = k => k > 100 ? FALLE[k - 100] : RAUM[k];
export const FORSCHT = h => h.step ? `Current research: ${schritt(h.step)}, ${Math.floor(h.stepPart * 100)}%.` : 'Everything has been researched.';
export function GESPERRT(h, stufen, t) {
  const k = t.startsWith('raum') ? +t.slice(4) : 100 + +t.slice(5), vor = stufen.indexOf(k) - h.steps;
  return `${schritt(k)} has not been researched yet. ${vor < 1 ? `Warlocks are working on it: ${Math.floor(h.stepPart * 100)}%.` : `${vor > 1 ? `${vor} other things come` : 'Something else comes'} first. ${FORSCHT(h)}`} You need a Library for this.`;
}
export const WERKZEUG = { hand: 'Hand', graben: 'Dig', fuellen: 'Fill In', banner: 'Banner', frage: 'Question Mark', verkauf: 'Sell' };
export const WERKZEUG_INFO = {
  hand: 'Left picks up: creatures, Grubbers, prisoners and anything lying about. Gold stays where it is, Grubbers carry that. Up to eight things. Right drops the last one, hold it to drop one after another. With an empty hand, right delivers the Slap of Evil.',
  frage: 'Explains whatever you point at. Click to pin the explanation. For your own creatures the profile opens and the view follows them.',
  graben: 'Click tiles or drag a rectangle. Start on marked tiles to clear the marking.',
  fuellen: 'Fill open tiles with earth again. Sell rooms first. Tiles right next to the Heart stay clear.',
  banner: 'Set a rallying point. Creatures without urgent needs stand guard there. Click the banner again to remove it. If the Heart is in danger, that takes priority.',
  verkauf: 'Sell rooms, traps and doors. You get 75% back.',
};
export const AKTION = { links: 'Left', rechts: 'Right', vor: 'Forward', zurueck: 'Back', ego: 'Control the Lord', pause: 'Pause', langsamer: 'Slower', schneller: 'Faster', ...WERKZEUG, thron: 'To the Throne', ...Object.fromEntries(RAUM.map((n, i) => ['raum' + i, n]).slice(1)), ...Object.fromEntries(FALLE.map((n, i) => ['falle' + i, n]).slice(1)), fallen: 'Traps and Doors', zauber1: 'Rotate map left', zauber2: 'Rotate map right', norden: 'Straighten view', beute: 'Equipment' };
export const KAMPF = { schwer: 'Heavy attack, hold to charge', tritt: 'Kick, breaks guards', kunst: 'Weapon art', rolle: 'Dodge roll', parade: 'Parry', ziel: 'Lock on target', trank: 'Healing potion', sprint: 'Sprint', feuer: 'Fire Blast', segen: 'Dark Blessing', welle: 'Shockwave' };
export const KUNST = [['Crescent Moon', 'A wide slash that sends a wave of blades ahead.'], ['Earthsplitter', 'Cleaves a furrow into the ground and knocks down whatever stands in it.'], ['Thunderclap', 'A leap into the crowd that throws everyone around to the ground.'], ['Impaler', 'A charge with lowered spear straight through the whole line.'], ['Shadow Dance', 'Three spins with both blades, four hits.']];
export const MOVESET = ['Slash, backhand, thrust, uppercut. Heavy: overhead, then sweeping blow. Lunge: charging thrust. After the backstep: long thrust.', 'Wide swing, back swing, guillotine, sweeping blow. Heavy: whirl, then leaping strike. Lunge: leap. After the backstep: uppercut.', 'Smash, backhand, knockdown, uppercut. Heavy: ground slam, then whirl. Lunge: leaping strike. After the backstep: overhead.', 'Thrust, low thrust, sweep, overhead. Heavy: long thrust, then full sweep. Lunge: charging thrust. After the backstep: the longest thrust.', 'Cut, back cut, stab, spin. Heavy: double stab, then cross cut. Lunge: leaping stab. After the backstep: quick stab.'];
export const KAMPF_HILFE = (rolle, parade, ziel, zurueck, schwer, tritt, kunst) => `Left: slash. ${schwer}: heavy attack, hold to charge. Right: block. ${rolle}: roll. ${parade}: parry. ${tritt}: kick. ${kunst}: weapon art. ${ziel}: lock on. ${zurueck}: back to the overhead view.`;
export const GEFALLEN = 'Fallen';
export const HEILIG = 'Blessed ground: no traps, no rooms, cannot be filled in.';
export const AMBOSS = ['Smithy Lever', an => an ? 'Set to Forge: first the troops, then parts for stock.' : 'Set to Off: the forges stay cold and nothing is made.', an => `Click to ${an ? 'shut down all Smithies' : 'start the Smithies again'}.`];
export const WUEHLER_HAND = (n, faul) => ['Take a Grubber in hand', faul ? `${faul} of ${n} ${faul > 1 ? 'have' : 'has'} nothing to do right now and ${faul > 1 ? 'come' : 'comes'} first.` : `All ${n} are working. You get the one doing the least important job.`, 'Once dropped, it takes the nearest job.'];
export const HEBEL = ['Lever', b => b ? 'Set to Bar: the weed goes to the Tavern.' : 'Set to Export: the weed goes to the heroes and earns 40 gold per bundle, premium 95.', b => `Click to switch it to ${b ? 'Export' : 'Bar'}. It applies to all Drying Rooms.`];
export const RIEGEL = ['Prison Lever', f => f ? 'Set to Fodder: Grubbers take prisoners to the Butchery.' : 'Set to Keep: the prisoners stay in their cells.', f => `Click to switch it to ${f ? 'Keep' : 'Fodder'}. It applies to all Prisons.`];
export const SCHLOSS = [zu => zu ? 'Click to unlock it.' : 'Click to lock it. Then not even your own people can get through.', 'The hand locks and unlocks doors.'];
export const KRAUT = { rausch: s => `High for another ${s} s. Peaceful and in the best of moods, but slow and hungry.`, ruhe: s => `Mellow for another ${s} s. Does not pick fights.`, entzug: s => `In withdrawal for another ${s} s. Without weed the mood drops.`, bar: 'Habit', sucht: 'addicted', vorrat: (d, j) => `${d} ${d === 1 ? 'bundle' : 'bundles'} dried, ${j} in the Tavern` };
const wen = w => `${w.name} (${EINHEIT[w.kind]})`, ein = a => (/^[AEIO]/.test(EINHEIT[a]) ? 'An ' : 'A ') + EINHEIT[a];
export const MELDUNG = {
  5: a => `${ein(a)} has crawled through the rift.`,
  6: a => { const e = a / 1000 | 0, n = a % 1000; return (n > 1 ? `${n} heroes are gathering at the entrance.` : 'A hero stands at the entrance.') + (e ? ` ${n > 1 ? 'They bring' : 'This one brings'} ${['', 'fire', 'ice', 'lightning'][e]}.` : ''); },
  8: () => 'No more room for gold. Build a bigger Treasury.',
  9: () => 'Not enough gold for that.',
  11: a => `${ein(a)} has had enough and is leaving.`,
  12: a => `Payday: ${a} gold in wages due.`,
  13: () => 'The last wages are still unpaid. Morale is suffering.',
  14: a => `Researched: ${schritt(a)}. ${a > 100 ? 'Can now be placed.' : RAUM_INFO[a].split('. ')[0].replace(/\.$/, '') + '.'}`,
  15: () => 'The Lord has fallen. The Heart is putting him back together. His experience toward the next level is lost.',
  16: () => 'The Lord is back on the throne. Slightly peeved.',
  20: () => 'Filling in will wait until everyone has moved out of the way.',
  22: a => `Hero group ${a} has been dealt with.`,
  23: () => 'People are going hungry. Build a Mushroom Garden, Pantry and Tavern.',
  24: () => 'Tired creatures cannot find a nest. Build Lairs.',
  28: a => `${ein(a)} is unconscious. A Grubber will take them to the Prison.`,
  29: a => `${ein(a)} is now behind bars.`,
  30: a => `${ein(a)} is free and tells everyone about you.`,
  31: a => `A thief has escaped with ${a} gold.`,
  32: a => `Loot: ${PLATZ[a >> 4 & 15]}, tier ${a & 15}${['', ', magic', ', rare'][a >> 8]}.`,
  34: a => `${ein(a)} has escaped from the cell!`,
  40: a => `Archenemy approaching: ${erzfeind(a)}.`,
  41: a => `${erzfeind(a)} is defeated and leaves a trophy behind.`,
  37: () => 'Not enough parts. The Smithy supplies more.',
  54: a => `${ein(a)} has been butchered.`,
  57: a => `${ein(a)} has made off with gear that was lying around.`,
  62: () => 'The Heart is under attack. It is calling everyone!',
  65: a => `${ein(a)} is broken. Now you can set them free. Or use them up.`,
  66: a => `${ein(a)} no longer wants to go home and serves you from now on.`,
  67: a => `${ein(a)} is free and swears revenge.`,
  68: a => `${ein(a)} is free and tells things nobody wants to hear. Your reputation grows considerably.`,
  69: a => `An avenger is back: ${EINHEIT[a]}. Better equipped and bearing quite a grudge.`,
  72: a => `${ein(a)} loses heart and flees to the stairs.`,
  73: a => `${ein(a)} has escaped and is telling them about you up there. Including the traps they saw.`,
  74: a => `Destroyed: ${FALLE[a]}. It will be bought again as soon as the coast is clear.`,
  107: a => `Bought again: ${FALLE[a]}, ${TRAP_COST[a]} gold and ${TRAP_PARTS[a]} parts.`,
  108: () => 'Destroyed traps or doors are waiting for gold and parts.',
  111: a => `Heroes have freed a prisoner: ${EINHEIT[a]}.`,
  112: a => `A hero is raiding the Treasury: ${a} gold. Catch the thief before they reach the stairs.`,
  77: a => `${ein(a)} was brought back by an Archangel.`,
  95: a => { const n = a % 1000, mehr = a / 1000 | 0; return mehr ? `The heroes are setting out. Behind them ${mehr} more are pouring out of the entrance.` : n > 1 ? 'The heroes have gathered and are setting out.' : 'The hero is setting out.'; },
  119: (a, w) => w && `${wen(w)} is unconscious. If no Grubber comes within 90 seconds, that is the end.`,
  120: (a, w) => w && `${wen(w)} has been rescued and is in bed.`,
  122: a => `New room: ${raumname(a, raumsalz())}.`,
  124: () => 'The Heart rears up! It throws down the heroes and wakes the unconscious.',
  96: (a, w) => w && `${wen(w)} has kicked a Grubber away. It was getting in the way.`,
  99: (a, w) => w && `${wen(w)} has sworn loyalty to the Heart.`,
  100: (a, w) => w && `${wen(w)} is beside themselves: you took a friend from them.`,
  101: (a, w) => w && `${wen(w)} is moving out. The neighbors were unbearable.`,
  97: () => 'Your creatures are choking down raw mushrooms. That spoils the mood. A Pantry and a Tavern would help.',
  82: a => GRIFF_FOLGE[a],
  84: (a, w) => w && `${wen(w)}: ${WUNSCH[w.want]?.[0] ?? 'Is unhappy'}.`,
  86: (a, w) => w && `${wen(w)} is defiant and refuses to work.`,
  87: (a, w) => w && `${wen(w)} is brawling. A slap will separate them.`,
  88: (a, w) => w && `${wen(w)} has made up after the brawl.`,
  91: a => `${EINHEIT[a]}: The head of the group has fallen. The rest are losing theirs too.`,
  116: () => 'No path to the heroes\' entrance. Dig a tunnel to a staircase or set the lever in the Drying Room to Bar.',
  117: (a, w) => w && `${wen(w)} needs weed and is not getting any. That spoils the mood.`,
  118: a => ['Lever set to Export: Grubbers sell the weed at the heroes\' entrance.', 'Lever set to Bar: Grubbers take the weed to the Tavern.', 'Lever set to Keep: prisoners stay in their cells.', 'Lever set to Fodder: Grubbers take prisoners to the Butchery.', 'The Smithies stand idle.', 'The Smithies are working again.'][a],
  131: a => `${ein(a)} had to hand over the gear. It is lying on the floor.`,
  129: a => a ? 'Door locked. Not even your own people can get through now.' : 'Door unlocked.',
  25: () => 'Heroes are breaking through a reinforced wall!',
};
const SCHRITT = [
  ['Dig out a gold vein', 'Choose Dig, then drag a rectangle over the yellow tiles. It has to border your floor.'],
  ['Build a Treasury with 9 tiles', 'Drag it out on your paved floor. It attracts Bugbears.'],
  ['Connect the Deep Rift to your realm', 'Dig a tunnel to the violet rift. Your creatures come through it.'],
  ['Build a Lair and a Mushroom Garden', 'Every creature needs its own nest and food. Raw mushrooms are only a last resort.'],
  ['Defeat a hero group', 'They come down the stairs at the edge of the map. When they step on veins, black pulses run from them to the Heart. Follow them backward.'],
  ['Enter the dungeon yourself', 'Control the Lord. Lock on to enemies, block, dodge. Your healing potions refill at the Heart.'],
  ['Put the Library to work', 'Five tiles per Warlock. Books attract them, and Witches help too. Research happens by itself: first every room, then every trap.'],
  ['Build a Pantry and a Tavern', 'The Tavern needs at least 5 x 5 tiles. Grubbers harvest, store, cook and serve on their own. Soup and beer keep spirits up, roast hero delights. And the wages come back to you.'],
  ['Build a Smithy and an Armory', 'Rustwrights forge what the troops lack and make parts. The lever at the Smithy switches them off.'],
  ['Raise a creature to level 5', 'A Gym with at least 110% effectiveness trains up to level 5.'],
  ['Claim 400 tiles', 'Grubbers claim dug-out tiles on their own.'],
  ['Set up a trap', 'Parts come from the Smithy. Traps work best in narrow tunnels.'],
  ['Catch a hero in the Prison', 'Two tiles per prisoner. After that your hand decides: to the Butchery, onto the rack or home. The lever in the Prison switches to Fodder.'],
  ['Build a Butchery', 'Throw a prisoner in. Grubbers carry the meat to the Tavern.'],
  ['Build a Growroom and a Drying Room', 'Weed grows in the Growroom and hangs on the line in the Drying Room. Grubbers do the rest.'],
  ['Build a Compost', 'Grubbers throw corpses in. The resulting fertilizer makes premium weed in the Growroom. It grows faster and earns more than twice as much.'],
  ['Sell weed to the heroes', 'The lever in the Drying Room is set to Export. The Grubbers need a tunnel to a staircase and wait until no heroes are around.'],
  ['Set up a Torture Chamber', 'Pick up a prisoner with the hand and drop them here. The broken defect, swear revenge or make you famous.'],
  ['Place a banner', 'Creatures gather there and wait for heroes. Good in narrow spots or behind traps.'],
  ['Put a piece of loot on the Lord', 'Grubbers collect gear. Put it on under Equipment at the top. Blue and yellow items have extra stats.'],
  ['Defeat an archenemy', 'Every seventh hero group has a leader with a name. They leave a trophy behind.'],
  ['Attract a Demon', 'Uncover a lava lake and place Lairs right next to it. Two nests by the lava are enough.'],
  ['Become the Terror of the Realm', 'Notoriety grows with size, wealth and released heroes.'],
  ['Build three rooms with a grand vault', 'From 105% effectiveness: large, rectangular, with reinforced walls all around.'],
  ['Defeat four archenemies', 'They come back better prepared every time.'],
];
export const SCHRITTE = DE.SCHRITTE.map(([, fertig, , ...rest], i) => [SCHRITT[i][0], fertig, SCHRITT[i][1], ...rest]);
export const ERZFEIND = ['Gunhild the Unwavering', 'Magistra Flamewell', 'Chief Tunneler Thump', 'Wendell Farsight', 'Sir Cunibert, him again', 'Magistra Flamewell, angry this time', 'Thump with the Big Drill', 'Seraphiel, Sword of Heaven',
  'Brother Penance of the Iron Fist', 'Archmagistra Thunderlottie', 'Pitlord Deepdaze', 'The Poacher of Saint Arrow', 'Sir Everard Wordofhonor', 'Magistra Ice Saint', 'Blastmaster Hallelujah', 'Michael with the Flaming Sword',
  'Crusader Godfrey, third attempt', 'The Spark Lady of Worms', 'Mallet, Terror of the Tunnels', 'Hawkeye Hubert', 'Sir Rosary', 'Sorceress Horrenda', 'Drillbert the Bottomless', 'Metatron, Voice from the Very Top',
  'Paladin Pentecost', 'Magistra Lightning Rod', 'Foreman Steelhelm', 'Tell without the Apple', 'Sir Dragonless', 'Grand Magistra Stormgoat', 'Master Firedamp', 'Archangel Undaunted'];
export const erzfeind = i => ERZFEIND[i % ERZFEIND.length] + (i >= ERZFEIND.length ? ` (attempt ${Math.floor(i / ERZFEIND.length) + 1})` : '');
export const warnung = (h, wach) => h.difficulty === 0 ? 'Heroes: peaceful' : h.heroes > 0 ? `${h.heroes} ${h.heroes > 1 ? 'heroes' : 'hero'} ${wach ? 'in the dungeon' : h.heroes > 1 ? 'gathering' : 'at the entrance'}${h.nachhut ? `, ${h.nachhut} more coming` : ''}${h.bands > 1 ? `, ${h.bands} groups` : ''}`
  : h.waveIn < 300 ? 'Heroes: any moment' : h.waveIn < 1200 ? 'Heroes: very soon' : h.waveIn < 3000 ? 'Heroes: in a few minutes' : 'Heroes: quiet for now';
export const DREHEN = ['Left', 'Right'];
export const DREH_INFO = (l, r, n) => `Hold Ctrl and move the mouse: rotate and tilt. Also with ${l} and ${r}. ${n}: straighten.`;
export const DIAGNOSE = ['', 'without outlines', 'without dithering', 'without glow', 'without textures', 'without light', 'without corner shadows'];
export const ZAUBER_INFO = { feuer: 'Flies where you look or at the locked target.', segen: 'Heals you and creatures nearby.', welle: 'Hurls heroes back and slows them.' };
export const RUF = f => f < 8 ? 'Rumor' : f < 20 ? 'Spooky Tale' : f < 38 ? 'Scourge' : f < 60 ? 'Terror of the Realm' : f < 85 ? 'Public Enemy' : 'Legend';
export const RUF_GRUND = ['Your wealth', 'The size of the dungeon', 'Released heroes', 'Escaped thief', 'Missing heroes', 'All stays quiet', 'Broken heroes', 'Escaped heroes'];
export const LAGE = { 32: 'Is afraid and running', 64: 'Blessed: a quarter less damage', 128: 'Cursed: slow and weak', 256: 'In a blood frenzy' };
export const WARE = ['gear', 'mushrooms', 'meat', 'a corpse', '', 'wet weed', 'dried weed', 'fertilizer', 'a tray'];
export const PLATZ = ['Weapon', 'Helmet', 'Armor', 'Ring', 'Shield', 'Boots', 'Belt', 'Gloves', 'Amulet'];
export const TUERBONUS = (zu, offen) => `Doors: +${zu}% effectiveness${offen ? `, ${offen} ${offen > 1 ? 'openings are' : 'opening is'} still without one` : ', all sealed'}.`;
export const TUERTIPP = 'A door right at the opening adds up to 15% effectiveness.';
export const GRIFF_FOLGE = { 1: 'Drop here.', 2: 'Drop for training.', 3: 'Drop for research.', 4: 'Put to work at the anvil.', 5: 'Put to work at the workbench.', 6: 'Put to bed.', 7: 'Drop for a meal.', 8: 'Send to the party.', 9: 'Strap onto the device. The gear falls to the floor, and so does the mood.', 11: 'Dismiss through the rift. Forever.',
  20: 'Lock up in the cell.', 21: 'Torture until broken.', 23: 'Turn into hero meat. Immediately.', 24: 'Set free. They will talk about you up there.', 25: 'Leave lying unconscious.', 26: 'Butcher. The gear is left over. Friends will rage and eat it all the same.',
  30: 'Put down here.', 31: 'Store.', 33: 'Put on this creature.', 34: 'Feed to this creature.',
  40: 'There is no room left here.', 41: 'That does not work here.', 42: 'There is nothing more to be had from this one.', 43: 'This floor has no connection to the Heart.', 44: 'Butchering is only done in the Butchery.', 45: 'Someone is standing in the doorway.' };
export const GEFANGEN = 'Prison: lock up. Torture Chamber: break. Butchery: meat. Open floor or stairs: set free.';
export const WESEN = [null, ['Lazy', 'Works more slowly and likes to rest.'], ['Diligent', 'Works faster and rarely rests.'], ['Greedy', 'Demands a bigger bonus, but enjoys it twice as much.'], ['Gluttonous', 'Gets hungry faster.'], ['Cowardly', 'Backs out of fights early.'], ['Daredevil', 'Never backs down, not even when wounded.'], ['Hot-tempered', 'Quick to pick a fight.'], ['Sociable', 'Makes friends easily. Gets gloomy when alone.'], ['Loner', 'Dislikes crowds.'], ['Vain', 'Cannot take a slap or a refusal.'], ['Loyal', 'Calms down quickly.'], ['Resentful', 'Never forgets a feud.']];
export const WUNSCH = [null, ['Wants a bonus', 'Click Pay bonus in the profile.'], ['Wants hero meat', 'Drop meat or a corpse on them, or let the Tavern roast some.'], ['Wants to party', 'Drop them in the Tavern with gold in their purse.'], ['Wants better gear', 'They look for it in the Armory themselves. Heroes bring supplies.'], ['Wants to fight', 'The next hero they run into will do.'], ['Wants an enemy gone', 'Dismiss the rival through the rift or see to it that they make up.'], ['Wants weed', 'Set the lever in the Drying Room to Bar. They will smoke in the Tavern as soon as there is some on the table.']];
const NAMEN = {
  1: ['Crumb', 'Spade', 'Grubble', 'Podge', 'Nudge', 'Gnash', 'Hobble', 'Suckle', 'Shaggy', 'Mole', 'Pebble', 'Pumple', 'Shovel', 'Burrow', 'Sludge', 'Lump', 'Stumble', 'Whoosh', 'Tassel', 'Knobble', 'Morsel', 'Newt', 'Patch', 'Plinth', 'Puddle', 'Murkle', 'Patter', 'Mud', 'Scurry', 'Gnarl', 'Stubby', 'Crust', 'Shiver', 'Hoppy', 'Mucky Pup', 'Cart', 'Clayman', 'Weed', 'Callus', 'Rumble'],
  2: ['Gorrak', 'Hurz', 'Growl', 'Scratch', 'Olmbottom', 'Scrabb', 'Murgle', 'Thud', 'Horrek', 'Tinder', 'Grulm', 'Boulder', 'Knorrak', 'Bolt', 'Tromp', 'Snork', 'Grobach', 'Rump', 'Blockhead', 'Kragg', 'Whump', 'Bristle', 'Gnurr', 'Smack', 'Rupert', 'Chunk', 'Humbug', 'Drumm', 'Scruff', 'Basher', 'Belch', 'Oxfoot', 'Brock', 'Stomp', 'Gurgle', 'Balgrund', 'Neckroll Rolf', 'Rind', 'Roughbeard', 'Clobber'],
  3: ['Morla', 'Stinkcap', 'Fung', 'Sporella', 'Muckle', 'Gilla', 'Swarmghost', 'Truffle', 'Mouldred', 'Bulbfoot', 'Redcap', 'Mycel', 'Slimeling', 'Puffball', 'Milkcap', 'Spongebert', 'Musty', 'Russula', 'Knightcap', 'Honeycap', 'Inkie Linda', 'Witch\'s Egg', 'Rotbert', 'Velvetfoot', 'Parasol', 'Jelly', 'Polypore', 'Mildewia', 'Tuber', 'Wrinkletin', 'Waxcap', 'Shagbert', 'Inkling', 'Morella', 'Moista', 'Bulge', 'Bonnet', 'Fieldling', 'Veilina', 'Dungbert'],
  4: ['Azgarath', 'Malgor', 'Brandur', 'Skorrath', 'Ignazar', 'Vulcanis', 'Baalruk', 'Drazgul', 'Ashmar', 'Pyrrhox', 'Morgrim', 'Wrathdar', 'Beliaroth', 'Embermar', 'Slaggur', 'Asmogar', 'Infernax', 'Smoketooth', 'Magmaron', 'Hadrokk', 'Sulfurion', 'Abaddrak', 'Coalmar', 'Cinnabar', 'Purgolath', 'Lavagor', 'Molochar', 'Burnwin', 'Brimstone Bill', 'Orcusmar', 'Xarathul', 'Gehennar', 'Lohengrin', 'Sparkazar', 'Cremator', 'Damnatrix', 'Uzgoroth', 'Belzemar', 'Nephrakk', 'Smoldan'],
  5: ['Brother Godless', 'Malachi', 'Severin', 'Prior Black', 'Nicodemus', 'Ambrose', 'Zachary', 'Valentinian', 'Abbot Gloom', 'Casimir', 'Hieronymus', 'Balthazar', 'Father Doubt', 'Brother Curse', 'Dean Night', 'Cyprian', 'Ignatius', 'Brother Raven', 'Deacon Ash', 'Canon Crow', 'Theophilus', 'Eusebius', 'Father Derangement', 'Brother Heretic', 'Anselm', 'Prior Mould', 'Basil', 'Brother Sting', 'Pancras', 'Vicar Mischief', 'Tertullian', 'Father Faint', 'Brother Ink', 'Honorius', 'Canon Darkness', 'Lawrence', 'Ex-Bishop Bruno', 'Brother Bit-on-the-Side', 'Cassian', 'Father Coldwater'],
  6: ['Rivetmar', 'Rustgunda', 'Anvil', 'Ironhard', 'Bolts', 'Hinge', 'Creak', 'Pliers', 'Hammerlinda', 'Tinbert', 'Screwald', 'Tinderick', 'Clamp', 'Slagbert', 'Flange', 'Nail Fred', 'Nuts Norman', 'Forgelyn', 'Glowbert', 'Burr', 'Filegunda', 'Anchor Carl', 'Rattlebert', 'Oilcan', 'Steel Hans', 'Chipper', 'Wedgehard', 'Tin Trudy', 'Rivet Fred', 'Warp', 'Brickbert', 'Copper Kurt', 'Clapper', 'Weld Seam', 'Rusthilda', 'Thread', 'Hardmut', 'Spindle', 'Piston Seizure', 'Soldermar'],
  7: ['The Forgotten One', 'Cell Nine', 'Chainfred', 'The Silent One', 'Paleface', 'Lifer', 'Sigh', 'The Last One', 'Lockup', 'Ragged Hans', 'Wan', 'Nobody', 'Gridley', 'Number Six', 'The Innocent One', 'Beanpole', 'Tally Mark', 'Whimper', 'The Misfiled One', 'Knock Code', 'Defenestration', 'Lightless', 'The Walled-in One', 'Shudder', 'Rattling Carl', 'Bleachard', 'The Snowed-in One', 'Silhouette', 'Bread and Water', 'The Pardoned One', 'Chalkface', 'Mouldbreath', 'Corrosion', 'Cell Thirteen', 'Chalk Line', 'The Overlooked One', 'Clankfred', 'Solitary', 'Little Soul', 'Half-Forgotten'],
  8: ['Whipka', 'Baroness Ouch', 'Miss Pinch', 'Madame Laces', 'Lady Welt', 'Countess Woe', 'Mistress Helga', 'Contessa Clamp', 'Leda', 'Doctor Thorn', 'Mistress Maud', 'Sister Strict', 'Madame Cane', 'Matron Merciless', 'Princess Shackle', 'Miss Switch', 'Lady Lacquer', 'Abbess Yowch', 'Governess Gertie', 'Madame Heel', 'Tsarina Duress', 'Director Knout', 'Lady Latex', 'Mother Superior Hard', 'Duchess Thwack', 'Madame Bodice', 'Signora Sorrow', 'Countess Crop', 'Freifrau von Torture', 'Miss Fine', 'Leather Lottie', 'Madame Measure', 'Baroness Bite', 'Auntie Reproach', 'Lady Leash', 'Mistress Mia', 'Mrs. Sternfield', 'Madame Migraine', 'Princess Pain', 'Dungeon Kate'],
  9: ['Urgosh', 'Grushka', 'Bolgur', 'Shragga', 'Mugrah', 'Scar', 'Hackmaw', 'Thresh', 'Gnarok', 'Bonebite', 'Vargha', 'Redeye', 'Ugruk', 'Toothbreak', 'Hitter', 'Brakka', 'Morgosh', 'Krull', 'Haxxa', 'Orgbeard', 'Piggo', 'Gorbash', 'Bloodsnout', 'Dozy', 'Drushka', 'Clubrick', 'Skullhewer', 'Nogrob', 'Cleave-Axe', 'Grimmork', 'Zerra', 'Brokenose', 'Hordulf', 'Skragg', 'Munch', 'Balgrash', 'Grumblax', 'Tusk', 'Fist Hans', 'Urrgh'],
  10: ['Walpurga', 'Toadlinda', 'Mother Gall', 'Isgard', 'Hemlock', 'Mandrake', 'Cousin Warty', 'Nightshade', 'Belladonna', 'Grimhilda', 'Deadly Cherry', 'Mechthild', 'Aunt Mould', 'Rabea', 'Eulalia', 'Mother Snot', 'Henbane', 'Gundel', 'Foxglove', 'Auntie Death', 'Xanthippe', 'Bone Lizzie', 'Cousin Bitter', 'Lilith', 'Toadruth', 'Wartilda', 'Hecuba', 'Yulenight', 'Trudy Drear', 'Broom Barbie', 'Cobwebby', 'Sibyl', 'Herbal Connie', 'Mother Mischief', 'Vervain', 'Hexen Liz', 'Cunegund', 'Oakgall', 'Sister Sulfur', 'Morgana of the Moor'],
  11: ['Alp', 'Gloom', 'Mahra', 'Sleepthief', 'Blackmane', 'Dread', 'Midnight', 'Hoofbeat', 'Lightless', 'Shadowstep', 'Oppressor', 'Darksteed', 'Cold Sweat', 'Ravenhoof', 'Mistmane', 'Mourning Veil', 'Witch\'s Ride', 'Darkness', 'Leadhoof', 'Sleepless', 'Danse Macabre', 'Chatterteeth', 'Gravebreath', 'Mahrtin', 'Nightwind', 'Funeral March', 'Fallowmane', 'Coffin Lid', 'Skittish', 'Melancholy', 'Unrest', 'Neverwake', 'Ashhoof', 'Revenant', 'Bleaksteed', 'Soulstable', 'Coalraven', 'Starless', 'Apocalypse Pony', 'Albertina'],
  12: ['Quickfingers', 'Rasko', 'Rascal', 'Eddie the Knife', 'Nip', 'Picklock', 'Dart', 'Scoundrel', 'Crook', 'Slit', 'Knuck', 'Longears', 'Pursecut', 'Nick Nicholas', 'Dagger Gert', 'Creeper', 'Smartypants', 'Moth', 'Pocket Max', 'Weasel', 'Mouser', 'Short Shrift', 'Softstep', 'Cardsharp', 'Hooded Carl', 'Silvertongue', 'Wiry', 'Break-in Ernie', 'Shadow Louie', 'Barefoot', 'Harry the Fence', 'Swindler', 'Long Leash', 'Stiletto', 'Backdoor', 'Knave', 'Marked Card', 'Foxhole', 'Traceless', 'Charlie Claw'],
  13: ['Sir Mordrick', 'Aldric', 'Wulfram', 'Ravenstone', 'Sir Gallus', 'Tancred', 'Hagen', 'Sir Nameless', 'Eberwin', 'Isenbart', 'Sir Remorse', 'Gernot', 'Sir Oathbreak', 'Gawain the False', 'Volkmar', 'Black Bertram', 'Sir Lancelost', 'Dietrich of Below', 'Falconhay', 'Sir Rusty', 'Sir Mourning Band', 'Gunther', 'Sir Breach', 'Conrad Lackland', 'Hartwig', 'Sir Dismal', 'Rupert', 'Count Grim', 'Sir Treason', 'Brun', 'Ortwin', 'Sir Soulless', 'Sir Fallfromgrace', 'Arnulf', 'Sir Grailless', 'Baldur', 'Sir Turnback', 'Lothar', 'Sir Cain', 'Mordwin'],
  16: ['Tom', 'Dick', 'George', 'Guy', 'Ulric', 'Hans', 'Nicholas', 'Gotz', 'Rupert', 'Bastian', 'Mitch', 'Peter', 'Balzer', 'Leonard', 'Conny', 'Wendel', 'Andrew', 'Fritz', 'Harry', 'Matthew'],
  17: ['Falk', 'Robin', 'Birch', 'Alder', 'Huntsman', 'Hubert', 'Stalk', 'Silvan', 'Heron', 'Lynx', 'Forrest', 'Wayland', 'Hawk', 'Redbeard', 'Maurice', 'Yew', 'Hasso', 'Spoor', 'Marten', 'Tell'],
  18: ['Fipps', 'Mousie', 'Luke', 'Smith', 'Magpie', 'Rolf', 'Kneebend', 'Nepomuk', 'Twine', 'Nimblebert', 'Tim', 'Squeak', 'Jingle', 'Bodo', 'Finger Hans', 'Muscles', 'Pilfer', 'Ralphie', 'Loose Change', 'Dipper'],
  19: ['Agnes', 'Hildegard', 'Barbara', 'Odile', 'Clara', 'Magda', 'Apollonia', 'Theresa', 'Gertrude', 'Martha', 'Notburga', 'Elizabeth', 'Frances', 'Walburga', 'Lioba', 'Ursula', 'Adelaide', 'Monica', 'Ruth', 'Cecilia'],
  20: ['Tunnel Carl', 'Thump', 'Bergfried', 'Mallet', 'Hewer', 'Caspar', 'Pitlamp', 'Foreman', 'Firedamp Hans', 'Ironbert', 'Shaft', 'Sledge', 'Miner Rolf', 'Drillbert', 'Seam', 'Slagheap', 'Good Luck', 'Barthel', 'Pit Prop', 'Pebblebert'],
  21: ['Philippa', 'Seraphina', 'Aurelia', 'Ismene', 'Sparkhilda', 'Valeria', 'Constance', 'Lucretia', 'Magistra Lightning', 'Esmeralda', 'Theodora', 'Celestine', 'Ophelia', 'Rosamund', 'Cordula', 'Melisande', 'Beatrix', 'Fulgentia', 'Sidonia', 'Penelope'],
  22: ['Godfrey', 'Cunibert', 'Leonhard', 'Roland', 'Godehard', 'Theophil', 'Amandus', 'Pius', 'Clement', 'Siegbert', 'Benedict', 'Albrecht', 'Florian', 'Raymond', 'Meinrad', 'Constantine', 'Adalbert', 'Boniface', 'Saint Egbert', 'Trustgod'],
  23: ['Charlie', 'Otto', 'Frank', 'Willy', 'Emil', 'Irvin', 'Horace', 'Anton', 'Bernie', 'Derek', 'Egon', 'Gus', 'Henry', 'Joe', 'Kurt', 'Ludwig', 'Norbert', 'Paul', 'Rudy', 'Theo'],
  24: ['Sir Cunibert', 'Percival', 'Erec', 'Ywain', 'Wigald', 'Gawain', 'Sir Hubris', 'Engelbert', 'Gahmuret', 'Sir Noblemind', 'Friedhelm', 'Eckehard', 'Sir Shinystone', 'Lancelot the Little', 'Hartmann', 'Sir Horseless', 'Berthold', 'Sir Boast', 'Walter', 'Tristan'],
  25: ['Father Anselm', 'Brother Not-Tuck', 'His Reverence', 'Father Pius', 'Chaplain Chime', 'Father Browner', 'Brother Luke', 'Parson Hallow', 'Not Father Ralph', 'Deacon Dominic', 'Brother Jacob', 'Father Gabriel', 'Pastor Thunder', 'Vicar Guy', 'Brother Benno', 'Father Leopold', 'Prelate Pomp', 'Father Severus', 'Brother Martin', 'Chaplain Cross'],
  26: ['Uriel', 'Raphael', 'Ariel', 'Haniel', 'Jophiel', 'Zadkiel', 'Cassiel', 'Remiel', 'Sariel', 'Anael', 'Phanuel', 'Barachiel', 'Jeremiel', 'Selaphiel', 'Azrael', 'Camael', 'Raziel', 'Muriel', 'Nathanael', 'Daniel'],
  27: ['Michael', 'Gabriel the Great', 'Metatron', 'Sandalphon', 'Seraphiel', 'Uriel Flamesword', 'Israfel', 'Chamuel the Hard', 'Raguel', 'Zerachiel'],
  28: ['Stardust', 'Sugarhoof', 'Rainbowina', 'Glitterhorn', 'Lightmane', 'Snow White', 'Silvertail', 'Clouddance', 'Little Moonbeam', 'Princess Neigha', 'Sparklehoof', 'Sunstroke', 'Chastity', 'Powdered Sugar', 'Heartbreaker', 'Saint Oats', 'Rosehoof', 'Wonderful', 'Innocence', 'Tooth Fairy'],
};
const BEI = ['the Elder', 'the Younger', 'the Second', 'the Unwashed', 'the Toothless', 'the One-Armed', 'the Greedy', 'the Sleep-Deprived', 'the Forgetful', 'the Pale', 'the Bald', 'the Loud', 'the Cross-Eyed', 'the Lousy', 'the Know-It-All', 'the Unteachable', 'the Sooty', 'the Limping', 'the Hunchbacked', 'the Singed', 'the Stinking', 'the Taciturn', 'the Cursed', 'the Unbaptized', 'the Excommunicated', 'the Bribable', 'the Second-to-Last', 'the Indigestible',
  'One-Ear', 'Scarface', 'from the Deep', 'Crooked Tooth', 'Iron Stomach', 'Bonebreaker', 'Ratfriend', 'from Next Door', 'without Remorse', 'with the Spoon', 'from the Third Hole', 'Half-Dead', 'Crookback', 'Nosebone', 'Black Pudding', 'from the Confessional', 'on Probation', 'Wart King', 'Seven Fingers', 'Candle Eater', 'Coffin Nail', 'Bell\'s Bane', 'Incense Allergy', 'Double Chin', 'of the Potter\'s Field', 'Crown of Thorns'];
const BEI_HELD = ['the Pious', 'of Church Square', 'the Brave', 'from Little Prayerham', 'the Self-Appointed', 'of the Holy Chair Leg', 'the Immaculate', 'from the Third Row', 'the Confident', 'with a Doctor\'s Note', 'the Highly Praised', 'of and to', 'the Dead Honest', 'of Abbey Hill', 'the Hasty', 'on the Lord\'s Errand'];
/** Gleiche Auswahl wie im Deutschen, damit ein Name beim Umschalten seine Übersetzung bekommt */
export function rufname(id, kind) {
  const l = NAMEN[kind];
  if (!l) return EINHEIT[kind];
  const { nr, bei } = DE.namenswahl(id, l.length), n = l[nr];
  if (/ /.test(n) || bei < 0) return n;
  return kind > 15 ? `${n} ${BEI_HELD[bei % BEI_HELD.length]}` : `${n} ${BEI[bei % BEI.length]}`;
}
/** Rufname ohne Beinamen, für enge Stellen */
export const kurzname = n => n.split(/ (?=the |from |of |with |without |on |One-Ear|Scarface|Crooked T|Iron S|Bonebreaker|Nosebone)/)[0];
export const bande = v => v >= 70 ? 'inseparable' : v >= 40 ? 'buddies' : v > 0 ? 'get along well' : v <= -70 ? 'mortal enemies' : v <= -40 ? 'enemies' : 'avoid each other';
/** Balken im Steckbrief */
export const WERTE = { erfahrung: 'Experience', satt: 'Fullness', ausgeruht: 'Rested', laune: 'Mood', trotz: 'Defiance', sucht: KRAUT.bar };
export const LASTEN = ['light: long, fast roll', 'medium: normal roll', 'heavy: sluggish roll, little protection'];
export const MARKEN = { elite: 'Elite fighter: tougher than ordinary heroes and well protected against elements.', gesegnet: 'Still standing on blessed ground and invulnerable.', fallen: p => p >= 100 ? 'Traps cannot harm this one.' : `Traps are only ${100 - p}% effective.`, fuehrt: 'Leads this hero group. If the leader falls in melee, the others lose their heads for a moment.', eifer: 'Freshly disciplined: works and runs faster.', stoert: 'A Grubber is scurrying about and getting in the way.' };
export const ERKLAERT = {
  feld: ['The edge of the world. This is as far as it goes.', 'Mark it with the Dig tool and Grubbers will clear it. About two seconds of work per tile.', 'Grubbers take the gold to Treasuries or to the Heart. If there is no room, it stays where it is. Once stored, nobody has to carry it again: wages, income and expenses make the piles grow and shrink.', 'Yields gold endlessly and never disappears. Worth a dedicated team of Grubbers.', 'Grubbers reinforce walls along claimed floor on their own. They make rooms better and ceilings higher.', 'Grubbers cover it with paving and veins as soon as it borders your realm.', 'Your floor. Rooms and traps can only be built here, and only this floor is connected to the Heart by veins.', 'Whoever wades through gets slower. Flyers do not mind.', 'Nobody gets through. Filling it in makes it walkable. Lairs right next to it attract Demons.', 'The center of everything. It stores gold, refills your healing potions, slowly heals by itself and calls all creatures as soon as an enemy is only one tile away. Grubbers only join the fight when it beats at half strength. Shortly before the end it rears up once per attack. Its pulse rises when heroes are near. Its veins sense heroes.', 'Creatures come out of it, even if no nest is free at the moment. Those who find none soon become unhappy. Which ones come depends on your rooms. Newcomers go to the Heart first and swear their oath. Drop a creature on it and it leaves forever.', 'Hero groups come from here. A prisoner you drop here is free at once. The ground within two tiles is blessed: no traps, no rooms, no filling in, and whoever gathers there is invulnerable.', '', '', 'Slowly mends by itself. Grubbers repair it faster.', 'Slowly mends by itself. Grubbers repair it faster.'],
  adern: 'Veins connect every room to the Heart. Black pulses in them run from heroes to the Heart and reveal where they are.',
  gold: g => `${g} gold is lying around. Grubbers will collect it as soon as there is room. The hand does not touch it.`,
  leiche: ['Remains', 'Grubbers throw them on the Compost, where they turn into fertilizer. Without a Compost they rot away after three minutes, or someone hungry helps themselves. Archangels would revive heroes.'],
  ware: { 0: 'Piece of loot. Grubbers take it to the Armory or to the Heart. Dropped on a creature, it is put on if it is better.', 1: 'Raw mushrooms. Belong in the Pantry, they taste better cooked.', 2: 'Hero meat. Hangs in the Butchery and then goes to the Tavern as a roast. Everyone loves it.', 3: 'Remains. Belong on the Compost.', 7: 'Fertilizer. Belongs in the Growroom: it makes weed grow almost three times as fast and turns it premium.', 5: 'Freshly harvested weed. Has to go on the line in the Drying Room.', 6: 'Dried weed. Goes to the heroes or to the Tavern, depending on the lever. You can also take it to either by hand.' },
  lord: ['Dungeon Lord', 'That is you. Use the key for "Control the Lord" to walk yourself.'],
};
const STUECK = [
  [],
  ['Cooking Pot', 'Iron Hat', 'Great Helm', 'Parade Helm', 'Predecessor\'s Crown'],
  ['Leather Jerkin', 'Chainmail', 'Breastplate', 'Plate Armor', 'Dragonskin'],
  ['Curtain Ring', 'Copper Ring', 'Signet Ring', 'Ruby Ring', 'Death Ring'],
  ['Barrel Lid', 'Wooden Shield', 'Crested Shield', 'Tower Shield', 'Skull Shield'],
  ['Slippers', 'Leather Boots', 'Iron Shoes', 'Plated Boots', 'Shadow Boots'],
  ['Rope', 'Leather Belt', 'Studded Belt', 'Chain Belt', 'Titan\'s Girdle'],
  ['Mittens', 'Leather Gloves', 'Chain Gloves', 'Gauntlets', 'Claw Gloves'],
  ['Bone Pendant', 'Copper Amulet', 'Moon Amulet', 'Blood Amulet', 'Heart Amulet'],
];
const PRAEFIX = ['', 'Cruel', 'Hardened', 'Tough', 'Glowing', 'Swift', 'Unyielding', 'Steadfast'];
const SUFFIX = ['of the Bear', 'of Long Breath', 'of the Deep', 'of the Leech', 'of Haste', 'of Healing', 'of the Hangman'];
const VORNAME = ['Bloody', 'Silent', 'Last', 'Cold', 'Eternal', 'Black', 'Hungry', 'Pallid', 'Bitter', 'Rusty', 'Deaf', 'Grim'];
const NACHNAME = [['Bite', 'Wrath', 'Judge', 'Thorn'], ['Gaze', 'Skull', 'Guardian', 'Dream'], ['Dungeon', 'Mantle', 'Coffin', 'Solace'], ['Vow', 'Circle', 'Bond', 'Spark'], ['Bulwark', 'Defiance', 'Bolt', 'Gravestone'], ['Tread', 'Walk', 'Path', 'Dance'], ['Hold', 'Strangler', 'Knot', 'Hunger'], ['Grip', 'Handshake', 'Lever', 'Plunder'], ['Anchor', 'Pulse', 'Oath', 'Farewell']];
export const WAFFENART = ['Sword', 'Greatsword', 'Mace', 'Spear', 'Daggers'];
export const WAFFENART_INFO = ['balanced', 'slow, wide, knocks down', 'breaks shields', 'long thrusts', 'fast, strong from behind'];
const WAFFEN = [
  ['Rusty Blade', 'Sword', 'Knight\'s Sword', 'Rune Blade', 'Kingslayer'],
  ['Notched Sword', 'Two-Hander', 'Executioner\'s Sword', 'Rune Cleaver', 'Demon Sword'],
  ['Spiked Club', 'Mace', 'Flanged Mace', 'Rune Hammer', 'Skullcrusher'],
  ['Pike', 'Spear', 'Halberd', 'Rune Spear', 'Dragonsticker'],
  ['Kitchen Knives', 'Daggers', 'Assassin\'s Daggers', 'Rune Daggers', 'Shadow Teeth'],
];
export function gegenstand(i) {
  const name = (i.slot ? STUECK[i.slot] : WAFFEN[(i.name ?? 0) % 5])[Math.max(0, Math.min(4, i.tier - 1))];
  if (i.rarity === 2) return `${VORNAME[i.name % 12]} ${NACHNAME[i.slot][(i.name / 12 | 0) % 4]} (${name})`;
  const pre = i.affix.find(a => a[0] < 8), suf = i.affix.find(a => a[0] > 7);
  return `${pre ? PRAEFIX[pre[0]] + ' ' : ''}${name}${suf ? ' ' + SUFFIX[suf[0] - 8] : ''}`;
}
const pz = v => Math.round(v * 100) + '%', ganz = v => String(Math.round(v));
const AFFIX = [null, v => `+${pz(v)} damage`, v => `+${pz(v)} armor`, v => `+${ganz(v)} stamina`, v => `+${pz(v)} spell power`, v => `+${pz(v)} attack speed`, v => `+${ganz(v)} poise`, v => `+${pz(v)} blocking`,
  v => `+${ganz(v)} life`, v => `+${pz(v)} stamina recovery`, v => `+${pz(v)} mana recovery`, v => `${pz(v)} life steal`, v => `+${pz(v)} movement speed`, v => `+${(v * 20).toFixed(1)} life per second`, v => `+${pz(v)} damage on counters`];
export const elementZeile = i => !i.elem ? '' : i.slot ? `${Math.round(i.spark * 100)}% protection from ${ELEMENT[i.elem].toLowerCase()}` : `+${Math.round(i.spark * 100)}% damage as ${ELEMENT[i.elem].toLowerCase()}. ${ELEMENT_INFO[i.elem]}`;
export const affix = (t, v) => AFFIX[t](v);
export const WIRKUNG = [m => `+${pz(m * .18)} damage`, m => `+${ganz(m * 14)} life`, m => `+${pz(m * .1)} armor`, m => `+${pz(m * .07)} spell power`, m => `Blocks ${pz(Math.min(.95, .58 + .06 * m))} of the damage`, m => `+${(m * 1.2).toFixed(1)}% movement speed`, m => `+${ganz(m * 5)} stamina`, m => `+${ganz(m * 2)}% attack speed`, m => `+${pz(m * .1)} mana, +${(m * .12).toFixed(1)} life per second`];
export const STUFE = ['Peaceful', 'Easy', 'Normal', 'Hard', 'Nightmare'];
export const STUFE_INFO = ['No attacks. Current groups withdraw immediately.', 'Smaller groups, longer breaks.', 'The way it is meant to be.', 'Bigger groups, shorter breaks.', 'For people with a very good dungeon.'];
export const laune = m => m > 75 ? 'splendid' : m > 50 ? 'content' : m > 25 ? 'grumpy' : 'about to quit';
export const SCHANKRAUM = { zu: 'Closed: the Tavern needs an area of at least 5 x 5 tiles.', 1: 'Taproom', 2: 'Passage behind the bar', 3: 'Bar with bottle shelf', 4: 'Bar with barrels', 5: 'Stove with soup cauldron', 6: 'Grill with rotating spit' };
export const PREMIUM = 'Premium';
export const SCHAEDEL = n => [`${n} ${n === 1 ? 'wave' : 'waves'} survived`, 'Every leader leaves something here: the skull if they fell, otherwise at least the helmet. Ten make a pyramid.'];
export const AUFTRITT = { neu: 'New to the dungeon', held: 'At the head of the heroes', halten: 'Hold Space to skip' };
export const VORSPANN = { 2: 'Won over the bouncer at the rift. The bouncer is now looking for his teeth.', 3: 'Brings spores, moisture and a sense of well-being.', 4: 'Lava in the neighborhood, who could resist?', 5: 'Handed in his notice to the Church. In writing, in blood.', 6: 'Asks about the forge first and about the beer second.', 7: 'Knows every cell from the inside and wants one with a view.', 8: 'Needed only one look to declare the torture benches too low.', 9: 'Heard there was fighting here. Correct.', 10: 'Comes with her own cauldron and other people\'s frogs.', 11: 'Where it walks, even the stones have bad dreams.', 12: 'Was already inside before anyone opened the door.', 13: 'One oath broken, one vacancy.' };
export const VORSPANN_HELD = ['The oath sworn: this Heart will not beat much longer.', 'Holy water, steel and a song on the lips.', 'Promised absolution by the bishops, in advance.', 'Behind them, a whole town is praying. Ahead of them, there is you.'];
export const NOTBILD = n => n > 0 ? 'The browser cannot provide 3D graphics right now. Until then the game continues in a simple view, and full graphics will return by themselves.' : 'The graphics card has taken its leave. The picture is being rebuilt, the game continues.';
export const CHRONIK = [
  ['The Dungeon', 'Playing time', 'Points', 'Territory', 'Dug out', 'Filled in', 'Grand vaults', 'Notoriety'],
  ['Heroes', 'Hero groups', 'Biggest wave', 'Got close to the Heart', 'Heroes defeated', 'Leaders fallen', 'Archenemies defeated', 'Skulls and helmets at the Heart', 'Taken prisoner', 'Broken under torture', 'Set free'],
  ['Weed', 'Grown', 'of which premium', 'Exported', 'of which premium', 'Smoked', 'of which premium', 'Export revenue', 'Corpses on the Compost', 'Fertilizer produced'],
  ['Economy', 'Total income', 'Mined', 'Tavern revenue', 'Soup and beer served', 'Hero meat served', 'Prisoners butchered', 'Wages paid', 'Stolen', 'Items forged'],
  ['Your People', 'Came through the rift', 'Level-ups', 'Knocked unconscious', 'Rescued to bed', 'Lost', 'Left in frustration', 'Brawls', 'Deaths of the Lord'],
];
export const EINHEITSWORT = { felder: 'tiles', koepfe: 'heads', gruppen: 'groups', buendel: 'bundles', tueten: 'joints', gold: 'gold', saecke: 'sacks' };
export const UI = {
  sprache: 'Language',
  tasten: { Space: 'Space', Arrow: 'Arrow ' },
  autoStand: 'Autosave',
  standInfo: s => `${s.min} min played, ${s.wellen} hero groups, map ${s.n} x ${s.n}`,
  grund: r => ({ basis: 'turned off with ?basis=1', kopf: 'page is not cross-origin isolated (COOP/COEP missing)' })[r] ?? `could not start threads: ${r}`,
  messwerte: ['Frame rate', 'CPU per frame', 'Draw calls', 'Chunks', 'Tick', 'Units', 'Threads', 'Memory', 'Internal', 'GPU'],
  dreiecke: 'triangles',
  chunks: (n, alle, neu) => `${n} of ${alle} visible, ${neu} rebuilt last`,
  einheiten: (n, lost, fest) => `${n}, lost ticks ${lost}, stuck ${fest}`,
  kerne: n => `cores according to browser: ${n}`,
  ausgabe: 'output',
  messlauf: ['Units', 'Frame rate', 'Tick', 'No rendering', 'Draw calls', 'Memory', 'Lost ticks', 'Threads', 'Image', 'GPU'],
  aufFeldern: n => `${n} on 128 x 128 tiles`,
  ziel: { fps: '(target 60 FPS)', tick: '(target below 10 ms on average)', calls: '(target at most 300)', mb: '(target below 500 MB)' },
  software: ' software rendering, does not count',
  vergleich: (a, n, b) => `1 thread ${a} ms, ${n} threads ${b} ms per tick`,
  keinVergleich: 'no comparison, threads not active',
  kerneIst: n => `cores ${n}`,
  auf: 'on',
  beschwoeren: 'Summon another Grubber',
  wuehlerNehmen: 'Take a Grubber in hand',
  herzAnsehen: 'Look at the Heart',
  herz: 'Heart',
  tempo: v => `Speed ${v}x`,
  pauseTipp: 'Pause. You can keep building.',
  ausruestung: 'Equipment',
  kreaturen: 'Creatures',
  nester: 'Nests',
  mahlzeiten: 'Meals',
  bauteile: 'Parts',
  bewusstlose: 'Unconscious. Grubbers carry them to bed.',
  goldTipp: 'Gold and storage in the Heart and Treasuries',
  statistik: 'Statistics',
  menue: 'Menu',
  zerstoert: n => `!${n} destroyed, waiting for gold and parts.`,
  jeFeld: (info, preis) => `${info} ${preis} gold per tile.`,
  fallenPreis: (info, gold, teile) => `${info} ${gold} gold and ${teile} ${teile === 1 ? 'part' : 'parts'}.`,
  egoTipp: 'Get up from the throne and see to it yourself.',
  gerade: 'Straight',
  wuehlerPreis: n => n ? `+1 for ${n}` : '+1 free',
  nKreaturen: n => `${n} ${n === 1 ? 'creature' : 'creatures'}`,
  nNester: n => `${n} ${n === 1 ? 'nest' : 'nests'}`,
  nMahlzeiten: n => `${n} ${n === 1 ? 'meal' : 'meals'} behind the bar`,
  reifePilze: n => `${n} ripe mushrooms`,
  teileVon: (n, max) => `${n} of ${max} parts`,
  krautVorrat: t => `Weed: ${t}`,
  kraut: 'Weed',
  nBewusstlos: n => `${n} unconscious. Grubbers carry them to bed.`,
  bekanntheitIst: t => 'Notoriety: ' + t,
  lordStufe: n => `Dungeon Lord, level ${n}`,
  traenke: (taste, n, max) => `${taste}: Healing potion ${n} of ${max}`,
  gegner: (name, art, stufe, fuehrt) => `${name}, ${art}, level ${stufe}${fuehrt ? ', leader' : ''}`,
  abStufe: n => `, from level ${n}`,
  mausFangen: taste => `Click to capture the mouse. ${taste}: back to the overhead view.`,
  handVoll: 'Left: pick up more. Right: drop, hold to drop one after another.',
  handLeer: 'Left: pick up. Right: Slap of Evil.',
  frageHilfe: 'Click to pin the explanation. The view follows your own creatures. Escape ends this.',
  lordBereit: s => `The Lord will be ready again in ${s} s.`,
  lordZurueck: 'The Lord is on his way back to the throne and vulnerable.',
  pauseHilfe: 'Paused. You can keep planning and building.',
  unerreichbar: n => `${n} ${n > 1 ? 'markings are' : 'marking is'} out of reach (gray).`,
  bekanntheit: 'Notoriety',
  bekanntheitTipp: 'The more notorious you are, the more and the stronger the heroes, but also the more loot.',
  komma: (v, n) => v.toFixed(n),
  handHaelt: (n, max) => `Hand ${n} of ${max}`,
  liegtBewusstlos: 'unconscious',
  gebrochen: 'broken',
  teilsGebrochen: n => `${n}% broken`,
  inZelle: 'in the cell',
  zelleTipp: 'Left: take in hand. Right: profile.',
  gefangene: 'Prisoners',
  gefangeneTipp: 'Click to take them in hand.',
  weitere: n => `and ${n} more`,
  truppStufe: (lv, laune) => `, level ${lv}${laune ? ', ' + laune : ''}`,
  trotzig: 'defiant',
  wunsch: 'wish',
  truppTipp: (lv, m) => `Highest level ${lv}. Worst mood: ${m} of 100. Left: take one in hand, idle ones first. Right: profiles one by one.`,
  schliessen: 'Close',
  nichtMehrDa: 'Gone',
  nichtImDungeon: 'No longer in the dungeon.',
  artStufe: (art, n) => `${art}, level ${n}`,
  wegtragen: 'The unconscious can be carried away by hand.',
  beziehungen: 'Relationships',
  kenntNiemand: 'Does not know anyone here well yet.',
  mag: t => `Likes ${t}.`,
  magNicht: t => `Dislikes: ${t}.`,
  imKampf: 'In Combat',
  fuehrtElement: (e, n, info) => `Wields ${e.toLowerCase()}, ${n}% extra. ${info}`,
  gegenElement: (n, v) => `${v < 1 ? 'Resists' : 'Vulnerable to'} ${n.toLowerCase()} (${v < 1 ? '-' : '+'}${Math.round(Math.abs(1 - v) * 100)}%)`,
  kampfwerte: (d, r, k) => `Damage ${d}, armor ${r}%, defeated: ${k}`,
  soldUndNest: (sold, offen, raum, min) => `Wage ${sold} gold${offen ? `, ${offen} unpaid` : ''}. ${raum ? `Sleeps in the room "${raum}".` : 'Has no nest.'} Here for ${min} min.`,
  inDieHand: 'Take in hand',
  zulageTipp: 'Lifts the mood and eases defiance. Fulfills the wish for a bonus.',
  zulage: n => `Pay bonus, ${n} gold`,
  ort: n => `. Location: ${n}.`,
  verweigert: 'refuses to work',
  wartetNoch: n => `Will wait another ${n} min, then defiance grows.`,
  meldungTipp: 'Right-click shows where that was.',
  allesErledigt: 'All done',
  naechsteSchritte: 'Next Steps',
  ausblenden: 'Hide',
  ausblendenTipp: 'Hide. Can be switched back on in the settings.',
  zeigen: 'Show',
  zurueck: 'Back',
  vorspruch: 'Build a dungeon to be proud of. The heroes will come by themselves.',
  fortsetzen: 'Continue',
  neuerDungeon: 'New Dungeon',
  spielstaende: 'Saved Games',
  einstellungen: 'Settings',
  klein: 'Small, 64 x 64',
  mittel: 'Medium, 96 x 96',
  gross: 'Large, 128 x 128',
  karte: 'Map',
  kartennummer: 'Map number',
  kartennummerTipp: 'Same number, same map',
  wirdGespeichert: 'The current dungeon will be saved automatically first.',
  beginnen: 'Begin',
  weiterspielen: 'Resume',
  heldenRufen: 'Call a hero group now',
  ungeduldig: 'For the impatient',
  schwierigkeitIst: t => `Difficulty: ${t}`,
  messen: 'Measure performance',
  herzZerbrochen: 'The Heart is broken',
  ende: p => `The heroes are now telling everyone it was easy. You are left with ${p} points.`,
  bestenliste: 'High Scores',
  spalten: ['', 'Points', 'Waves', 'Heroes', 'Time', 'Difficulty', 'Date'],
  nochLeer: 'Still empty. A dungeon appears here after its first minute, with its best score.',
  standLaden: 'Load saved game',
  standName: d => `Dungeon, ${d}`,
  name: 'Name',
  speichern: 'Save',
  ohneNamen: 'Unnamed',
  veraltet: '. From an older version, no longer playable.',
  laden: 'Load',
  exportieren: 'Export',
  wirklich: 'Really?',
  loeschen: 'Delete',
  nichtsGespeichert: 'Nothing saved yet. The game saves by itself every two minutes.',
  importieren: 'Import from file',
  tasteDruecken: 'Press a key',
  aufloesung: 'Internal resolution',
  grafikstufe: 'Graphics quality',
  grafikVoll: 'Full',
  grafikMittel: 'Medium, without glow',
  grafikEinfach: 'Simple, without outlines and corner shadows',
  auftritte: 'Introductions of new creatures and leaders',
  ueberspringen: 'Skip',
  lautstaerke: 'Volume',
  umgebung: 'Ambient sound',
  maus: 'Mouse sensitivity',
  spieltempoTipp: 'Applies to the overhead view. You always control the Lord at full speed.',
  spieltempo: 'Game speed at 1x',
  schritteZeigen: 'Show next steps',
  ja: 'Yes',
  nein: 'No',
  tastenKampf: 'Combat Keys',
  tastenKampfTipp: 'Left: slash, repeat for a combo. Left while sprinting: lunge. Left after a roll: rolling slash. Left behind an enemy or at an open guard: counter. Hold right: block.',
  tastenDraufsicht: 'Overhead View Keys',
  tastenZurueck: 'Reset keys',
  dungeonHerz: 'Dungeon Heart',
  herzText: 'It does not fight back. Damage slowly heals by itself. When attacked, it calls all creatures. The Grubbers only come once it beats at half strength.',
  leben: 'Life',
  trophaeen: 'Trophies of defeated archenemies',
  schwierigkeit: 'Difficulty',
  schwierigkeitText: 'Can be changed at any time. Takes effect with the next hero group, Peaceful immediately.',
  gewaehlt: 'Selected',
  waehlen: 'Select',
  adaptiv: 'Adaptive',
  aktuellerWert: v => `Current value: ${v}`,
  adaptivText: 'Adjusts the number, strength and spacing of groups in small steps, depending on how the last fights went. 1.00 is the starting value.',
  an: 'On',
  aus: 'Off',
  gewicht: v => `, weight ${v}`,
  waffenkunst: n => `Weapon art: ${n}`,
  leerTipp: 'Empty',
  leer: 'empty',
  getragen: 'worn',
  besser: 'better',
  schwaecher: 'weaker',
  ablegen: 'Take off',
  anlegen: 'Put on',
  verkaufen: n => `Sell, ${n}`,
  ausruestungLord: 'The Lord\'s Equipment',
  last: (n, max, t) => `Load ${n} of ${max}, ${t}. Stamina carries more.`,
  bewegungen: n => `Moves: ${n}`,
  kunstTaste: (info, taste, mana) => `. ${info} Key ${taste}, ${mana} mana.`,
  lager: n => `Storage, ${n} ${n === 1 ? 'item' : 'items'}`,
  nichtsDabei: 'Nothing here. Heroes drop gear.',
  schwaecheresVerkaufen: 'Sell everything weaker',
  minimapTipp: 'Click to go there, the mouse wheel changes the zoom. You only see heroes on your own territory.',
  notansicht: 'Fallback view without 3D graphics',
  jetztVersuchen: 'Try now',
  grafikGesenkt: 'The graphics card has failed several times. The graphics quality was lowered, you can change that in the settings.',
  handIstVoll: 'The hand is full. Right-click drops something.',
  standKaputt: 'This saved game is damaged or comes from a different version.',
  einThread: t => `The game is running on a single thread: ${t}`,
  dateiUnlesbar: 'This file is not a readable saved game.',
  importiert: ' (imported)',
  speichernFehler: 'Autosave failed: ',
  lordSteigt: n => `The Lord reaches level ${n}.`,
  rast: t => `${t} flies into a rage.`,
  dinge: ['', 'Mushrooms', 'Meat', 'Remains', '', 'Wet Weed', 'Weed', 'Fertilizer', 'Tray'],
  premiumFeucht: 'Wet Premium Weed',
  premiumKraut: 'Premium Weed',
  diagnose: (n, max, t) => `Image diagnosis ${n} of ${max}: ${t}. F4 for the next one.`,
  dazu: n => `Plus ${n} more ${n > 1 ? 'things' : 'thing'} in hand.`,
  markierungLoeschen: 'Clear marking',
  nFelder: n => `${n} ${n === 1 ? 'tile' : 'tiles'}`,
  kosten: n => `Cost: ${n} gold`,
  tuerWaende: 'Doors need walls on two sides.',
  nurFrei: 'Only on free, claimed floor.',
  raecher: 'Avenger: ',
  einheitStufe: (name, n) => `${name}, level ${n}`,
  fuehrt: (t, stark) => `Wields ${t.toLowerCase()}${stark ? ', very powerful' : ''}.`,
  trotzigSatz: '!Defiant.',
  beduerfnisse: (a, b, c) => `Hunger ${a}, fatigue ${b}, mood ${c}`,
  traegtStuecke: n => `Wears ${n} ${n > 1 ? 'pieces' : 'piece'} of gear`,
  traegt: t => `Carries ${t}`,
  berauscht: 'High',
  brauchtKraut: '!Urgently needs weed',
  imBeutel: n => `${n} gold in the purse`,
  traegtGold: n => `Carries ${n} gold`,
  hebelHand: 'You can flip it with the hand.',
  bannerTipp: 'Creatures without urgent needs gather here.',
  bannerWeg: 'Click to remove it.',
  raumWirkung: (n, w) => `${n} tiles, effectiveness ${w}%`,
  goldHier: n => `${n} gold on this tile`,
  belegt: t => `Occupied: ${t}`,
  frei: 'Free',
  fleischHier: n => `${n} of 6 portions of meat hang here`,
  speise: (p, f) => `${p} mushrooms, ${f} meat`,
  imVorrat: (m, k) => `In stock: ${m} meals, ${k} weed`,
  leichen: (n, d) => `${n} of 4 corpses, ${d} ${d === 1 ? 'sack' : 'sacks'} of fertilizer`,
  reif: 'Ripe, waiting for a Grubber',
  waechst: n => `Growing, ${n} of 3`,
  geduengt: 'Fertilized: grows fast and becomes premium',
  ungeduengt: 'No fertilizer: grows slowly, regular weed',
  buendel: (f, t, p) => `${f} ${f === 1 ? 'bundle' : 'bundles'} wet, ${t} dry${p ? `, ${p} of them premium` : ''}`,
  inArbeit: (t, n) => `In progress: ${t}, ${n}%`,
  versorgt: 'The troops are supplied or gold is short.',
  bauteileIst: (n, max) => `Parts: ${n} of ${max}`,
  geraetIst: (t, besetzt) => `${t}, ${besetzt ? 'occupied' : 'free'}`,
  ausholen: 'Room to swing',
  zelleBelegt: 'Cell occupied',
  zelleFrei: 'Cell free',
  pilzeReif: n => `${n} of 3 mushrooms ripe`,
  falleZerstoert: (g, t) => `!Destroyed. Will be bought again for ${g} gold and ${t} ${t === 1 ? 'part' : 'parts'} once no heroes are nearby.`,
  bestellt: 'Ordered. A Grubber will set it up.',
  zustand: n => `Condition ${n}%`,
  herzLeben: (n, max) => `Life ${n} of ${max}. Slowly heals by itself.`,
  keinWeg: '!Out of reach. No Grubber can get there.',
  markiert: 'Marked for digging.',
  wirdGegraben: 'Being dug out.',
  wirdGefuellt: 'Being filled in.',
  goldLiegt: n => `${n} gold is lying around`,
  anfuehrerGefallen: 'Leader fallen',
  messergebnis: 'Benchmark Result',
  kopieren: 'Copy',
  kopiert: 'Copied',
};
