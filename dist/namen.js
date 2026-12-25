// Eigennamen der Räume. Die Simulation vergibt je Raum eine Nummer, hier wird daraus ein Name.
const NAMEN = [[],
  ['Schatzkammer Gierschlund', 'Hort zum letzten Taler', 'Kammer der klebrigen Finger', 'Goldgrube Nimmersatt', 'Schatzkeller Klimperstein', 'Truhensaal Drachenneid', 'Gewölbe der kalten Münze', 'Hort des alten Geizhalses', 'Tresor Eisenfaust', 'Schatzkammer Rattengold', 'Kammer der tausend Zähne', 'Münzgrab Knauserich', 'Goldkeller Funkelpfuhl', 'Hort der leeren Taschen'],
  ['Schlafsaal Schleimgelb', 'Schlafsaal Modergrün', 'Nachtlager Schnarchgrund', 'Schlafhöhle Flohsack', 'Schlafsaal Blutrot', 'Ruhekammer Rippenbruch', 'Nestgewölbe Mottenloch', 'Schlafsaal Eitergrau', 'Lager zum kalten Fuß', 'Albtraumstube', 'Schlafsaal Pestblau', 'Bettenburg Wanzenwonne', 'Nachtquartier Zahnweh', 'Schlafsaal Rußschwarz', 'Kammer des lauten Schnarchers'],
  ['Pilzgarten Sporenglück', 'Beet zum bleichen Hut', 'Garten der feuchten Freuden', 'Pilzgarten Fußweh', 'Modergarten Lamellenruh', 'Acker zum toten Gärtner', 'Pilzgrotte Schwammig', 'Garten Glibbergrün', 'Beete der alten Muhme', 'Pilzgarten Kellerluft', 'Sporenfeld Niesreiz', 'Garten Wurmfraß'],
  ['Folterfit Eisenlunge', 'Muskelhöhle Grobian', 'Gym zum gerissenen Riemen', 'Schweißgrube Hau Ruck', 'Kraftkammer Knochenknirsch', 'Drillhalle Ohrfeige', 'Gym Blut und Bizeps', 'Stemmsaal Bärenkreuz', 'Schinderhalle Muskelkater', 'Kampfkeller Nasenbein', 'Gym zum dritten Satz', 'Drillhalle Zähne zusammen'],
  ['Bibliothek der verbotenen Fußnoten', 'Lesesaal Staublunge', 'Bibliothek Tintentod', 'Archiv der falschen Eide', 'Bücherei zum gebissenen Buch', 'Lesestube Flüsterpergament', 'Bibliothek der brennenden Seiten', 'Studierzimmer Wahnwitz', 'Archiv Mottenfürst', 'Lesesaal der letzten Worte', 'Bibliothek Menschenhaut', 'Bücherkeller Kerzenstumpf'],
  ['Kerker Rostige Rippe', 'Zellen zum ewigen Gast', 'Gefängnis Tropfstein', 'Kerker Wasser und Schimmel', 'Loch der guten Vorsätze', 'Zellenblock Nimmerlicht', 'Kerker Rattenschmaus', 'Verlies Kettenklang', 'Gefängnis zur kurzen Freude', 'Verlies der leisen Klagen', 'Kerker Schlüsselweg', 'Zellen zum reuigen Ritter'],
  ['Schlachterei Hackebeil', 'Metzgerei zum halben Helden', 'Schlachthof Darmwind', 'Metzgerei Rippchen und Reue', 'Schlachterei Blutwurst', 'Fleischerei zur letzten Rüstung', 'Schlachtbank Knorpelknack', 'Metzgerei Haken und Söhne', 'Schlachterei Ritterlende', 'Fleischerei Feines vom Feldscher', 'Schlachthof Schwarte'],
  ['Schmiede Funkenflug', 'Werkstatt zum schiefen Nagel', 'Schmiede Hammerweh', 'Esse der alten Rostgunde', 'Schmiede Glutauge', 'Werkstatt Schraube locker', 'Schmiede zum krummen Schwert', 'Amboss und Elend', 'Schmiede Schlackenherz', 'Werkhalle Eisenspan', 'Schmiede Brandblase', 'Esse Höllenatem'],
  ['Waffenkammer Schartenruh', 'Rüstkammer zum toten Vorbesitzer', 'Waffenkammer Klirrgut', 'Zeughaus Spitze voran', 'Rüstkammer Rostfrei Gelogen', 'Waffenkammer Beulenblech', 'Zeughaus zum geborgten Helm', 'Kammer der stumpfen Ausreden', 'Rüstkammer Kettenhemd', 'Waffenkammer Dolch im Dunkeln', 'Zeughaus Eisenhut'],
  ['Speisekammer Schimmelreich', 'Vorratsloch Mäusedank', 'Speisekammer Restekiste', 'Keller zum vergessenen Käse', 'Vorratskammer Pilzgebirge', 'Speisekammer Madenmahl', 'Vorratsgrube Bauchgrimmen', 'Keller zur dicken Schwarte', 'Speisekammer Letzte Ernte', 'Vorratskammer Knurrmagen'],
  ['Wirtshaus zum hungrigen Oger', 'Schänke zum letzten Zahn', 'Taverne Blutiger Krug', 'Wirtshaus zur fröhlichen Leiche', 'Kneipe Schädelbräu', 'Gasthof zum gehenkten Helden', 'Schänke Zapfhahn des Grauens', 'Wirtshaus zum einäugigen Wurm', 'Taverne Knochen und Korn', 'Kaschemme Kotzgrube', 'Wirtshaus zur nassen Ratte', 'Schänke zum durstigen Dämon', 'Krug zum schwarzen Schaum', 'Taverne Prügelei Inklusive', 'Wirtshaus zum weichen Keks'],
  [],
  ['Folterkammer Zarte Hand', 'Stube der ehrlichen Antworten', 'Folterkammer Daumenschraube', 'Salon zum kitzligen Fuß', 'Folterkammer Schreihals', 'Kabinett Meister Riemen', 'Folterkammer Nagelprobe', 'Stube der späten Einsicht', 'Kabinett Streck und Seufz', 'Folterkammer Lautes Lachen'],
  ['Growroom Grüner Daumen', 'Gewächshaus Lila Laune', 'Growroom Wurzelwahn', 'Treibhaus Tante Hanfriede', 'Growroom Nebelwald', 'Gewächshaus zum glücklichen Gärtner', 'Growroom Blattgold', 'Treibhaus Harzige Hände', 'Growroom Unter Tage', 'Gewächshaus Klebekraut', 'Growroom Violettes Wunder'],
  ['Trockenraum Lange Leine', 'Dörrkammer Knisterblatt', 'Trockenraum Duftwolke', 'Speicher zum reifen Bündel', 'Trockenraum Südwind', 'Dörrkammer Geduld', 'Trockenraum Krümelkiste', 'Speicher Goldene Dolde', 'Trockenraum Feine Nase', 'Dörrkammer Guter Dinge'],
  ['Kompost Letzte Ruhe', 'Humusgrube Heldenerde', 'Kompost Wurmglück', 'Grube der stillen Reserve', 'Kompost Asche zu Asche', 'Mistbeet Sankt Moder', 'Kompost Ewiger Kreislauf', 'Gottesacker Nummer Zwei', 'Kompost Fliegenfest', 'Rottegrube Requiem']];
// Zutaten für weitere Namen: Bezeichnungen je Raum, Zusätze je Raum, dazu Zusätze, die überall passen
const ZUTATEN = [[],
  [['Schatzkammer', 'Hort', 'Goldkeller', 'Truhensaal', 'Münzgewölbe'], ['Silberling', 'Pfennigfuchs', 'Klingelbeutel', 'zum goldenen Kalb', 'Ablasskasse', 'zum gestohlenen Kelch', 'Zehntscheune', 'Geizkragen und Sohn']],
  [['Schlafsaal', 'Nachtlager', 'Ruhekammer', 'Schlafhöhle', 'Nestgewölbe'], ['Siebenschläfer', 'zum klammen Laken', 'Schnarchkonzert', 'Fürstengruft', 'Traumtod', 'zur kalten Schulter', 'Decke weg', 'Schweißfuß']],
  [['Pilzgarten', 'Sporenfeld', 'Modergarten', 'Pilzgrotte', 'Beet'], ['Eden für Arme', 'Hexenring', 'Stinkmorchel', 'zum giftigen Zwilling', 'Kellerkind', 'Schattengewächs', 'Hutparade', 'Fliegentod']],
  [['Gym', 'Muskelhöhle', 'Kraftkammer', 'Drillhalle', 'Stemmsaal'], ['Bizeps und Erben', 'Noch Einer Geht', 'Pumpwerk', 'Samson', 'Schweiß und Asche', 'zum steifen Nacken', 'Bankdrücker', 'Leibeskraft']],
  [['Bibliothek', 'Lesesaal', 'Archiv', 'Bücherkeller', 'Schreibstube'], ['der schwarzen Bibel', 'Eselsohr', 'zum falschen Propheten', 'der Apokryphen', 'Buch mit Biss', 'Index', 'Gänsehaut', 'der unerlaubten Kopien']],
  [['Kerker', 'Verlies', 'Zellenblock', 'Gefängnis', 'Loch'], ['Lebenslänglich', 'Kein Ausgang', 'zum rostigen Riegel', 'Büßerbank', 'Halbpension', 'Wasser und Brot', 'Eisenring', 'Gitterblick']],
  [['Schlachterei', 'Metzgerei', 'Fleischerei', 'Schlachthof', 'Schlachtbank'], ['Leib und Bluter', 'zum fetten Bischof', 'Heute Frisch', 'Hüftgold', 'Knochenmark', 'zum halben Hahn', 'Innerei', 'Filet Fatal']],
  [['Schmiede', 'Esse', 'Werkstatt', 'Hammerwerk', 'Werkhalle'], ['Tubalkain', 'Glut und Gloria', 'Weißglut', 'zum tauben Schmied', 'Nietenfest', 'Hammer und Hölle', 'Zangengriff', 'Schwermetall']],
  [['Waffenkammer', 'Rüstkammer', 'Zeughaus', 'Arsenal', 'Klingenkeller'], ['Stich und Stoß', 'zur zweiten Hand', 'Beulenpest', 'Kreuzritters Reste', 'Lange Finger', 'Scharfes Eck', 'Schwertmission', 'Blechsarg']],
  [['Speisekammer', 'Vorratskeller', 'Vorratskammer', 'Keller', 'Vorratsgrube'], ['zur wundersamen Vermehrung', 'Hungertuch', 'Fastenbrecher', 'Pökelfass', 'Henkersmahl', 'Sauer macht Laune', 'Resteschmaus', 'Letztes Hemd']],
  [['Wirtshaus', 'Schänke', 'Taverne', 'Kaschemme', 'Kneipe', 'Gasthof'], ['zum letzten Abendmahl', 'zur Wasserweinung', 'Zapfenstreich', 'zum tanzenden Skelett', 'Feuerzunge', 'zum blauen Mönch', 'Sperrstunde Nie', 'zum vollen Kelch', 'Kater Karfreitag', 'zum dritten Durst']],
  [],
  [['Folterkammer', 'Kabinett', 'Stube', 'Salon', 'Marterkeller'], ['Inquisition Privat', 'Au Backe', 'zum lockeren Schräubchen', 'Lattenrost', 'Beichte Express', 'Quietschbank', 'zum strengen Fräulein', 'Sicherheitswort']],
  [['Growroom', 'Gewächshaus', 'Treibhaus', 'Pflanzkeller', 'Krautgarten'], ['Brennender Dornbusch', 'High Noon', 'Halleluja', 'Bob und Söhne', 'Grüne Hölle', 'Weihrauch und Möhre', 'Heiliger Hanf', 'Sattgrün']],
  [['Trockenraum', 'Dörrkammer', 'Speicher', 'Krautboden', 'Leinenkammer'], ['Gut Ding', 'Räucherwerk', 'Staubtrocken', 'Heuschnupfen', 'zum krossen Blatt', 'Wüstenwind', 'Kopfüber', 'Duftmarke']],
  [['Kompost', 'Humusgrube', 'Rottegrube', 'Mistbeet', 'Gottesacker'], ['Staub zu Staub', 'Wurmkur', 'Auferstehung Fraglich', 'Madenmette', 'Heldenhumus', 'Moderne Zeiten', 'Biotonne', 'Unter Uns']]];
const UEBERALL = ['zum schiefen Grinsen', 'zur letzten Laterne', 'der Verdammten', 'zum stillen Schrei', 'Sankt Nimmerlein', 'zur falschen Reliquie', 'zum alten Ablass', 'der neun Flüche', 'zum dritten Hahnenschrei', 'Judaslohn', 'zum gefallenen Engel', 'zur toten Nonne', 'Pater Noster', 'der sieben Sünden', 'zum lahmen Dämon', 'Rabenschwarz', 'zur halben Ewigkeit', 'zum schielenden Raben', 'Mitternacht', 'zum kopflosen Abt', 'Amen und Aus', 'der tausend Tränen', 'zum blinden Wächter', 'Grabesstille', 'zur krummen Kerze', 'Fegefeuer', 'zum sanften Würger', 'der letzten Hoffnung', 'Schattenseite', 'zum räudigen Köter', 'Dies Irae', 'zur gerissenen Glocke', 'Katzenjammer', 'zum wartenden Sarg', 'der vielen Gebeine', 'Karfreitag'];
/** Baut aus den Listen einer Sprache die Funktion, die Räumen Namen gibt */
export function namensgeber(NAMEN, ZUTATEN, UEBERALL) {
  const alle = [];
  /** Alle Namen eines Raums, gemischt. Die Mischung ist fest, damit ein Name beim Laden derselbe bleibt. */
  function liste(k) {
    if (alle[k]) return alle[k];
    const [worte, eigen] = ZUTATEN[k]?.length ? ZUTATEN[k] : [[], []], paare = z => z.flatMap(z => worte.map(w => `${w} ${z}`));
    let r = Math.imul(k + 1, 0x9e3779b1) >>> 0; for (let i = 0; i < 9; i++) r = Math.imul(r ^ r >>> 15, 0x85ebca6b) >>> 0;
    const mische = l => { for (let i = l.length - 1; i > 0; i--) { r = Math.imul(r, 1103515245) + 12345 >>> 0; const j = (r >>> 8) % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    // Abwechselnd Namen, die nur hier passen, und solche aus dem gemeinsamen Vorrat
    const a = mische([...new Set([...NAMEN[k], ...paare(eigen)])]), b = mische(paare(UEBERALL)).filter(v => !a.includes(v)), l = [];
    while (a.length || b.length) { if (a.length) l.push(a.pop()); if (b.length) l.push(b.pop()); }
    return alle[k] = l;
  }
  /** Name zu World::names (Art * 1024 + Nummer + 1). salz: je Karte verschieden, damit nicht jede mit demselben Namen beginnt */
  return (k, salz = 0) => {
    if (!k) return '';
    const l = liste((k - 1) >> 10), no = (k - 1) & 1023;
    return l[(no + salz * 37) % l.length] ?? '';
  };
}
export const raumname = namensgeber(NAMEN, ZUTATEN, UEBERALL);
