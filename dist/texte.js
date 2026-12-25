// Alle Texte der Oberfläche auf Deutsch. Gegenstück: texte_en.js, gleiche Namen und Reihenfolgen. Umgeschaltet wird in sprache.js.
import { raumname } from './namen.js';
export { raumname };
let salz = 0;
export const raumsalz = v => v === undefined ? salz : (salz = v);
/** Schreibweise von Zahlen und Datum */
export const GEBIET = 'de-DE';
export const TITEL = 'Dungeon Lord';
export const UNTERTITEL = '- in copyright infringement';
export const ALTER = ['Bist du über 18?', 'Ja', 'Nein'];
export const FELD = ['Fels', 'Erde', 'Goldader', 'Edelstein', 'Verstärkte Wand', 'Roher Boden', 'Beanspruchter Boden', 'Wasser', 'Lava', 'Dungeon-Herz', 'Tiefenspalt', 'Treppe zur Oberwelt', 'Holztür', 'Eisentür', 'Holzbarrikade', 'Eisenbarrikade', 'Holztür, abgeschlossen', 'Eisentür, abgeschlossen'];
export const FELD_INFO = ['Nicht abbaubar.', 'Lässt sich abgraben.', 'Liefert Gold.', 'Unerschöpflich, aber zäh.', 'Bremst Helden deutlich.', 'Wartet auf einen Wühler.', '', 'Bremst alle, die hindurchwaten.', 'Unpassierbar.', 'Fällt es, ist alles vorbei.', 'Verbinde ihn mit deinem Reich, dann kommen Kreaturen.', 'Hier kommen Helden herunter.', 'Hält Helden auf, deine Leute nicht. Macht den Raum dahinter wirksamer.', 'Hält Helden sehr lange auf.', 'Helden müssen sie einschlagen oder umgehen. Deine Leute klettern darüber.', 'Wie die Holzbarrikade, hält gut dreimal so lange.', 'Niemand geht hindurch, auch deine eigenen Leute nicht.', 'Niemand geht hindurch, auch deine eigenen Leute nicht.'];
export const RAUM = ['', 'Schatzkammer', 'Schlafplatz', 'Pilzgarten', 'Gym', 'Bibliothek', 'Gefängnis', 'Schlachterei', 'Schmiede', 'Waffenkammer', 'Speisekammer', 'Wirtschaft', '', 'Folterkammer', 'Growroom', 'Trockenraum', 'Kompost'];
/** Bauart der Decke, wie in halle.rs */
export const DECKE = ['Rohe Felsdecke.', 'Schlichte Balkendecke. Größer bauen und Wände verstärken hebt sie an.', 'Kreuzgewölbe.', 'Prunkgewölbe.'];
export const RAUM_INFO = ['', 'Lagert Gold. Lockt Grottenschrate und Schurken an.', 'Ein Nest je Feld, jede Art richtet es sich anders ein. Ohne Schlaf keine Moral. Bewusstlose bringen Wühler hierher. Wo viele träumen, kommen Nachtmahre. Nur wer an Lava schläft, lockt Dämonen an: je zwei Nester direkt daneben einen.', 'Pilze wachsen von selbst. Roh frisst sie nur, wer sonst nichts findet, und das drückt die Laune. Lockt Morchlinge an.', 'Bankdrücken, Kniebeugen, Sandsack, Liegestütze. Training bis Stufe 4 oder 5, kostet etwas Gold, und der nächste Sold geht vor. Untätige Wühler trainieren umsonst mit. Lockt Orks an.', 'Hexer forschen hier von selbst: erst alle Räume, dann alle Türen und Fallen. Fünf Felder je Hexer, und mehr Hexer sind schneller fertig. Lockt Hexer und Hexen an.', 'Fängt besiegte Helden, einer je zwei Felder. Was aus ihnen wird, entscheidet deine Hand. Oder der Hebel: Auf Futter bringen Wühler die Gefangenen von selbst in die Schlachterei. Lockt Zellengeister an.', 'Hier wird aus Gefangenen Heldenfleisch, das beste Essen im Dungeon. Eigene Kreaturen gehen auch, ihre Ausrüstung bleibt übrig, nur nehmen ihre Freunde das übel. Essen werden sie es trotzdem. Nur Lebende kommen unters Beil: mit der Hand hineinwerfen oder den Hebel im Gefängnis auf Futter stellen. Vier Portionen je Held, Platz für sechs je Feld. Tote gehören auf den Kompost.', 'Amboss, Esse und Werkbank unter einem Dach: Bauteile für Fallen und Türen und Ausrüstung für die Truppe. Zuerst ein paar Bauteile, dann was der Truppe fehlt, danach Bauteile auf Vorrat. Der Hebel an der Ecke schaltet alle Schmieden ab. Lockt Rostknechte und Dunkle Ritter an.', 'Vier Stücke je Feld. Wühler lagern Beute und Geschmiedetes ein, Kreaturen suchen sich hier selbst das Beste aus. Magisches gibt es nur von Helden. Lockt Orks und Dunkle Ritter an.', 'Lagert geerntete Pilze, sechs Portionen je Feld. Ohne sie bleibt alles im Garten, und in der Wirtschaft gibt es nur Fleisch. Lockt Morchlinge an.', 'Braucht eine Fläche von mindestens 5 x 5 Feldern, sonst bleibt sie geschlossen. Dann richtet sich ein Tresen ein, am liebsten an einer Wand. Dahinter kochen, braten und lagern Wühler, davor holen sie als Schankmagd die Bestellungen ab und tragen sie an die Tische. Kraut hebt die Laune und lässt Raucher wie Umstehende Streit vergessen. Hier geben Kreaturen ihren Sold aus: 3 Gold für Suppe und Bier, 12 für Heldenfleisch, 10 für Kraut, 24 für Premium. Lockt Grottenschrate und Schurken an.', '', 'Bricht Gefangene. Wirfst du eine eigene Kreatur hinein, lässt sie ihre Ausrüstung fallen. Was sie danach tun, weiß vorher niemand. Lockt Dominas an, die auch gern selbst dran sind, und Nachtmahre.', 'Hier wächst Kraut unter violetten Lampen. Zwei Bündel je reifer Pflanze, Wühler ernten und hängen sie im Trockenraum auf. Lockt Morchlinge an.', 'Kraut trocknet hier an der Leine, sechs Bündel je Feld. Der Hebel an der Ecke entscheidet: Export verkauft es am Eingang der Helden, Bar bringt es in die Wirtschaft. Mit der Hand umlegen, er gilt für alle Trockenräume. Lockt Hexen an.', 'Wühler werfen hier Leichen hinein, vier je Feld. Aus jeder werden nach einer Weile zwei Säcke Dünger für den Growroom. Lockt Morchlinge an.'];
/** Was auf den Feldern steht, Nummern wie geraet() in main.js */
export const GERAET = ['', '', 'Streckbank', 'Andreaskreuz', 'Kitzelstuhl'];
export const EIGENE_FOLTER = 'Auch eigene Kreaturen lassen sich hier absetzen. Es schadet ihnen und bringt nichts. Fast allen.';
export const STEINE = ['Rauchquarz', 'Amethyst', 'Smaragd', 'Rubin', 'Blutdiamant'];
/** Hinweis an den Kacheln der Bauleiste */
export const ANZAHL = (k, felder, falle) => k ? `${falle ? `${k} ${k > 1 ? 'Stellen' : 'Stelle'}, ${felder} insgesamt` : `${k} ${k > 1 ? 'zusammenhängende Räume' : 'zusammenhängender Raum'}, ${felder} Felder`}. Rechtsklick zeigt ${k > 1 ? 'sie der Reihe nach' : falle ? 'sie' : 'ihn'}.` : '';
export const FALLE = ['', 'Stachelplatte', 'Flammenrost', 'Leimfalle', 'Holztür', 'Eisentür', 'Feuerballkanone', 'Eisplatte', 'Blitzwerfer', 'Kanone', 'Holzbarrikade', 'Eisenbarrikade'];
export const FALLE_INFO = ['', 'Schadet dem Helden, der darauf tritt.', 'Trifft alle Helden im Umkreis.', 'Verlangsamt Helden für einige Sekunden.', 'Deine Leute gehen hindurch, Helden müssen sie einschlagen. Direkt an einem Raum erhöht sie dessen Wirkung um bis zu 15 %. Braucht Wände auf zwei Seiten.', 'Wie die Holztür, hält dreimal so lange.', 'Dreht sich selbst und speit einen Feuerball bis zu sieben Felder geradeaus. Er platzt und setzt alle im Umkreis in Brand.', 'Nur Helden lösen sie aus, aber dann bremst der Frost jeden im Umkreis, auch deine Leute.', 'Ein Kettenblitz aus nächster Nähe. Springt auf bis zu fünf Helden über.', 'Feuert neun Felder geradeaus. Wen die Kugel trifft, den schleudert sie bis zur nächsten Mauer, wo er benommen liegen bleibt. Lädt sehr lange nach.', 'Hüfthoch und billig. Schwächere Helden laufen um sie herum, kräftige schlagen sie auch mal ein. Geschütze, Zauber und Pfeile gehen darüber hinweg, deine Leute klettern hinüber.', 'Wie die Holzbarrikade, nur aus Eisen und gut dreimal so haltbar.'];
export const FALLEN = ['Fallen und Türen', 'Öffnet die Auswahl. Was Helden zerstören, wird von selbst neu gekauft und aufgebaut, jedes Mal zum vollen Preis. Beschädigtes heilt langsam von selbst. Um die Eingänge der Helden ist der Boden gesegnet, dort hält keine Falle.'];
export const EINHEIT = { 0: 'Dungeon-Lord', 1: 'Wühler', 2: 'Grottenschrat', 3: 'Morchling', 4: 'Dämon', 5: 'Hexer', 6: 'Rostknecht', 7: 'Zellengeist', 8: 'Domina', 9: 'Ork', 10: 'Hexe', 11: 'Nachtmahr', 12: 'Schurke', 13: 'Dunkler Ritter', 16: 'Landsknecht', 17: 'Wilderer', 18: 'Langfinger', 19: 'Feldscherin', 20: 'Stollenbrecher', 21: 'Hexenmeisterin', 22: 'Paladin', 23: 'Soldat', 24: 'Ritter', 25: 'Priester', 26: 'Engel', 27: 'Erzengel', 28: 'Einhorn' };
export const EINHEITEN = { 2: 'Grottenschrate', 3: 'Morchlinge', 4: 'Dämonen', 5: 'Hexer', 6: 'Rostknechte', 7: 'Zellengeister', 8: 'Dominas', 9: 'Orks', 10: 'Hexen', 11: 'Nachtmahre', 12: 'Schurken', 13: 'Dunkle Ritter' };
export const EINHEIT_INFO = { 1: 'Gräbt, trägt, mauert und bringt Bewusstlose ins Bett. Schwach und feige: Er läuft vor jedem Helden davon und kämpft erst, wenn das Herz angegriffen wird und nur noch halb schlägt. Mit jeder Stufe wird er flinker.', 2: 'Breit, zäh, haut zu.', 3: 'Spuckt Sporen auf Abstand.', 4: 'Kommt nur, wenn Nester direkt an Lava liegen. Im Kampf verbrennt er jeden, der ihm zu nahe steht. Feuer macht ihm kaum etwas.', 5: 'War einmal Priester und hat es sich anders überlegt. Schleudert Schattenbrand, der alle im Umkreis trifft und bremst. Forscht in der Bibliothek.', 6: 'Schwer gepanzert, langsam. Schmiedet und baut Fallen.', 7: 'Flink und unausgeschlafen. Hat selbst einmal hier gesessen.', 8: 'Führt die Peitsche aus sicherem Abstand und foltert Gefangene mit Hingabe. In der Freizeit legt sie sich auch selbst auf die Bank. Schlägt härter zu, je mehr es wehtut.', 9: 'Hört jeden Kampf im halben Dungeon und läuft hin. Jeder Tote heilt ihn und macht ihn schneller.', 10: 'Verflucht aus der Ferne: Getroffene werden langsam und schwach. Flickt Kreaturen in ihrer Nähe und forscht in der Bibliothek.', 11: 'Jagt schwächeren Helden Angst ein, bis sie weglaufen. Weidet nachts an den Träumen der Schlafenden.', 12: 'Kämpft mit zwei Dolchen und sticht am liebsten in den Rücken. Wen er tötet, dem fällt Gold aus der Tasche.', 13: 'Volle Platte und ein gebrochener Eid. Fällt nicht um und stellt sich dem Stärksten in den Weg.', 16: 'Hat sich freiwillig gemeldet.', 17: 'Schießt und hält Abstand.', 18: 'Will nur dein Gold und damit wieder hinaus.', 19: 'Flickt andere Helden zusammen.', 20: 'Gräbt schnell und nimmt Abkürzungen durch Wände.', 21: 'Trifft alles im Umkreis des Einschlags.', 22: 'Von vorn kaum zu verletzen. Umzingeln.', 23: 'Kommt zu dritt. Schulter an Schulter deckt der Schildwall alle besser. Auseinandertreiben.', 24: 'Volle Platte, fällt nicht um. Rührt keinen Wühler an und sucht sich den stärksten Gegner.', 25: 'Heilt und segnet die ganze Gruppe. Zuerst ausschalten.', 26: 'Fliegt über Fallen, Leim und Wasser. Seine Wunden schließen sich von selbst.', 27: 'Ruft Gefallene ins Leben zurück, jeden einmal. Kennt keine Furcht und keine Fallen.', 28: 'Reines Weiß, goldenes Horn, keinerlei Mitleid. Nimmt seinen Gefährten Furcht und Fluch und rennt nieder, was glitzert oder stinkt.' };
export const TUT = ['steht herum', 'gräbt', 'schüttet auf', 'beansprucht Boden', 'verstärkt eine Wand', 'sammelt Gold ein', 'bringt Gold weg', 'kämpft', 'schläft', 'würgt etwas Rohes hinunter', 'trainiert', 'forscht', 'holt den Sold', 'verlässt den Dungeon', 'weicht aus', 'marschiert zum Herz', 'flieht', 'streift umher', 'verspeist einen Helden', 'stiehlt Gold', 'flieht mit Beute', 'heilt', 'liegt bewusstlos am Boden', 'sitzt in der Zelle', 'geht nach Hause', 'holt einen Gefangenen', 'schleppt einen Gefangenen', 'holt ein Beutestück', 'baut etwas auf', 'fertigt Bauteile', 'holt sich Ausrüstung', 'erntet Pilze', 'holt Zutaten', 'lagert etwas ein', 'kocht', 'schlachtet', 'schmiedet', 'isst in der Wirtschaft', 'feiert', 'holt einen Gefangenen ab', 'führt einen Gefangenen vor', 'ist gefesselt', 'rührt im Bottich', 'foltert', 'weidet an einem Traum', 'flieht zur Treppe', 'steht am Banner', 'prügelt sich', 'sammelt sich am Eingang', 'schwört dem Herz die Treue', 'sitzt in der Wirtschaft', 'bedient in der Wirtschaft', 'befreit einen Gefangenen', 'verkauft Kraut an die Helden', 'liegt bewusstlos am Boden', 'holt sich herrenlose Ausrüstung', 'holt eine Bestellung am Tresen'];
/** Womit sich jemand in der Wirtschaft vergnügt, nach U.anim */
export const KNEIPE = { 6: 'trinkt ein Pilzbier', 7: 'würfelt um seinen Sold', 8: 'lungert in der Wirtschaft herum', 9: 'macht sich über Heldenfleisch her', 10: 'raucht Kraut' };
export const ELEMENT = ['Stahl', 'Feuer', 'Eis', 'Blitz'];
export const ELEMENT_INFO = ['', 'Brennt nach.', 'Bremst. Der dritte Treffer friert ein.', 'Unterbricht und springt auf den Nächsten über.'];
/** Hinweise zur Ausrüstung und zur Forschung. STUFEN und stufe stehen in protokoll.js */
export const SELBSTBEDIENUNG = 'Deine Kreaturen bedienen sich selbst in der Waffenkammer und nehmen, was ihnen am meisten nützt. Willst du etwas zurück, wirf die Kreatur in die Folterkammer oder die Schlachterei. Dann fällt es zu Boden.';
export const schritt = k => k > 100 ? FALLE[k - 100] : RAUM[k];
export const FORSCHT = h => h.step ? `Erforscht wird gerade: ${schritt(h.step)}, ${Math.floor(h.stepPart * 100)} %.` : 'Alles ist erforscht.';
export function GESPERRT(h, stufen, t) {
  const k = t.startsWith('raum') ? +t.slice(4) : 100 + +t.slice(5), vor = stufen.indexOf(k) - h.steps;
  return `${schritt(k)} ist noch nicht erforscht. ${vor < 1 ? `Hexer arbeiten daran: ${Math.floor(h.stepPart * 100)} %.` : `Vorher ${vor > 1 ? `kommen noch ${vor} andere` : 'kommt noch etwas anderes'} dran. ${FORSCHT(h)}`} Dafür brauchst du eine Bibliothek.`;
}
export const WERKZEUG = { hand: 'Hand', graben: 'Graben', fuellen: 'Aufschütten', banner: 'Banner', frage: 'Fragezeichen', verkauf: 'Verkaufen' };
export const WERKZEUG_INFO = {
  hand: 'Links nimmt auf: Kreaturen, Wühler, Gefangene und alles, was herumliegt. Gold bleibt liegen, das tragen Wühler. Bis zu acht Dinge. Rechts lässt das Letzte fallen, gehalten eins nach dem anderen. Ist die Hand leer, setzt es rechts die Respektschelle des Bösen.',
  frage: 'Erklärt, worauf du zeigst. Klicken heftet die Erklärung an. Bei eigenen Kreaturen öffnet sich der Steckbrief, und die Ansicht folgt ihnen.',
  graben: 'Felder anklicken oder Rechteck ziehen. Auf markierten Feldern beginnen: Markierung löschen.',
  fuellen: 'Offene Felder wieder mit Erde füllen. Räume vorher verkaufen, Felder direkt am Herz bleiben frei.',
  banner: 'Sammelpunkt setzen. Kreaturen, die gerade nichts Dringendes brauchen, halten dort Wache. Noch einmal auf das Banner klicken nimmt es weg. Ist das Herz in Gefahr, geht das vor.',
  verkauf: 'Räume, Fallen und Türen verkaufen. Du bekommst 75 % zurück.',
};
export const AKTION = { links: 'Links', rechts: 'Rechts', vor: 'Vorwärts', zurueck: 'Zurück', ego: 'Lord steuern', pause: 'Pause', langsamer: 'Langsamer', schneller: 'Schneller', hand: 'Hand', graben: 'Graben', fuellen: 'Aufschütten', banner: 'Banner', frage: 'Fragezeichen', verkauf: 'Verkaufen', thron: 'Zum Thron', raum1: RAUM[1], raum2: RAUM[2], raum3: RAUM[3], raum4: RAUM[4], raum5: RAUM[5], raum6: RAUM[6], raum7: RAUM[7], raum8: RAUM[8], raum9: RAUM[9], raum10: RAUM[10], raum11: RAUM[11], raum12: RAUM[12], raum13: RAUM[13], raum14: RAUM[14], raum15: RAUM[15], raum16: RAUM[16], falle1: FALLE[1], falle2: FALLE[2], falle3: FALLE[3], falle4: FALLE[4], falle5: FALLE[5], falle6: FALLE[6], falle7: FALLE[7], falle8: FALLE[8], falle9: FALLE[9], falle10: FALLE[10], falle11: FALLE[11], fallen: 'Fallen und Türen', zauber1: 'Karte links drehen', zauber2: 'Karte rechts drehen', norden: 'Blick geraderücken', beute: 'Ausrüstung' };
export const KAMPF = { schwer: 'Schwerer Hieb, halten lädt auf', tritt: 'Tritt, bricht Deckungen', kunst: 'Waffenkunst', rolle: 'Ausweichrolle', parade: 'Parieren', ziel: 'Ziel fixieren', trank: 'Heiltrank', sprint: 'Sprint', feuer: 'Feuerstoß', segen: 'Dunkler Segen', welle: 'Schockwelle' };
/** Waffenkünste nach Waffenart, Name und Wirkung */
export const KUNST = [['Mondsichel', 'Weiter Hieb, der eine Klingenwelle vorausschickt.'], ['Erdspalter', 'Schlägt eine Schneise in den Boden und wirft um, was darin steht.'], ['Donnerschlag', 'Sprung in die Menge, wirft alle ringsum zu Boden.'], ['Durchbohrer', 'Sturmlauf mit gesenktem Speer durch die ganze Reihe.'], ['Schattentanz', 'Drei Drehungen mit beiden Klingen, vier Treffer.']];
/** Bewegungen je Waffenart für die Ausrüstung */
export const MOVESET = ['Hieb, Rückhand, Stich, Aufwärtshieb. Schwer: Überkopf, dann Rundumschlag. Ausfall: Sturmstich. Nach dem Satz zurück: langer Stich.', 'Weiter Schwung, Rückschwung, Fallbeil, Rundumschlag. Schwer: Kreisel, dann Sprunghieb. Ausfall: Sprung. Nach dem Satz zurück: Aufwärtshieb.', 'Schmetterhieb, Rückhand, Niederschlag, Aufwärtshieb. Schwer: Bodenschlag, dann Kreisel. Ausfall: Sprunghieb. Nach dem Satz zurück: Überkopf.', 'Stich, tiefer Stich, Fegen, Überkopf. Schwer: langer Stoß, dann Rundumfegen. Ausfall: Sturmstich. Nach dem Satz zurück: weitester Stich.', 'Schnitt, Rückschnitt, Stich, Drehung. Schwer: Doppelstich, dann Kreuzschnitt. Ausfall: Sprungstich. Nach dem Satz zurück: schneller Stich.'];
export const KAMPF_HILFE = (rolle, parade, ziel, zurueck, schwer, tritt, kunst) => `Links: Hieb. ${schwer}: schwerer Hieb, halten lädt auf. Rechts: Block. ${rolle}: Rolle. ${parade}: Parieren. ${tritt}: Tritt. ${kunst}: Waffenkunst. ${ziel}: Ziel fixieren. ${zurueck}: zurück zur Draufsicht.`;
export const GEFALLEN = 'Gefallen';
export const HEILIG = 'Gesegneter Boden: keine Fallen, keine Räume, nicht aufzuschütten.';
export const AMBOSS = ['Hebel an der Schmiede', an => an ? 'Steht auf Schmieden: erst die Truppe, dann Bauteile auf Vorrat.' : 'Steht auf Aus: Die Essen bleiben kalt, es wird nichts gefertigt.', an => `Klicken schaltet ${an ? 'alle Schmieden ab' : 'die Schmieden wieder an'}.`];
export const WUEHLER_HAND = (n, faul) => ['Wühler in die Hand nehmen', faul ? `${faul} von ${n} ${faul > 1 ? 'haben' : 'hat'} gerade nichts zu tun und ${faul > 1 ? 'kommen' : 'kommt'} zuerst dran.` : `Alle ${n} arbeiten. Es kommt, wer das Unwichtigste tut.`, 'Abgesetzt, nimmt er die nächste Arbeit im Umkreis.'];
export const HEBEL = ['Schalthebel', b => b ? 'Steht auf Bar: Das Kraut geht in die Wirtschaft.' : 'Steht auf Export: Das Kraut geht an die Helden und bringt 40 Gold je Bündel, Premium 95.', b => `Klicken legt ihn auf ${b ? 'Export' : 'Bar'} um. Er gilt für alle Trockenräume.`];
export const RIEGEL = ['Hebel am Gefängnis', f => f ? 'Steht auf Futter: Wühler bringen Gefangene in die Schlachterei.' : 'Steht auf Behalten: Die Gefangenen bleiben in ihren Zellen.', f => `Klicken legt ihn auf ${f ? 'Behalten' : 'Futter'} um. Er gilt für alle Gefängnisse.`];
export const SCHLOSS = [zu => zu ? 'Klicken schließt sie wieder auf.' : 'Klicken schließt sie ab. Dann kommt auch von deinen Leuten niemand mehr durch.', 'Die Hand schließt Türen ab und wieder auf.'];
/** Steckbrief: Rausch, Entzug, Gewöhnung */
export const KRAUT = { rausch: s => `Berauscht, noch ${s} s. Friedlich und bester Laune, aber langsam und hungrig.`, ruhe: s => `Gelassen, noch ${s} s. Fängt keinen Streit an.`, entzug: s => `Auf Entzug, noch ${s} s. Ohne Kraut sinkt die Laune.`, bar: 'Gewöhnung', sucht: 'süchtig', vorrat: (d, j) => `${d} Bündel getrocknet, ${j} in der Wirtschaft` };
/** Wie TRAP_COST in defs.rs */
const FALLENPREIS = [[0, 0], [40, 2], [80, 4], [30, 2], [40, 2], [120, 5], [110, 5], [50, 3], [150, 6], [200, 8], [15, 1], [60, 4]];
export const MELDUNG = {
  5: a => `${EINHEIT[a]} ist durch den Spalt gekrochen.`,
  6: a => { const e = a / 1000 | 0, n = a % 1000; return (n > 1 ? `${n} Helden sammeln sich am Eingang.` : 'Ein Held steht am Eingang.') + ['', ' Sie bringen Feuer.', ' Sie bringen Eis.', ' Sie bringen Blitze.'][e].replace('Sie bringen', n > 1 ? 'Sie bringen' : 'Er bringt'); },
  8: () => 'Kein Platz mehr für Gold. Baue eine größere Schatzkammer.',
  9: () => 'Dafür reicht das Gold nicht.',
  11: a => `${EINHEIT[a]} hat genug und geht.`,
  12: a => `Zahltag: ${a} Gold Sold fällig.`,
  13: () => 'Der letzte Sold steht noch aus. Die Stimmung leidet.',
  14: a => `Erforscht: ${schritt(a)}. ${a > 100 ? 'Kann jetzt aufgestellt werden.' : RAUM_INFO[a].split('. ')[0].replace(/\.$/, '') + '.'}`,
  15: () => 'Der Lord ist gefallen. Das Herz setzt ihn wieder zusammen. Seine Erfahrung auf dem Weg zur nächsten Stufe ist verloren.',
  16: () => 'Der Lord sitzt wieder auf dem Thron. Leicht verstimmt.',
  20: () => 'Aufschütten wartet, bis alle Platz gemacht haben.',
  22: a => `Heldengruppe ${a} ist erledigt.`,
  23: () => 'Es wird gehungert. Baue Pilzgarten, Speisekammer und Wirtschaft.',
  24: () => 'Müde Kreaturen finden kein Nest. Baue Schlafplätze.',
  28: a => `${EINHEIT[a]} ist bewusstlos. Ein Wühler bringt ihn ins Gefängnis.`.replace(/(erin.*) ihn /, '$1 sie '),
  29: a => `${EINHEIT[a]} sitzt jetzt ein.`,
  30: a => `${EINHEIT[a]} ist frei und erzählt überall von dir.`,
  31: a => `Ein Dieb ist mit ${a} Gold entkommen.`,
  32: a => `Beute: ${PLATZ[a >> 4 & 15]}, Stufe ${a & 15}${X_KLASSE[a >> 8]}.`,
  34: a => `${EINHEIT[a]} ist aus der Zelle entkommen!`,
  40: a => `Erzfeind im Anmarsch: ${erzfeind(a)}.`,
  41: a => `${erzfeind(a)} ist besiegt und hinterlässt eine Trophäe.`,
  37: () => 'Zu wenig Bauteile. Die Schmiede liefert Nachschub.',
  54: a => `${EINHEIT[a]} wurde geschlachtet.`,
  57: a => `${EINHEIT[a]} hat herumliegende Ausrüstung mitgenommen.`,
  62: () => 'Das Herz wird angegriffen. Es ruft alle herbei!',
  65: a => `${EINHEIT[a]} ist gebrochen. Jetzt ${/erin/.test(EINHEIT[a]) ? 'kannst du sie' : 'kannst du ihn'} freilassen. Oder verbrauchen.`,
  66: a => `${EINHEIT[a]} mag nicht mehr nach Hause und dient ab sofort dir.`,
  67: a => `${EINHEIT[a]} ist frei und schwört Rache.`,
  68: a => `${EINHEIT[a]} ist frei und erzählt Dinge, die keiner hören will. Dein Ruf wächst kräftig.`,
  69: a => `Ein Rächer ist zurück: ${EINHEIT[a]}. Besser gerüstet und sehr nachtragend.`,
  72: a => `${EINHEIT[a]} verliert den Mut und flieht zur Treppe.`,
  73: a => `${EINHEIT[a]} ist entkommen und erzählt oben von dir. Auch von den Fallen, die ${/in$/.test(EINHEIT[a]) ? 'sie' : 'er'} gesehen hat.`,
  74: a => `Zerstört: ${FALLE[a]}. Sie wird neu gekauft, sobald Luft ist.`,
  107: a => `Neu gekauft: ${FALLE[a]}, ${FALLENPREIS[a][0]} Gold und ${FALLENPREIS[a][1]} Bauteile.`,
  108: () => 'Zerstörte Fallen oder Türen warten auf Gold und Bauteile.',
  111: a => `Helden haben einen Gefangenen befreit: ${EINHEIT[a]}.`,
  112: a => `Ein Held greift in die Schatzkammer: ${a} Gold. Fang ihn, bevor er die Treppe erreicht.`,
  77: a => `${EINHEIT[a]} wurde von einem Erzengel zurückgeholt.`,
  95: a => { const n = a % 1000, mehr = a / 1000 | 0; return mehr ? `Die Helden ziehen los. Hinter ihnen strömen ${mehr} weitere aus dem Eingang.` : n > 1 ? 'Die Helden haben sich gesammelt und ziehen los.' : 'Der Held zieht los.'; },
  119: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) ist bewusstlos. Kommt in 90 Sekunden kein Wühler, ist es aus.`,
  120: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) ist gerettet und liegt im Bett.`,
  122: a => `Neuer Raum: ${raumname(a, raumsalz())}.`,
  124: () => 'Das Herz bäumt sich auf! Es wirft die Helden nieder und weckt die Bewusstlosen.',
  96: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) hat einen Wühler weggetreten. Er stört bei der Arbeit.`,
  99: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) hat dem Herz die Treue geschworen.`,
  100: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) ist außer sich: Du hast ${/a$|e$|Schwester|Mutter|Base/.test(w.name) ? 'ihr' : 'ihm'} einen Freund genommen.`,
  101: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) zieht um. Die Nachbarn waren nicht auszuhalten.`,
  97: () => 'Deine Kreaturen würgen rohe Pilze hinunter. Das drückt die Laune. Speisekammer und Wirtschaft helfen.',
  82: a => GRIFF_FOLGE[a],
  84: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}): ${WUNSCH[w.want]?.[0] ?? 'ist unzufrieden'}.`,
  86: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) ist trotzig und verweigert die Arbeit.`,
  87: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) prügelt sich. Eine Schelle trennt sie.`,
  88: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) hat sich nach der Prügelei versöhnt.`,
  91: a => `${EINHEIT[a]}: Der Kopf der Gruppe ist gefallen. Der Rest verliert ihn auch.`,
  116: () => 'Kein Weg zum Eingang der Helden. Grabe einen Gang zu einer Treppe, oder stelle den Hebel im Trockenraum auf Bar.',
  117: (a, w) => w && `${w.name} (${EINHEIT[w.kind]}) braucht Kraut und bekommt keins. Das drückt die Laune.`,
  118: a => ['Hebel auf Export: Wühler verkaufen das Kraut am Eingang der Helden.', 'Hebel auf Bar: Wühler bringen das Kraut in die Wirtschaft.', 'Hebel auf Behalten: Gefangene bleiben in ihren Zellen.', 'Hebel auf Futter: Wühler bringen Gefangene in die Schlachterei.', 'Die Schmieden stehen still.', 'Die Schmieden arbeiten wieder.'][a],
  131: a => `${EINHEIT[a]} musste die Ausrüstung hergeben. Sie liegt am Boden.`,
  129: a => a ? 'Tür abgeschlossen. Auch deine eigenen Leute kommen nicht mehr durch.' : 'Tür aufgeschlossen.',
  25: () => 'Helden brechen durch eine verstärkte Wand!',
};
export const SCHLIMM = new Set([119, 124, 116, 117, 95, 97, 100, 108, 111, 112, 82, 86, 87, 73, 74, 77, 62, 67, 69, 57, 40, 6, 7, 13, 15, 25, 31, 34]);
// Einführung und Ziele: Titel, erfüllt?, Erklärung, Knöpfe zum Hervorheben, Ort zum Zeigen
export const SCHRITTE = [
  ['Grabe eine Goldader ab', h => h.mined > 0, 'Graben wählen, dann ein Rechteck über die gelben Felder ziehen. Es muss an deinen Boden grenzen.', ['graben'], 'gold'],
  ['Baue eine Schatzkammer mit 9 Feldern', (h, r) => r[1] >= 9, 'Auf deinem gepflasterten Boden aufziehen. Sie lockt Grottenschrate an.', ['raum1'], 'thron'],
  ['Verbinde den Tiefenspalt mit deinem Reich', (h, r) => r.spalt, 'Grabe einen Gang zum violetten Spalt. Durch ihn kommen deine Kreaturen.', ['graben'], 'spalt'],
  ['Baue Schlafplatz und Pilzgarten', (h, r) => r[2] > 0 && r[3] > 0, 'Jede Kreatur braucht ein eigenes Nest und Nahrung. Rohe Pilze sind nur die Notlösung.', ['raum2', 'raum3'], 'thron'],
  ['Besiege eine Heldengruppe', h => h.slain > 0, 'Sie kommen über die Treppen am Kartenrand. Treten sie auf Adern, laufen schwarze Pulse von ihnen zum Herz. Folge ihnen rückwärts.', [], 'treppe'],
  ['Geh selbst in den Dungeon', (h, r) => r.ego, 'Steuere den Lord. Fixiere Gegner, blocke, weiche aus. Am Herz füllen sich deine Heiltränke auf.', ['ego'], 'thron'],
  ['Lass die Bibliothek forschen', h => h.steps > 0, 'Fünf Felder je Hexer. Bücher locken sie an, auch Hexen helfen. Geforscht wird von selbst: erst jeder Raum, dann jede Falle.', ['raum5']],
  ['Baue Speisekammer und Wirtschaft', (h, r) => r[10] > 0 && h.barOpen > 0, 'Die Wirtschaft braucht mindestens 5 x 5 Felder. Wühler ernten, lagern, kochen und bedienen von selbst. Suppe und Bier halten bei Laune, Heldenbraten begeistert. Und der Sold kommt zurück.', ['raum10', 'raum11']],
  ['Baue Schmiede und Waffenkammer', (h, r) => r[8] > 0 && r[9] > 0, 'Rostknechte schmieden, was der Truppe fehlt, und fertigen Bauteile. Der Hebel an der Schmiede schaltet sie aus.', ['raum8', 'raum9']],
  ['Ziehe eine Kreatur auf Stufe 5', (h, r) => r.stufe >= 5, 'Ein Gym mit mindestens 110 % Wirkung trainiert bis Stufe 5.', ['raum4']],
  ['Beanspruche 400 Felder', h => h.claimed >= 400, 'Wühler beanspruchen gegrabene Felder von selbst.', ['graben']],
  ['Stelle eine Falle auf', (h, r) => r.fallen > 0, 'Bauteile kommen aus der Schmiede. Am besten wirken Fallen in engen Gängen.', ['raum8', 'falle1', 'falle3']],
  ['Fange einen Helden im Gefängnis', h => h.caught > 0, 'Zwei Felder je Gefangenem. Danach entscheidet deine Hand: in die Schlachterei, auf die Streckbank oder nach Hause. Der Hebel im Gefängnis stellt auf Futter um.', ['raum6']],
  ['Baue eine Schlachterei', (h, r) => r[7] > 0, 'Wirf einen Gefangenen hinein. Wühler tragen das Fleisch in die Wirtschaft.', ['raum7']],
  ['Baue Growroom und Trockenraum', (h, r) => r[14] > 0 && r[15] > 0, 'Im Growroom wächst Kraut, im Trockenraum hängt es an der Leine. Wühler erledigen den Rest.', ['raum14', 'raum15']],
  ['Baue einen Kompost', (h, r) => r[16] > 0, 'Wühler werfen Leichen hinein. Der Dünger daraus macht im Growroom Premiumkraut, das wächst schneller und bringt mehr als doppelt so viel.', ['raum16']],
  ['Verkaufe Kraut an die Helden', h => h.export > 0, 'Der Hebel im Trockenraum steht auf Export. Die Wühler brauchen einen Gang bis zu einer Treppe und warten, bis keine Helden da sind.', []],
  ['Richte eine Folterkammer ein', (h, r) => r[13] >= 4, 'Nimm einen Gefangenen mit der Hand auf und lass ihn hier fallen. Gebrochene laufen über, schwören Rache oder machen dich berühmt.', ['raum13']],
  ['Setze ein Banner', h => h.banner > 0, 'Kreaturen sammeln sich dort und warten auf Helden. Gut an engen Stellen oder hinter Fallen.', ['banner']],
  ['Lege dem Lord ein Beutestück an', (h, r) => r.traegt, 'Wühler sammeln Ausrüstung ein. Oben unter Ausrüstung anlegen. Blaue und gelbe Stücke haben Zusatzwerte.', []],
  ['Besiege einen Erzfeind', h => h.nemeses > 0, 'Jede siebte Heldengruppe hat einen Anführer mit Namen. Er hinterlässt eine Trophäe.', []],
  ['Locke einen Dämon an', (h, r) => r.daemon, 'Grabe einen Lavasee frei und lege Schlafplätze direkt daneben. Zwei Nester an der Lava genügen.', ['raum2']],
  ['Werde zum Schrecken des Reichs', h => h.fame >= 38, 'Bekanntheit wächst mit Größe, Reichtum und freigelassenen Helden.', []],
  ['Baue drei Räume mit Prunkgewölbe', h => h.prunk >= 3, 'Ab 105 % Wirkung: groß, rechteckig, mit verstärkten Wänden ringsum.', []],
  ['Besiege vier Erzfeinde', h => h.nemeses >= 4, 'Sie kommen immer besser vorbereitet wieder.', []],
];
export const ERZFEIND = ['Gunhild die Unbeirrbare', 'Magistra Flammrich', 'Oberstollenbrecher Knuff', 'Wendelin Fernblick', 'Ritter Kunibert, der schon wieder', 'Magistra Flammrich, diesmal wütend', 'Knuff mit dem großen Bohrer', 'Seraphiel, Schwert des Himmels',
  'Bruder Bußfertig von der eisernen Faust', 'Erzmagistra Donnerlottchen', 'Grubenherr Tiefenrausch', 'Der Wilderer von Sankt Pfeil', 'Sir Eberhard Ehrenwort', 'Magistra Eisheilige', 'Sprengmeister Halleluja', 'Michael mit dem Flammenschwert',
  'Kreuzfahrer Gottfried, dritter Versuch', 'Die Funkenfrau von Worms', 'Schlegel, Schrecken der Stollen', 'Falkenauge Hubertus', 'Ritter Rosenkranz', 'Hexenmeisterin Horrenda', 'Bohrbert der Bodenlose', 'Metatron, Stimme von ganz oben',
  'Paladin Pfingstochs', 'Magistra Blitzableiter', 'Steiger Stahlhelm', 'Tell ohne Apfel', 'Sir Drachenlos', 'Großmagistra Gewitterziege', 'Meister Schlagwetter', 'Erzengel Unverzagt'];
export const erzfeind = i => ERZFEIND[i % ERZFEIND.length] + (i >= ERZFEIND.length ? ` (${Math.floor(i / ERZFEIND.length) + 1}. Anlauf)` : '');
export const warnung = (h, wach) => h.difficulty === 0 ? 'Helden: friedlich' : h.heroes > 0 ? `${h.heroes} ${h.heroes > 1 ? 'Helden' : 'Held'} ${wach ? 'im Dungeon' : h.heroes > 1 ? 'sammeln sich' : 'am Eingang'}${h.nachhut ? `, ${h.nachhut} kommen nach` : ''}${h.bands > 1 ? `, ${h.bands} Gruppen` : ''}`
  : h.waveIn < 300 ? 'Helden: jeden Moment' : h.waveIn < 1200 ? 'Helden: sehr bald' : h.waveIn < 3000 ? 'Helden: in ein paar Minuten' : 'Helden: vorerst Ruhe';
export const DREHEN = ['Links', 'Rechts'];
export const DREH_INFO = (l, r, n) => `Strg halten und Maus bewegen: drehen und neigen. Auch mit ${l} und ${r}. ${n}: geraderücken.`;
export const DIAGNOSE = ['', 'ohne Konturen', 'ohne Rasterung', 'ohne Glühen', 'ohne Texturen', 'ohne Licht', 'ohne Eckenschatten'];
export const ZAUBER_INFO = { feuer: 'Fliegt in Blickrichtung oder zum fixierten Ziel.', segen: 'Heilt dich und Kreaturen in der Nähe.', welle: 'Schleudert Helden zurück und verlangsamt sie.' };
export const RUF = f => f < 8 ? 'Gerücht' : f < 20 ? 'Schauermärchen' : f < 38 ? 'Landplage' : f < 60 ? 'Schrecken des Reichs' : f < 85 ? 'Staatsfeind' : 'Legende';
export const RUF_GRUND = ['Dein Reichtum', 'Die Größe des Dungeons', 'Freigelassene Helden', 'Entkommener Dieb', 'Verschollene Helden', 'Es bleibt ruhig', 'Gebrochene Helden', 'Entkommene Helden'];
/** Was einer Einheit gerade zu schaffen macht, nach Bit in U.usage */
export const LAGE = { 32: 'Hat Angst und läuft', 64: 'Gesegnet: ein Viertel weniger Schaden', 128: 'Verflucht: langsam und schwach', 256: 'Im Blutrausch' };
export const WARE = ['Ausrüstung', 'Pilze', 'Fleisch', 'einen Toten', '', 'feuchtes Kraut', 'getrocknetes Kraut', 'Dünger', 'ein Tablett'];
export const PLATZ = ['Waffe', 'Helm', 'Rüstung', 'Ring', 'Schild', 'Schuhe', 'Gürtel', 'Handschuhe', 'Amulett'];
/** Anordnung der zehn Plätze: Platzart und wievielter davon */
export const PUPPE = [[1, 0], [8, 0], [0, 0], [4, 0], [2, 0], [7, 0], [6, 0], [5, 0], [3, 0], [3, 1]];
/** Was beim Ablegen geschieht, Nummern wie V_ in hand.rs. Ab 40 geht es nicht. */
export const TUERBONUS = (zu, offen) => `Türen: +${zu} % Wirkung${offen ? `, ${offen} ${offen > 1 ? 'Zugänge sind' : 'Zugang ist'} noch offen` : ', alles dicht'}.`;
export const TUERTIPP = 'Eine Tür direkt am Zugang bringt bis zu 15 % mehr Wirkung.';
export const GRIFF_FOLGE = { 1: 'Hier absetzen.', 2: 'Zum Training absetzen.', 3: 'Zum Forschen absetzen.', 4: 'An den Amboss stellen.', 5: 'An die Werkbank stellen.', 6: 'Schlafen legen.', 7: 'Zum Essen absetzen.', 8: 'Feiern lassen.', 9: 'Auf das Gerät schnallen. Die Ausrüstung fällt zu Boden, die Laune auch.', 11: 'Durch den Spalt entlassen. Für immer.',
  20: 'In die Zelle sperren.', 21: 'Foltern, bis er gebrochen ist.', 23: 'Zu Heldenfleisch verarbeiten. Sofort.', 24: 'Freilassen. Er erzählt oben von dir.', 25: 'Bewusstlos liegen lassen.', 26: 'Schlachten, die Ausrüstung bleibt übrig. Seine Freunde werden toben und es trotzdem essen.',
  30: 'Hier ablegen.', 31: 'Einlagern.', 33: 'Dieser Kreatur anlegen.', 34: 'Dieser Kreatur zu essen geben.',
  40: 'Hier ist kein Platz mehr.', 41: 'Das geht hier nicht.', 42: 'Mehr ist aus ihm nicht herauszuholen.', 43: 'Dieser Boden hat keine Verbindung zum Herz.', 44: 'Geschlachtet wird nur in der Schlachterei.', 45: 'In der Tür steht jemand.' };
/** Wohin mit einem Gefangenen? Für den Hinweis in Steckbrief und Liste. */
export const GEFANGEN = 'Gefängnis: einsperren. Folterkammer: brechen. Schlachterei: Fleisch. Freier Boden oder Treppe: freilassen.';
/** Wesenszüge, Nummern wie TR_ in gemuet.rs */
export const WESEN = [null, ['Faul', 'Arbeitet langsamer und ruht gern.'], ['Fleißig', 'Arbeitet schneller und ruht selten.'], ['Gierig', 'Verlangt mehr Zulage, freut sich dafür doppelt.'], ['Verfressen', 'Wird schneller hungrig.'], ['Feige', 'Weicht früh aus dem Kampf.'], ['Tollkühn', 'Weicht nicht zurück, auch verwundet nicht.'], ['Jähzornig', 'Fängt schnell Streit an.'], ['Gesellig', 'Freundet sich leicht an. Allein wird sie trübsinnig.'], ['Einzelgängerisch', 'Mag kein Gedränge.'], ['Eitel', 'Verträgt keine Schelle und keine Absage.'], ['Treu', 'Beruhigt sich schnell wieder.'], ['Nachtragend', 'Vergisst keine Feindschaft.']];
/** Wünsche, Nummern wie W_ in gemuet.rs: Titel und was dagegen hilft */
export const WUNSCH = [null, ['Will eine Zulage', 'Im Steckbrief auf Zulage zahlen klicken.'], ['Will Heldenfleisch', 'Fleisch oder einen Toten auf sie fallen lassen, oder die Wirtschaft brät welches.'], ['Will feiern', 'Setz sie mit Gold im Beutel in der Wirtschaft ab.'], ['Will bessere Ausrüstung', 'Sie sucht selbst in der Waffenkammer. Helden bringen Nachschub.'], ['Will kämpfen', 'Der nächste Held, an den sie gerät, genügt.'], ['Ein Feind soll verschwinden', 'Entlasse den Rivalen durch den Spalt oder sorge für Versöhnung.'], ['Will Kraut', 'Stelle den Hebel im Trockenraum auf Bar. In der Wirtschaft raucht sie, sobald etwas auf dem Tisch steht.']];
const NAMEN = {
  1: ['Krümel', 'Schippe', 'Grubbel', 'Moppel', 'Stups', 'Knirsch', 'Humpel', 'Nuckel', 'Zottel', 'Maulwurf', 'Kiesel', 'Pumpel', 'Schaufel', 'Buddel', 'Matsch', 'Klumpen', 'Stolper', 'Husch', 'Zipfel', 'Knubbel', 'Brösel', 'Lurch', 'Flick', 'Sockel', 'Pfütze', 'Murkel', 'Tappel', 'Schlamm', 'Wusel', 'Knorz', 'Stummel', 'Kruste', 'Bibber', 'Hopps', 'Dreckspatz', 'Karre', 'Lehmann', 'Unkraut', 'Schwiele', 'Rumpel'],
  2: ['Gorrak', 'Hurz', 'Brumm', 'Kratz', 'Olmgrund', 'Schrabb', 'Murgel', 'Dumpf', 'Horrek', 'Zunder', 'Grulm', 'Wackerstein', 'Knorrak', 'Bolz', 'Trampf', 'Schnorch', 'Grobach', 'Rumpf', 'Holzkopf', 'Kragg', 'Wumm', 'Borstel', 'Gnurr', 'Schmatz', 'Ruppert', 'Klotz', 'Mumpitz', 'Drumm', 'Zausel', 'Haudrauf', 'Rülps', 'Ochsenfuß', 'Brocken', 'Stampf', 'Gurgel', 'Balgrund', 'Nackenrolf', 'Schwarte', 'Rauhbart', 'Klopp'],
  3: ['Morla', 'Stinkhut', 'Fung', 'Sporella', 'Modder', 'Lamelle', 'Schwarmgeist', 'Trüffel', 'Moderich', 'Knollfuß', 'Rotkappe', 'Myzel', 'Schleimling', 'Bovista', 'Reizker', 'Schwammbert', 'Muffel', 'Täubling', 'Ritterling', 'Hallimasch', 'Kremplinde', 'Hexenei', 'Fäulbert', 'Samtfuß', 'Schirmling', 'Gallert', 'Porling', 'Schimmelka', 'Knolle', 'Faltentin', 'Saftling', 'Schopfbert', 'Tintling', 'Morchelma', 'Feuchta', 'Wulst', 'Helmling', 'Ackerling', 'Schleierine', 'Dungbert'],
  4: ['Azgarath', 'Malgor', 'Brandur', 'Skorrath', 'Ignazar', 'Vulkanis', 'Baalruk', 'Drazgul', 'Aschemar', 'Pyrrhox', 'Morgrim', 'Zorndar', 'Beliaroth', 'Glutamar', 'Schlackur', 'Asmogar', 'Infernax', 'Rauchzahn', 'Magmaron', 'Hadrokk', 'Sulfurion', 'Abaddrak', 'Kohlmar', 'Zinnobar', 'Fegolath', 'Lavagor', 'Molochar', 'Brennwin', 'Schwefelhans', 'Orkusmar', 'Xarathul', 'Gehennar', 'Lohengrim', 'Funkazar', 'Kremator', 'Verdammnix', 'Uzgoroth', 'Belzemar', 'Nephrakk', 'Qualmodan'],
  5: ['Bruder Ohnegott', 'Malachias', 'Severin', 'Prior Schwarz', 'Nikodemus', 'Ambrosius', 'Zacharias', 'Valentinian', 'Abt Finster', 'Kasimir', 'Hieronymus', 'Balthasar', 'Pater Zweifel', 'Bruder Fluch', 'Dekan Nacht', 'Cyprian', 'Ignatius', 'Bruder Rabe', 'Diakon Asche', 'Kanonikus Krähe', 'Theophil', 'Eusebius', 'Pater Umnachtung', 'Bruder Ketzer', 'Anselmus', 'Prior Moder', 'Basilius', 'Bruder Stachel', 'Pankratius', 'Vikar Unheil', 'Tertullian', 'Pater Ohnmacht', 'Bruder Tinte', 'Honorius', 'Domherr Dunkel', 'Laurentius', 'Ex-Bischof Bruno', 'Bruder Seitensprung', 'Cassian', 'Pater Kaltwasser'],
  6: ['Nietmar', 'Rostgunde', 'Amboss', 'Eisenhard', 'Bolzen', 'Scharnier', 'Knarz', 'Zange', 'Hammerlind', 'Blechbert', 'Schraubald', 'Zunderich', 'Klammer', 'Schlackbert', 'Flansch', 'Nagelfritz', 'Muttern-Uwe', 'Esselin', 'Glühbert', 'Grat', 'Feilgunde', 'Ankerkarl', 'Rasselbert', 'Ölkanne', 'Stahlhans', 'Spanferkel', 'Keilhard', 'Blechtrude', 'Nietenfritz', 'Kettfaden', 'Ziegbert', 'Kupferkurt', 'Klöppel', 'Schweißnaht', 'Rosthilde', 'Gewinde', 'Hartmut', 'Spindel', 'Kolbenfraß', 'Lötmar'],
  7: ['Der Vergessene', 'Zelle Neun', 'Kettfried', 'Der Stille', 'Blassgesicht', 'Lebenslang', 'Seufz', 'Der Letzte', 'Karzer', 'Lumpenhans', 'Fahl', 'Niemand', 'Gitterich', 'Nummer Sechs', 'Der Unschuldige', 'Hungerhaken', 'Strichliste', 'Wimmer', 'Der Verlegte', 'Klopfzeichen', 'Fenstersturz', 'Ohnelicht', 'Der Eingemauerte', 'Schlotter', 'Rasselkarl', 'Bleichert', 'Der Zugeschneite', 'Schattenriss', 'Wasser und Brot', 'Der Begnadigte', 'Kalkgesicht', 'Moderhauch', 'Lochfraß', 'Zelle Dreizehn', 'Kreidestrich', 'Der Übersehene', 'Klirrfried', 'Dunkelhaft', 'Seelchen', 'Halbvergessen'],
  8: ['Peitschka', 'Baronin Au', 'Fräulein Zwick', 'Madame Schnürle', 'Lady Striem', 'Gräfin Wehe', 'Herrin Helga', 'Contessa Klemm', 'Leda', 'Frau Doktor Dorn', 'Mistress Ute', 'Schwester Streng', 'Madame Rohrstock', 'Oberin Gnadenlos', 'Fürstin Fessel', 'Fräulein Rohrstab', 'Lady Lack', 'Äbtissin Autsch', 'Gouvernante Gerda', 'Madame Absatz', 'Zarin Zwang', 'Frau Direktor Knute', 'Lady Latex', 'Mutter Oberin Hart', 'Herzogin Hieb', 'Madame Mieder', 'Signora Schmerz', 'Gräfin Gerte', 'Freifrau von Folter', 'Fräulein Fein', 'Lederlotte', 'Madame Maß', 'Baroness Biss', 'Tante Tadel', 'Lady Leine', 'Meisterin Mia', 'Frau Strengfeld', 'Madame Migräne', 'Prinzessin Pein', 'Kerkerkatja'],
  9: ['Urgosch', 'Gruschka', 'Bolgur', 'Schragga', 'Mugrah', 'Narb', 'Hackfress', 'Drosch', 'Gnarok', 'Knochenbeiß', 'Vargha', 'Rotauge', 'Ugruk', 'Zahnbrech', 'Schlagdruff', 'Brakka', 'Morgosch', 'Krull', 'Haxxa', 'Orgbart', 'Wutz', 'Gorbasch', 'Blutschnauz', 'Rammdösig', 'Druschka', 'Keulrich', 'Schädelhauer', 'Nogrob', 'Spaltaxt', 'Grimmork', 'Zerra', 'Bruchnas', 'Hordulf', 'Skragg', 'Mampf', 'Balgrasch', 'Grollax', 'Stoßzahn', 'Fausthans', 'Urrgh'],
  10: ['Walpurga', 'Krötlinde', 'Mutter Galle', 'Isgard', 'Schierling', 'Alraune', 'Base Warzel', 'Nachtschatten', 'Belladonna', 'Grimhild', 'Tollkirsche', 'Mechthild', 'Muhme Moder', 'Rabea', 'Eulalia', 'Mutter Rotz', 'Bilse', 'Gundel', 'Fingerhut', 'Tante Tod', 'Xanthippe', 'Knochenlise', 'Base Bitter', 'Lilith', 'Unkenruth', 'Warzilda', 'Hekuba', 'Rauhnacht', 'Trude Trüb', 'Besenbärbel', 'Spinnwebke', 'Sibylle', 'Kräuterkuni', 'Mutter Unheil', 'Eisenkraut', 'Drudenlis', 'Kunigunde', 'Gallapfel', 'Schwester Schwefel', 'Morgana vom Moor'],
  11: ['Alb', 'Trübsinn', 'Mahra', 'Schlafraub', 'Schwarzmähne', 'Grausen', 'Mitternacht', 'Hufschlag', 'Lichtlos', 'Schattentritt', 'Beklemm', 'Dunkelross', 'Kaltschweiß', 'Rabenhuf', 'Nebelmähne', 'Trauerflor', 'Hexenritt', 'Finsternis', 'Bleihuf', 'Ohneschlaf', 'Totentanz', 'Zähneklapper', 'Grabeshauch', 'Mahrtin', 'Nachtwind', 'Leichenzug', 'Fahlmähne', 'Sargdeckel', 'Schreckhaft', 'Schwermut', 'Unruh', 'Nimmerwach', 'Aschehuf', 'Wiedergänger', 'Düsterross', 'Seelenstall', 'Kohlrabe', 'Sternlos', 'Apokalypferd', 'Albertine'],
  12: ['Schnellfinger', 'Rasko', 'Filou', 'Messer-Ede', 'Kniff', 'Dietrich', 'Flitz', 'Halunke', 'Ganove', 'Schlitz', 'Knuck', 'Langohr', 'Beutelschneid', 'Klau-Klaus', 'Dolchgert', 'Schleicher', 'Pfiffikus', 'Nachtfalter', 'Taschenmaxe', 'Wiesel', 'Mauser', 'Kurzer Prozess', 'Leisetritt', 'Falschspiel', 'Kapuzenkarl', 'Silberzunge', 'Drahtig', 'Einbruch-Erni', 'Schattenlui', 'Barfuß', 'Hehler-Heinz', 'Gauner', 'Lange Leine', 'Stiletto', 'Hintertür', 'Spitzbub', 'Zinker', 'Fuchsbau', 'Ohnespur', 'Kalle Kralle'],
  13: ['Sir Mordrick', 'Aldric', 'Wulfram', 'Rabenstein', 'Sir Gallus', 'Tankred', 'Hagen', 'Ritter Namenlos', 'Eberwin', 'Isenbart', 'Sir Reue', 'Gernot', 'Sir Eidbruch', 'Gawan der Falsche', 'Volkmar', 'Schwarzer Bertram', 'Sir Lanzelos', 'Dietrich von Unten', 'Falkenhayn', 'Sir Rostig', 'Ritter Trauerrand', 'Gunther', 'Sir Bruch', 'Konrad Ohneland', 'Hartwig', 'Sir Düster', 'Ruprecht', 'Graf Grimm', 'Sir Verrat', 'Brun', 'Ortwin', 'Ritter Seelenlos', 'Sir Sündfall', 'Arnulf', 'Ritter Kelchlos', 'Baldur', 'Sir Umkehr', 'Lothar', 'Sir Kain', 'Mordwin'],
  16: ['Hinz', 'Kunz', 'Jörg', 'Veit', 'Ulrich', 'Hans', 'Klaus', 'Götz', 'Ruprecht', 'Bastian', 'Michel', 'Peter', 'Balzer', 'Lienhard', 'Contz', 'Wendel', 'Endres', 'Fritz', 'Heinz', 'Matthes'],
  17: ['Falk', 'Robin', 'Birk', 'Erle', 'Waidmann', 'Hubertus', 'Pirsch', 'Silvan', 'Reiher', 'Luchs', 'Forst', 'Wieland', 'Habicht', 'Rotbart', 'Moritz', 'Eibe', 'Hasso', 'Fährte', 'Marder', 'Tell'],
  18: ['Fips', 'Mausi', 'Luk', 'Schmitz', 'Elster', 'Rolf', 'Kniebis', 'Nepomuk', 'Zwirn', 'Flinkbert', 'Tim', 'Pieps', 'Klimper', 'Bodo', 'Fingerhans', 'Mucki', 'Stibitz', 'Ralle', 'Kleingeld', 'Dippel'],
  19: ['Agnes', 'Hildegard', 'Barbara', 'Ottilie', 'Klara', 'Magda', 'Apollonia', 'Theresia', 'Gertrud', 'Martha', 'Notburga', 'Elisabeth', 'Franziska', 'Walburga', 'Lioba', 'Ursula', 'Adelheid', 'Monika', 'Ruth', 'Cäcilia'],
  20: ['Stollenkarl', 'Knuff', 'Bergfried', 'Schlegel', 'Hauer', 'Kaspar', 'Grubenlicht', 'Steiger', 'Wetterhans', 'Eisenbert', 'Schacht', 'Fäustel', 'Kumpelrolf', 'Bohrbert', 'Flöz', 'Halde', 'Glückauf', 'Barthel', 'Stempel', 'Kieselbert'],
  21: ['Philippa', 'Seraphina', 'Aurelia', 'Ismene', 'Funkenhild', 'Valeria', 'Konstanze', 'Lucretia', 'Magistra Blitz', 'Esmeralda', 'Theodora', 'Celestine', 'Ophelia', 'Rosamunde', 'Cordula', 'Melisande', 'Beatrix', 'Fulgentia', 'Sidonia', 'Penelope'],
  22: ['Gottfried', 'Kunibert', 'Leonhard', 'Roland', 'Godehard', 'Gottlieb', 'Amandus', 'Pius', 'Clemens', 'Siegbert', 'Benedikt', 'Albrecht', 'Florian', 'Raimund', 'Meinrad', 'Konstantin', 'Adalbert', 'Bonifaz', 'Sankt Egbert', 'Traugott'],
  23: ['Karl', 'Otto', 'Franz', 'Willi', 'Emil', 'Erwin', 'Horst', 'Anton', 'Bernd', 'Dieter', 'Egon', 'Gustav', 'Heini', 'Jupp', 'Kurt', 'Ludwig', 'Norbert', 'Paul', 'Rudi', 'Theo'],
  24: ['Sir Kunibert', 'Parzival', 'Erec', 'Iwein', 'Wigald', 'Gawan', 'Sir Hochmut', 'Engelbert', 'Gahmuret', 'Sir Edelmut', 'Friedhelm', 'Eckehard', 'Sir Blankenstein', 'Lanzelot der Kleine', 'Hartmann', 'Sir Pferdlos', 'Berthold', 'Sir Prahl', 'Walther', 'Tristan'],
  25: ['Pater Anselm', 'Bruder Tuck nicht', 'Hochwürden', 'Pater Pius', 'Kaplan Klingel', 'Pater Brauner', 'Bruder Lukas', 'Pfarrer Weih', 'Pater Ralf nicht', 'Diakon Dominik', 'Bruder Jakob', 'Pater Gabriel', 'Pastor Donner', 'Vikar Veit', 'Bruder Benno', 'Pater Leopold', 'Prälat Prunk', 'Pater Severus', 'Bruder Martin', 'Kaplan Kreuz'],
  26: ['Uriel', 'Raphael', 'Ariel', 'Haniel', 'Jophiel', 'Zadkiel', 'Cassiel', 'Remiel', 'Sariel', 'Anael', 'Phanuel', 'Barachiel', 'Jeremiel', 'Selaphiel', 'Azrael', 'Camael', 'Raziel', 'Muriel', 'Nathanael', 'Daniel'],
  27: ['Michael', 'Gabriel der Große', 'Metatron', 'Sandalphon', 'Seraphiel', 'Uriel Flammenschwert', 'Israfel', 'Chamuel der Harte', 'Raguel', 'Zerachiel'],
  28: ['Sternenstaub', 'Zuckerhuf', 'Regenbogina', 'Glitzerhorn', 'Lichtmähne', 'Schneeweiß', 'Silberschweif', 'Wolkentanz', 'Mondscheinchen', 'Prinzessin Wiehera', 'Funkelhuf', 'Sonnenstich', 'Keuschheit', 'Puderzucker', 'Herzensbrecher', 'Sankt Hafer', 'Rosenhuf', 'Wunderbar', 'Unschuld', 'Zahnfee'],
};
// Beinamen: die ersten werden gebeugt, die übrigen passen zu allen
const BEI_ART = ['Ältere', 'Jüngere', 'Zweite', 'Ungewaschene', 'Zahnlose', 'Einarmige', 'Gierige', 'Unausgeschlafene', 'Vergessliche', 'Blasse', 'Kahle', 'Laute', 'Schielende', 'Verlauste', 'Dreimalkluge', 'Unbelehrbare', 'Rußige', 'Hinkende', 'Bucklige', 'Angebrannte', 'Stinkende', 'Schweigsame', 'Verfluchte', 'Ungetaufte', 'Exkommunizierte', 'Bestechliche', 'Vorletzte', 'Unverdauliche'];
const BEI = ['Einohr', 'Narbengesicht', 'aus der Tiefe', 'Schiefzahn', 'Eisenmagen', 'Knochenbrecher', 'Rattenfreund', 'von nebenan', 'ohne Reue', 'mit dem Löffel', 'vom dritten Loch', 'Halbtot', 'Krummrücken', 'Nasenbein', 'Blutwurst', 'aus dem Beichtstuhl', 'auf Bewährung', 'Warzenkönig', 'Sieben Finger', 'Kerzenfresser', 'Sargnagel', 'Glockentod', 'Weihrauchallergie', 'Doppelkinn', 'vom Blutacker', 'Dornenkrone'];
// Helden tragen fromme oder großspurige Beinamen
const BEI_HELD = ['der Fromme', 'vom Kirchplatz', 'der Mutige', 'aus Oberammerdorf', 'der Selbsternannte', 'vom Heiligen Stuhlbein', 'der Unbefleckte', 'aus der dritten Reihe', 'der Zuversichtliche', 'mit Attest', 'der Hochgelobte', 'von und zu', 'der Kreuzbrave', 'vom Klosterberg', 'der Kurzentschlossene', 'im Auftrag des Herrn'];
const WEIB = new Set(['Morla', 'Sporella', 'Rostgunde', 'Leda', 'Vargha', 'Mahra', 'Lamelle', 'Hammerlind', 'Kremplinde', 'Schimmelka', 'Morchelma', 'Feuchta', 'Schleierine', 'Feilgunde', 'Blechtrude', 'Rosthilde', 'Esselin', 'Gruschka', 'Schragga', 'Brakka', 'Haxxa', 'Druschka', 'Zerra', 'Albertine', 'Finsternis', 'Trauerflor', 'Mausi', 'Elster', 'Knolle', 'Pfütze', 'Kruste', 'Schaufel', 'Schwarte']);
const FRAUEN = new Set([8, 10, 19, 21, 28]);
/** Auswahl des Namens aus der Kennung, für alle Sprachen gleich. bei: Nummer des Beinamens, -1 ohne */
export function namenswahl(id, zahl) {
  const w = Math.imul(id ^ 0x5bd1, 0x9e3779b1) >>> 0, v = w >>> 7;
  return { nr: w % zahl, bei: v % 5 > 2 ? -1 : v >>> 3 };
}
/** Rufname aus Kennung und Art, bleibt damit immer gleich */
export function rufname(id, kind) {
  const l = NAMEN[kind];
  if (!l) return EINHEIT[kind];
  const { nr, bei } = namenswahl(id, l.length), n = l[nr], frau = FRAUEN.has(kind) || WEIB.has(n);
  if (/ /.test(n) || bei < 0) return n;
  if (kind > 15) return `${n} ${BEI_HELD[bei % BEI_HELD.length].replace(/^der /, frau ? 'die ' : 'der ')}`;
  const b = bei % (BEI_ART.length + BEI.length);
  return `${n} ${b < BEI_ART.length ? (frau ? 'die ' : 'der ') + BEI_ART[b] : BEI[b - BEI_ART.length]}`;
}
/** Rufname ohne Beinamen, für enge Stellen */
export const kurzname = n => n.split(/ (?=der |die |das |aus |vom |von |mit |ohne |zu |Eisen|Ein|Narb|Schief)/)[0];
export const bande = v => v >= 70 ? 'unzertrennlich' : v >= 40 ? 'Kumpel' : v > 0 ? 'versteht sich gut' : v <= -70 ? 'Todfeind' : v <= -40 ? 'Feind' : 'geht sich aus dem Weg';
/** Balken im Steckbrief */
export const WERTE = { erfahrung: 'Erfahrung', satt: 'Sättigung', ausgeruht: 'Ausgeruht', laune: 'Laune', trotz: 'Trotz', sucht: KRAUT.bar };
export const LASTEN = ['leicht: weite, schnelle Rolle', 'mittel: normale Rolle', 'schwer: träge Rolle, kaum Schutz'];
export const MARKEN = { elite: 'Elitekämpfer: zäher als gewöhnliche Helden und gut gegen Elemente geschützt.', gesegnet: 'Steht noch auf gesegnetem Boden und ist unverwundbar.', fallen: p => p >= 100 ? 'Fallen können ihm nichts anhaben.' : `Fallen wirken nur zu ${100 - p} %.`, fuehrt: 'Führt diese Heldengruppe an. Fällt er im Nahkampf, verlieren die anderen kurz den Kopf.', eifer: 'Frisch gemaßregelt: arbeitet und läuft schneller.', stoert: 'Ein Wühler wuselt herum und stört.' };
/** Längere Erklärungen für das Fragezeichen */
export const ERKLAERT = {
  feld: ['Der Rand der Welt. Hier geht es nicht weiter.', 'Mit dem Werkzeug Graben markieren, dann räumen Wühler sie weg. Je Feld etwa zwei Sekunden Arbeit.', 'Wühler bringen das Gold in Schatzkammern oder zum Herz. Ist kein Platz, bleibt es liegen. Einmal eingelagert, muss es niemand mehr tragen: Sold, Einnahmen und Ausgaben lassen die Haufen wachsen und schrumpfen.', 'Gibt endlos Gold her und verschwindet nie. Lohnt sich für einen festen Trupp Wühler.', 'Wühler verstärken Wände an beanspruchtem Boden von selbst. Sie machen Räume besser und Decken höher.', 'Wühler legen Pflaster und Adern darüber, sobald er an dein Reich grenzt.', 'Dein Boden. Nur hier entstehen Räume und Fallen, und nur er ist über Adern mit dem Herz verbunden.', 'Wer hindurchgeht, wird langsamer. Fliegende stört es nicht.', 'Niemand geht hindurch. Aufschütten macht sie begehbar. Schlafplätze direkt daneben locken Dämonen an.', 'Der Mittelpunkt von allem. Es speichert Gold, füllt deine Heiltränke auf, heilt langsam von selbst und ruft alle Kreaturen herbei, sobald ein Feind nur noch ein Feld entfernt ist. Wühler kämpfen erst mit, wenn es nur noch halb schlägt. Kurz vor dem Ende bäumt es sich einmal je Angriff auf. Sein Puls steigt, wenn Helden nah sind. Seine Adern spüren Helden.', 'Aus ihm kommen Kreaturen, auch wenn gerade kein Nest frei ist. Wer keines findet, wird bald unzufrieden. Welche kommen, hängt von deinen Räumen ab. Neue gehen zuerst zum Herz und schwören. Setzt du eine Kreatur darauf ab, geht sie für immer.', 'Von hier kommen Heldengruppen. Ein Gefangener, den du hier absetzt, ist sofort frei. Der Boden im Umkreis von zwei Feldern ist gesegnet: keine Fallen, keine Räume, nicht aufzuschütten, und wer sich dort sammelt, ist unverwundbar.', '', '', 'Heilt langsam von selbst. Wühler flicken schneller.', 'Heilt langsam von selbst. Wühler flicken schneller.'],
  adern: 'Adern verbinden jeden Raum mit dem Herz. Schwarze Pulse darin laufen von Helden zum Herz und verraten, wo sie stehen.',
  gold: g => `${g} Gold liegt herum. Wühler sammeln es ein, sobald Platz ist. Die Hand rührt es nicht an.`,
  leiche: ['Überreste', 'Wühler werfen sie auf den Kompost, dort wird Dünger daraus. Ohne Kompost vergehen sie nach drei Minuten, oder ein Hungriger macht sich darüber her. Erzengel würden Helden wiederbeleben.'],
  ware: { 0: 'Beutestück. Wühler bringen es in die Waffenkammer oder zum Herz. Auf eine Kreatur fallen gelassen, legt sie es an, wenn es besser ist.', 1: 'Rohe Pilze. Gehören in die Speisekammer, gekocht schmecken sie besser.', 2: 'Heldenfleisch. Hängt in der Schlachterei und kommt dann als Braten in die Wirtschaft. Alle lieben es.', 3: 'Überreste. Gehören auf den Kompost.', 7: 'Dünger. Gehört in den Growroom: Kraut wächst damit fast dreimal so schnell und wird Premium.', 5: 'Frisch geerntetes Kraut. Muss im Trockenraum an die Leine.', 6: 'Getrocknetes Kraut. Geht je nach Hebel zu den Helden oder in die Wirtschaft. Beides lässt sich auch mit der Hand hinbringen.' },
  lord: ['Dungeon-Lord', 'Das bist du. Mit der Taste für „Lord steuern“ gehst du selbst.'],
};
const X_KLASSE = ['', ', magisch', ', selten'];
// Grundname und Geschlecht, damit die Beiwörter passen
const STUECK = [
  [],
  [['Kochtopf', 'm'], ['Eisenhut', 'm'], ['Topfhelm', 'm'], ['Prunkhelm', 'm'], ['Vorgängerkrone', 'f']],
  [['Lederwams', 'n'], ['Kettenhemd', 'n'], ['Brustpanzer', 'm'], ['Plattenpanzer', 'm'], ['Drachenhaut', 'f']],
  [['Vorhangring', 'm'], ['Kupferring', 'm'], ['Siegelring', 'm'], ['Rubinring', 'm'], ['Totenring', 'm']],
  [['Fassdeckel', 'm'], ['Holzschild', 'm'], ['Wappenschild', 'm'], ['Turmschild', 'm'], ['Schädelschild', 'm']],
  [['Latschen', 'p'], ['Lederstiefel', 'p'], ['Eisenschuhe', 'p'], ['Panzerstiefel', 'p'], ['Schattenstiefel', 'p']],
  [['Strick', 'm'], ['Ledergürtel', 'm'], ['Nietengürtel', 'm'], ['Kettengürtel', 'm'], ['Titanengurt', 'm']],
  [['Fäustlinge', 'p'], ['Lederhandschuhe', 'p'], ['Kettenhandschuhe', 'p'], ['Panzerhandschuhe', 'p'], ['Klauenhandschuhe', 'p']],
  [['Knochenanhänger', 'm'], ['Kupferamulett', 'n'], ['Mondamulett', 'n'], ['Blutamulett', 'n'], ['Herzamulett', 'n']],
];
const ENDUNG = { m: 'er', f: 'e', n: 'es', p: 'e' };
// Wie in beute.rs: 1 bis 7 Präfixe (Beiwort), 8 bis 14 Suffixe
const PRAEFIX = ['', 'Grausam', 'Gehärtet', 'Zäh', 'Glühend', 'Flink', 'Unbeugsam', 'Standhaft'];
const SUFFIX = ['des Bären', 'des langen Atems', 'der Tiefe', 'des Blutegels', 'der Eile', 'der Heilung', 'des Henkers'];
const VORNAME = ['Blutiger', 'Stiller', 'Letzter', 'Kalter', 'Ewiger', 'Schwarzer', 'Hungriger', 'Fahler', 'Bitterer', 'Rostiger', 'Tauber', 'Grimmiger'];
const NACHNAME = [['Biss', 'Zorn', 'Richter', 'Dorn'], ['Blick', 'Schädel', 'Wächter', 'Traum'], ['Kerker', 'Mantel', 'Sarg', 'Trost'], ['Schwur', 'Kreis', 'Bund', 'Funke'], ['Wall', 'Trotz', 'Riegel', 'Grabstein'], ['Tritt', 'Gang', 'Pfad', 'Tanz'], ['Halt', 'Würger', 'Knoten', 'Hunger'], ['Griff', 'Handschlag', 'Hebel', 'Raub'], ['Anker', 'Puls', 'Eid', 'Abschied']];
/** Waffenarten, Reihenfolge wie Item::class in beute.rs */
export const WAFFENART = ['Schwert', 'Großschwert', 'Streitkolben', 'Speer', 'Dolche'];
export const WAFFENART_INFO = ['ausgewogen', 'langsam, weit, wirft um', 'bricht Schilde', 'lange Stiche', 'schnell, stark von hinten'];
const WAFFEN = [
  [['Rostklinge', 'f'], ['Schwert', 'n'], ['Ritterschwert', 'n'], ['Runenklinge', 'f'], ['Königsmörder', 'm']],
  [['Schartenschwert', 'n'], ['Zweihänder', 'm'], ['Henkersschwert', 'n'], ['Runenspalter', 'm'], ['Dämonenschwert', 'n']],
  [['Nagelkeule', 'f'], ['Streitkolben', 'm'], ['Flügelkolben', 'm'], ['Runenhammer', 'm'], ['Schädelbrecher', 'm']],
  [['Spieß', 'm'], ['Speer', 'm'], ['Hellebarde', 'f'], ['Runenspeer', 'm'], ['Drachenstecher', 'm']],
  [['Küchenmesser', 'p'], ['Dolche', 'p'], ['Meucheldolche', 'p'], ['Runendolche', 'p'], ['Schattenzähne', 'p']],
];
export function gegenstand(i) {
  const [name, g] = (i.slot ? STUECK[i.slot] : WAFFEN[(i.name ?? 0) % 5])[Math.max(0, Math.min(4, i.tier - 1))];
  if (i.rarity === 2) return `${VORNAME[i.name % 12]} ${NACHNAME[i.slot][(i.name / 12 | 0) % 4]} (${name})`;
  const pre = i.affix.find(a => a[0] < 8), suf = i.affix.find(a => a[0] > 7);
  return `${pre ? PRAEFIX[pre[0]] + ENDUNG[g] + ' ' : ''}${name}${suf ? ' ' + SUFFIX[suf[0] - 8] : ''}`;
}
const pz = v => Math.round(v * 100) + ' %', ganz = v => String(Math.round(v));
const AFFIX = [null, v => `+${pz(v)} Schaden`, v => `+${pz(v)} Rüstung`, v => `+${ganz(v)} Ausdauer`, v => `+${pz(v)} Zauberkraft`, v => `+${pz(v)} Angriffstempo`, v => `+${ganz(v)} Standfestigkeit`, v => `+${pz(v)} Blockwirkung`,
  v => `+${ganz(v)} Leben`, v => `+${pz(v)} Ausdauererholung`, v => `+${pz(v)} Manaerholung`, v => `${pz(v)} Lebensraub`, v => `+${pz(v)} Lauftempo`, v => `+${(v * 20).toFixed(1).replace('.', ',')} Leben je Sekunde`, v => `+${pz(v)} Schaden bei Kontern`];
/** Element eines Stücks: Waffen teilen es aus, alles andere schützt */
export const elementZeile = i => !i.elem ? '' : i.slot ? `Schützt zu ${Math.round(i.spark * 100)} % vor ${ELEMENT[i.elem]}` : `+${Math.round(i.spark * 100)} % Schaden als ${ELEMENT[i.elem]}. ${ELEMENT_INFO[i.elem]}`;
export const affix = (t, v) => AFFIX[t](v);
// Grundwirkung je Platz, wie Perk::of in beute.rs
export const WIRKUNG = [m => `+${pz(m * .18)} Schaden`, m => `+${ganz(m * 14)} Leben`, m => `+${pz(m * .1)} Rüstung`, m => `+${pz(m * .07)} Zauberkraft`, m => `Blockt ${pz(Math.min(.95, .58 + .06 * m))} des Schadens`, m => `+${(m * 1.2).toFixed(1).replace('.', ',')} % Lauftempo`, m => `+${ganz(m * 5)} Ausdauer`, m => `+${ganz(m * 2)} % Angriffstempo`, m => `+${pz(m * .1)} Mana, +${(m * .12).toFixed(1).replace('.', ',')} Leben je Sekunde`];
export const STUFE = ['Friedlich', 'Leicht', 'Normal', 'Schwer', 'Albtraum'];
export const STUFE_INFO = ['Keine Angriffe. Laufende Gruppen ziehen sofort ab.', 'Kleinere Gruppen, längere Pausen.', 'So ist es gedacht.', 'Größere Gruppen, kürzere Pausen.', 'Für Leute mit einem sehr guten Dungeon.'];
export const laune = m => m > 75 ? 'bestens' : m > 50 ? 'zufrieden' : m > 25 ? 'mürrisch' : 'kurz vor der Kündigung';
/** Hinweise zur Wirtschaft */
export const SCHANKRAUM = { zu: 'Geschlossen: Die Wirtschaft braucht eine Fläche von mindestens 5 x 5 Feldern.', 1: 'Schankraum', 2: 'Durchgang hinter den Tresen', 3: 'Tresen mit Flaschenregal', 4: 'Tresen mit Fässern', 5: 'Herd mit Suppenkessel', 6: 'Grill mit Drehspieß' };
export const PREMIUM = 'Premium';
export const SCHAEDEL = n => [`${n} ${n === 1 ? 'Welle' : 'Wellen'} überstanden`, 'Jeder Anführer lässt etwas hier: den Schädel, wenn er fiel, sonst wenigstens den Helm. Zehn ergeben eine Pyramide.'];
/** Auftritte: Überzeile und ein Satz je Art */
export const AUFTRITT = { neu: 'Neu im Dungeon', held: 'An der Spitze der Helden', halten: 'Leertaste halten zum Überspringen' };
export const VORSPANN = { 2: 'Hat den Türsteher am Spalt überzeugt. Der sucht jetzt seine Zähne.', 3: 'Bringt Sporen, Feuchtigkeit und Wohlbehagen.', 4: 'Lava in der Nachbarschaft, da konnte er nicht widerstehen.', 5: 'Hat der Kirche gekündigt. Schriftlich, in Blut.', 6: 'Fragt als Erstes nach der Esse und als Zweites nach dem Bier.', 7: 'Kennt jede Zelle von innen und will eine mit Aussicht.', 8: 'Hat die Bänke der Folterkammer schon auf den ersten Blick für zu niedrig befunden.', 9: 'Hat gehört, hier werde gekämpft. Stimmt.', 10: 'Kommt mit eigenem Kessel und fremden Fröschen.', 11: 'Wo er geht, träumen selbst die Steine schlecht.', 12: 'War schon drin, bevor jemand die Tür geöffnet hat.', 13: 'Ein Eid gebrochen, einer frei.' };
export const VORSPANN_HELD = ['Geschworen hat er: Dieses Herz schlägt nicht mehr lange.', 'Weihwasser, Stahl und ein Lied auf den Lippen.', 'Die Bischöfe haben ihm Ablass versprochen, im Voraus.', 'Hinter ihm betet eine ganze Stadt. Vor ihm liegst du.'];
export const NOTBILD = n => n > 0 ? 'Der Browser gibt gerade keine 3D-Grafik her. Solange läuft das Spiel in einer einfachen Ansicht weiter, die volle Grafik kommt von selbst zurück.' : 'Die Grafikkarte hat sich verabschiedet. Das Bild wird neu aufgebaut, das Spiel läuft weiter.';
/** Statistik: Überschriften und Zeilen, Reihenfolge wie gruppen in chronik.js */
export const CHRONIK = [
  ['Der Dungeon', 'Spielzeit', 'Punkte', 'Gebiet', 'Gegraben', 'Aufgeschüttet', 'Prunkgewölbe', 'Bekanntheit'],
  ['Helden', 'Heldengruppen', 'Größte Welle', 'Dem Herz nahe gekommen', 'Besiegte Helden', 'Gefallene Anführer', 'Besiegte Erzfeinde', 'Schädel und Helme am Herz', 'Gefangen genommen', 'Unter der Folter gebrochen', 'Freigelassen'],
  ['Kraut', 'Angebaut', 'davon Premium', 'Exportiert', 'davon Premium', 'Geraucht', 'davon Premium', 'Erlös aus dem Export', 'Leichen auf dem Kompost', 'Dünger gewonnen'],
  ['Wirtschaft', 'Einnahmen insgesamt', 'Geschürft', 'Umsatz der Wirtschaft', 'Suppe und Bier serviert', 'Heldenfleisch serviert', 'Gefangene geschlachtet', 'Gezahlter Sold', 'Gestohlen', 'Geschmiedete Stücke'],
  ['Eigene Leute', 'Durch den Spalt gekommen', 'Aufstiege', 'Bewusstlos geschlagen', 'Ins Bett gerettet', 'Verloren', 'Aus Frust gegangen', 'Prügeleien', 'Tode des Lords'],
];
export const EINHEITSWORT = { felder: 'Felder', koepfe: 'Köpfe', gruppen: 'Gruppen', buendel: 'Bündel', tueten: 'Tüten', gold: 'Gold', saecke: 'Säcke' };
/** Alles Übrige: Knöpfe, Hinweise und Beschriftungen aus hud.js und main.js */
export const UI = {
  sprache: 'Sprache',
  tasten: { Space: 'Leer', Arrow: 'Pfeil ' },
  autoStand: 'Automatisch gespeichert',
  standInfo: s => `${s.min} min gespielt, ${s.wellen} Heldengruppen, Karte ${s.n} x ${s.n}`,
  grund: r => ({ basis: 'per ?basis=1 abgeschaltet', kopf: 'Seite ist nicht cross-origin-isoliert (COOP/COEP fehlt)' })[r] ?? `Thread-Start fehlgeschlagen: ${r}`,
  messwerte: ['Bildrate', 'CPU je Bild', 'Draw Calls', 'Chunks', 'Tick', 'Einheiten', 'Threads', 'Speicher', 'Intern', 'GPU'],
  dreiecke: 'Dreiecke',
  chunks: (n, alle, neu) => `${n} von ${alle} sichtbar, zuletzt ${neu} neu`,
  einheiten: (n, lost, fest) => `${n}, verlorene Ticks ${lost}, festgefahren ${fest}`,
  kerne: n => `Kerne laut Browser: ${n}`,
  ausgabe: 'Ausgabe',
  messlauf: ['Einheiten', 'Bildrate', 'Tick', 'Ohne Rendern', 'Draw Calls', 'Speicher', 'Verlorene Ticks', 'Threads', 'Bild', 'GPU'],
  aufFeldern: n => `${n} auf 128 x 128 Feldern`,
  ziel: { fps: '(Ziel 60 FPS)', tick: '(Ziel unter 10 ms im Mittel)', calls: '(Ziel höchstens 300)', mb: '(Ziel unter 500 MB)' },
  software: ' Software-Rendering, zählt nicht',
  vergleich: (a, n, b) => `1 Thread ${a} ms, ${n} Threads ${b} ms je Tick`,
  keinVergleich: 'kein Vergleich, Threads nicht aktiv',
  kerneIst: n => `Kerne ${n}`,
  auf: 'auf',
  beschwoeren: 'Einen weiteren Wühler beschwören',
  wuehlerNehmen: 'Wühler in die Hand nehmen',
  herzAnsehen: 'Das Herz ansehen',
  herz: 'Herz',
  tempo: v => `Geschwindigkeit ${v}x`,
  pauseTipp: 'Pause. Bauen geht weiter.',
  ausruestung: 'Ausrüstung',
  kreaturen: 'Kreaturen',
  nester: 'Nester',
  mahlzeiten: 'Mahlzeiten',
  bauteile: 'Bauteile',
  bewusstlose: 'Bewusstlose. Wühler bringen sie ins Bett.',
  goldTipp: 'Gold und Platz in Herz und Schatzkammern',
  statistik: 'Statistik',
  menue: 'Menü',
  zerstoert: n => `!${n} zerstört, warten auf Gold und Bauteile.`,
  jeFeld: (info, preis) => `${info} ${preis} Gold je Feld.`,
  fallenPreis: (info, gold, teile) => `${info} ${gold} Gold und ${teile} Bauteile.`,
  egoTipp: 'Steh vom Thron auf und kümmere dich selbst darum.',
  gerade: 'Gerade',
  wuehlerPreis: n => n ? `+1 für ${n}` : '+1 gratis',
  nKreaturen: n => `${n} ${n === 1 ? 'Kreatur' : 'Kreaturen'}`,
  nNester: n => `${n} ${n === 1 ? 'Nest' : 'Nester'}`,
  nMahlzeiten: n => `${n} ${n === 1 ? 'Mahlzeit' : 'Mahlzeiten'} hinter dem Tresen`,
  reifePilze: n => `${n} reife Pilze`,
  teileVon: (n, max) => `${n} von ${max} Bauteilen`,
  krautVorrat: t => `Kraut: ${t}`,
  kraut: 'Kraut',
  nBewusstlos: n => `${n} bewusstlos. Wühler bringen sie ins Bett.`,
  bekanntheitIst: t => 'Bekanntheit: ' + t,
  lordStufe: n => `Dungeon-Lord, Stufe ${n}`,
  traenke: (taste, n, max) => `${taste}: Heiltrank ${n} von ${max}`,
  gegner: (name, art, stufe, fuehrt) => `${name}, ${art}, Stufe ${stufe}${fuehrt ? ', Anführer' : ''}`,
  abStufe: n => `, ab Stufe ${n}`,
  mausFangen: taste => `Klicken, um die Maus einzufangen. ${taste}: zurück in die Draufsicht.`,
  handVoll: 'Links: noch etwas aufnehmen. Rechts: fallen lassen, gehalten eins nach dem anderen.',
  handLeer: 'Links: aufnehmen. Rechts: Respektschelle.',
  frageHilfe: 'Klicken heftet die Erklärung an. Eigenen Kreaturen folgt die Ansicht. Escape beendet.',
  lordBereit: s => `Der Lord steht in ${s} s wieder bereit.`,
  lordZurueck: 'Der Lord ist auf dem Rückweg zum Thron und angreifbar.',
  pauseHilfe: 'Pause. Du kannst weiter planen und bauen.',
  unerreichbar: n => `${n} ${n > 1 ? 'Markierungen sind' : 'Markierung ist'} nicht erreichbar (grau).`,
  bekanntheit: 'Bekanntheit',
  bekanntheitTipp: 'Je bekannter, desto mehr und stärkere Helden, aber auch mehr Beute.',
  komma: (v, n) => v.toFixed(n).replace('.', ','),
  handHaelt: (n, max) => `Hand ${n} von ${max}`,
  liegtBewusstlos: 'liegt bewusstlos',
  gebrochen: 'gebrochen',
  teilsGebrochen: n => `${n} % gebrochen`,
  inZelle: 'in der Zelle',
  zelleTipp: 'Links: in die Hand nehmen. Rechts: Steckbrief.',
  gefangene: 'Gefangene',
  gefangeneTipp: 'Klicken nimmt sie in die Hand.',
  weitere: n => `und ${n} weitere`,
  truppStufe: (lv, laune) => `, Stufe ${lv}${laune ? ', ' + laune : ''}`,
  trotzig: 'trotzig',
  wunsch: 'Wunsch',
  truppTipp: (lv, m) => `Höchste Stufe ${lv}. Schlechteste Laune: ${m} von 100. Links: eine in die Hand nehmen, Untätige zuerst. Rechts: Steckbriefe der Reihe nach.`,
  schliessen: 'Schließen',
  nichtMehrDa: 'Nicht mehr da',
  nichtImDungeon: 'Nicht mehr im Dungeon.',
  artStufe: (art, n) => `${art}, Stufe ${n}`,
  wegtragen: 'Bewusstlose lassen sich mit der Hand wegtragen.',
  beziehungen: 'Beziehungen',
  kenntNiemand: 'Kennt hier noch niemanden näher.',
  mag: t => `Mag ${t}.`,
  magNicht: t => `Mag nicht: ${t}.`,
  imKampf: 'Im Kampf',
  fuehrtElement: (e, n, info) => `Führt ${e}, ${n} % zusätzlich. ${info}`,
  gegenElement: (n, v) => `${v < 1 ? 'Widersteht' : 'Anfällig für'} ${n} (${v < 1 ? '-' : '+'}${Math.round(Math.abs(1 - v) * 100)} %)`,
  kampfwerte: (d, r, k) => `Schaden ${d}, Rüstung ${r} %, besiegt: ${k}`,
  soldUndNest: (sold, offen, raum, min) => `Sold ${sold} Gold${offen ? `, ${offen} stehen aus` : ''}. ${raum ? `Schläft im Raum "${raum}".` : 'Hat kein Nest.'} Seit ${min} min hier.`,
  inDieHand: 'In die Hand nehmen',
  zulageTipp: 'Hebt die Laune und mildert Trotz. Erfüllt den Wunsch nach einer Zulage.',
  zulage: n => `Zulage zahlen, ${n} Gold`,
  ort: n => `. Ort: ${n}.`,
  verweigert: 'verweigert Arbeit',
  wartetNoch: n => `Wartet noch ${n} min, dann wächst der Trotz.`,
  meldungTipp: 'Rechtsklick zeigt, wo das war.',
  allesErledigt: 'Alles erledigt',
  naechsteSchritte: 'Nächste Schritte',
  ausblenden: 'Ausblenden',
  ausblendenTipp: 'Ausblenden. In den Einstellungen wieder einschaltbar.',
  zeigen: 'Zeigen',
  zurueck: 'Zurück',
  vorspruch: 'Baue einen Dungeon, auf den man stolz sein kann. Die Helden kommen von selbst.',
  fortsetzen: 'Fortsetzen',
  neuerDungeon: 'Neuer Dungeon',
  spielstaende: 'Spielstände',
  einstellungen: 'Einstellungen',
  klein: 'Klein, 64 x 64',
  mittel: 'Mittel, 96 x 96',
  gross: 'Groß, 128 x 128',
  karte: 'Karte',
  kartennummer: 'Kartennummer',
  kartennummerTipp: 'Gleiche Nummer, gleiche Karte',
  wirdGespeichert: 'Der laufende Dungeon wird vorher automatisch gespeichert.',
  beginnen: 'Beginnen',
  weiterspielen: 'Weiterspielen',
  heldenRufen: 'Heldengruppe jetzt rufen',
  ungeduldig: 'Für Ungeduldige',
  schwierigkeitIst: t => `Schwierigkeit: ${t}`,
  messen: 'Leistung messen',
  herzZerbrochen: 'Das Herz ist zerbrochen',
  ende: p => `Die Helden erzählen jetzt überall, es sei ganz leicht gewesen. Dir bleiben ${p} Punkte.`,
  bestenliste: 'Bestenliste',
  spalten: ['', 'Punkte', 'Wellen', 'Helden', 'Zeit', 'Stufe', 'Am'],
  nochLeer: 'Noch leer. Ein Dungeon steht ab der ersten Minute darin, und zwar mit seinem besten Stand.',
  standLaden: 'Spielstand laden',
  standName: d => `Dungeon, ${d}`,
  name: 'Name',
  speichern: 'Speichern',
  ohneNamen: 'Ohne Namen',
  veraltet: '. Aus einer älteren Version, nicht mehr spielbar.',
  laden: 'Laden',
  exportieren: 'Exportieren',
  wirklich: 'Wirklich?',
  loeschen: 'Löschen',
  nichtsGespeichert: 'Noch nichts gespeichert. Das Spiel speichert alle zwei Minuten von selbst.',
  importieren: 'Aus Datei importieren',
  tasteDruecken: 'Taste drücken',
  aufloesung: 'Interne Auflösung',
  grafikstufe: 'Grafikstufe',
  grafikVoll: 'Voll',
  grafikMittel: 'Mittel, ohne Glühen',
  grafikEinfach: 'Einfach, ohne Konturen und Eckenschatten',
  auftritte: 'Auftritte neuer Kreaturen und Anführer',
  ueberspringen: 'Überspringen',
  lautstaerke: 'Lautstärke',
  umgebung: 'Umgebungsklang',
  maus: 'Mausempfindlichkeit',
  spieltempoTipp: 'Gilt in der Draufsicht. Den Lord steuerst du immer in vollem Tempo.',
  spieltempo: 'Spieltempo bei 1x',
  schritteZeigen: 'Nächste Schritte anzeigen',
  ja: 'Ja',
  nein: 'Nein',
  tastenKampf: 'Tasten im Kampf',
  tastenKampfTipp: 'Links: Hieb, mehrmals für eine Folge. Links im Sprint: Ausfall. Links nach der Rolle: Rollhieb. Links hinter einem Gegner oder an offener Deckung: Konter. Rechts halten: Block.',
  tastenDraufsicht: 'Tasten in der Draufsicht',
  tastenZurueck: 'Tasten zurücksetzen',
  dungeonHerz: 'Dungeon-Herz',
  herzText: 'Es wehrt sich nicht. Schaden heilt langsam von selbst. Wird es angegriffen, ruft es alle Kreaturen herbei. Die Wühler kommen erst, wenn es nur noch halb schlägt.',
  leben: 'Leben',
  trophaeen: 'Trophäen besiegter Erzfeinde',
  schwierigkeit: 'Schwierigkeit',
  schwierigkeitText: 'Jederzeit änderbar. Gilt ab der nächsten Heldengruppe, Friedlich sofort.',
  gewaehlt: 'Gewählt',
  waehlen: 'Wählen',
  adaptiv: 'Adaptiv',
  aktuellerWert: v => `Aktueller Wert: ${v}`,
  adaptivText: 'Passt Anzahl, Stärke und Abstand der Gruppen in kleinen Schritten an, je nachdem, wie die letzten Kämpfe liefen. 1,00 ist der Ausgangswert.',
  an: 'An',
  aus: 'Aus',
  gewicht: v => `, Gewicht ${v}`,
  waffenkunst: n => `Waffenkunst: ${n}`,
  leerTipp: 'Leer',
  leer: 'leer',
  getragen: 'getragen',
  besser: 'besser',
  schwaecher: 'schwächer',
  ablegen: 'Ablegen',
  anlegen: 'Anlegen',
  verkaufen: n => `Verkaufen, ${n}`,
  ausruestungLord: 'Ausrüstung des Lords',
  last: (n, max, t) => `Last ${n} von ${max}, ${t}. Ausdauer trägt mehr.`,
  bewegungen: n => `Bewegungen: ${n}`,
  kunstTaste: (info, taste, mana) => `. ${info} Taste ${taste}, ${mana} Mana.`,
  lager: n => `Lager, ${n} ${n === 1 ? 'Stück' : 'Stücke'}`,
  nichtsDabei: 'Nichts dabei. Helden lassen Ausrüstung fallen.',
  schwaecheresVerkaufen: 'Alles Schwächere verkaufen',
  minimapTipp: 'Klicken fährt dorthin, das Mausrad ändert den Ausschnitt. Helden siehst du nur auf eigenem Gebiet.',
  notansicht: 'Notansicht ohne 3D-Grafik',
  jetztVersuchen: 'Jetzt versuchen',
  grafikGesenkt: 'Die Grafikkarte ist mehrmals ausgefallen. Die Grafikstufe wurde gesenkt, in den Einstellungen lässt sich das ändern.',
  handIstVoll: 'Die Hand ist voll. Rechtsklick lässt etwas fallen.',
  standKaputt: 'Dieser Spielstand ist beschädigt oder stammt aus einer anderen Version.',
  einThread: t => `Das Spiel läuft mit einem Thread: ${t}`,
  dateiUnlesbar: 'Diese Datei ist kein lesbarer Spielstand.',
  importiert: ' (importiert)',
  speichernFehler: 'Automatisches Speichern fehlgeschlagen: ',
  lordSteigt: n => `Der Lord erreicht Stufe ${n}.`,
  rast: t => `${t} rast vor Wut.`,
  dinge: ['', 'Pilze', 'Fleisch', 'Überreste', '', 'Feuchtes Kraut', 'Kraut', 'Dünger', 'Tablett'],
  premiumFeucht: 'Feuchtes Premiumkraut',
  premiumKraut: 'Premiumkraut',
  diagnose: (n, max, t) => `Bilddiagnose ${n} von ${max}: ${t}. Weiter mit F4.`,
  dazu: n => `Dazu ${n} ${n > 1 ? 'weitere Dinge' : 'weiteres Ding'} in der Hand.`,
  markierungLoeschen: 'Markierung löschen',
  nFelder: n => `${n} ${n === 1 ? 'Feld' : 'Felder'}`,
  kosten: n => `Kosten: ${n} Gold`,
  tuerWaende: 'Türen brauchen Wände auf zwei Seiten.',
  nurFrei: 'Nur auf freiem, beanspruchtem Boden.',
  raecher: 'Rächer: ',
  einheitStufe: (name, n) => `${name}, Stufe ${n}`,
  fuehrt: (t, stark) => `Führt ${t}${stark ? ', sehr stark' : ''}.`,
  trotzigSatz: '!Trotzig.',
  beduerfnisse: (a, b, c) => `Hunger ${a}, Müdigkeit ${b}, Laune ${c}`,
  traegtStuecke: n => `Trägt ${n} ${n > 1 ? 'Ausrüstungsstücke' : 'Ausrüstungsstück'}`,
  traegt: t => `Trägt ${t}`,
  berauscht: 'Berauscht',
  brauchtKraut: '!Braucht dringend Kraut',
  imBeutel: n => `${n} Gold im Beutel`,
  traegtGold: n => `Trägt ${n} Gold`,
  hebelHand: 'Umlegen kannst du ihn mit der Hand.',
  bannerTipp: 'Kreaturen ohne dringende Bedürfnisse sammeln sich hier.',
  bannerWeg: 'Klicken nimmt es weg.',
  raumWirkung: (n, w) => `${n} Felder, Wirkung ${w} %`,
  goldHier: n => `${n} Gold auf diesem Feld`,
  belegt: t => `Belegt: ${t}`,
  frei: 'Frei',
  fleischHier: n => `${n} von 6 Portionen Fleisch hängen hier`,
  speise: (p, f) => `${p} Pilze, ${f} Fleisch`,
  imVorrat: (m, k) => `Im Vorrat: ${m} Mahlzeiten, ${k} Kraut`,
  leichen: (n, d) => `${n} von 4 Leichen, ${d} Sack Dünger`,
  reif: 'Reif, wartet auf einen Wühler',
  waechst: n => `Wächst, ${n} von 3`,
  geduengt: 'Gedüngt: wächst schnell und wird Premium',
  ungeduengt: 'Ohne Dünger: wächst langsam, normales Kraut',
  buendel: (f, t, p) => `${f} Bündel feucht, ${t} trocken${p ? `, davon ${p} Premium` : ''}`,
  inArbeit: (t, n) => `In Arbeit: ${t}, ${n} %`,
  versorgt: 'Die Truppe ist versorgt oder das Gold knapp.',
  bauteileIst: (n, max) => `Bauteile: ${n} von ${max}`,
  geraetIst: (t, besetzt) => `${t}, ${besetzt ? 'belegt' : 'frei'}`,
  ausholen: 'Platz zum Ausholen',
  zelleBelegt: 'Zelle belegt',
  zelleFrei: 'Zelle frei',
  pilzeReif: n => `${n} von 3 Pilzen reif`,
  falleZerstoert: (g, t) => `!Zerstört. Wird für ${g} Gold und ${t} Bauteile neu gekauft, sobald keine Helden mehr in der Nähe sind.`,
  bestellt: 'Bestellt. Ein Wühler baut sie auf.',
  zustand: n => `Zustand ${n} %`,
  herzLeben: (n, max) => `Leben ${n} von ${max}. Heilt langsam von selbst.`,
  keinWeg: '!Nicht erreichbar. Kein Wühler kommt dorthin.',
  markiert: 'Ist zum Abgraben markiert.',
  wirdGegraben: 'Wird abgegraben.',
  wirdGefuellt: 'Wird aufgeschüttet.',
  goldLiegt: n => `${n} Gold liegt herum`,
  anfuehrerGefallen: 'Anführer gefallen',
  messergebnis: 'Messergebnis',
  kopieren: 'Kopieren',
  kopiert: 'Kopiert',
};
