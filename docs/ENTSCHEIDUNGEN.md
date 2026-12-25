# Entscheidungen

Kurz notiert, damit spätere Schleifen nicht dagegen arbeiten.

## Technik
- Grundlage ist die Tech-Demo: gleicher Aufbau (Sim-Worker, Rust-Pool, WebGL2 ohne Bibliotheken), gleicher Grafikstil.
- Feldgröße zur Laufzeit wählbar: 64, 96 oder 128.
- Alle Einheiten liegen in einer Liste, sortiert nach Kennung. `units[0]` ist immer der Lord.
- Ein Tick hat drei Teile: Pläne suchen (parallel, nur lesend), Pläne ausführen (der Reihe nach), bewegen. Deshalb ist das Ergebnis unabhängig von der Thread-Zahl.
- Der Pool wird nur für Wegfelder, Licht, Chunk-Netze und ab 12 gleichzeitig suchenden Einheiten benutzt. Auf 2 Kernen war kein Zeitgewinn messbar (siehe STATUS.md).
- Laden und Speichern benutzen dieselbe Funktion (`save.rs`). Neue Felder nur mit `if a.ver >= X` anhängen und `VERSION` erhöhen.
- Belegte Arbeitsplätze (`claims`) werden jeden Tick neu gezählt, damit nichts verwaist.

## Spielregeln
- Zuschütten läuft von hinten nach vorn (weit vom Herz zuerst), der Arbeiter steht immer auf der Herzseite. Würde eine eigene Einheit abgeschnitten, weicht sie erst aus. Helden dürfen eingeschlossen werden, sie graben sich frei.
- Felder direkt am Herz lassen sich nicht zuschütten. So hat der Lord immer Platz zum Aufstehen.
- Helden nehmen offene Wege, sonst graben sie. Stollenbrecher graben auch dann, wenn es kürzer ist.
- Bekanntheit reicht von 0 bis 100. Reichtum zählt nur mit der Wurzel, sonst bestraft Horten zu stark. Freilassen bringt 3 Punkte plus 0,4 je Stufe, mit abnehmender Wirkung.
- Kreaturen kümmern sich um ihren Alltag: essen, schlafen, arbeiten, umherstreifen. Sie kämpfen, wenn sie einen Helden sehen oder Kampflärm in der Nähe hören (7 Felder, nicht jede reagiert). Bei deutlicher Übermacht fliehen sie.
- In Gefahr ist das Herz, wenn es getroffen wird oder ein Held höchstens 7 Felder Weg entfernt ist. Dann laufen alle herbei, schneller als sonst, und das Herz rast.
- Das Herz hat keine Verteidigung und keinen Ausbau (Schleife 11). Der Lord auf dem Thron schießt nicht mehr. Schaden heilt langsam von selbst, mit "Zäher Puls" dreimal so schnell. Trophäen sind nur noch ein Zähler.
- Beim Steuern des Lords geht das Spiel auf 1x, danach zurück auf die vorige Geschwindigkeit.
- Der Zähler zur nächsten Heldengruppe steht, solange Helden im Dungeon sind (höchstens 4 Minuten).
- Verkauf gibt 75 % zurück, damit Umbauen nicht wehtut.
- Fallen nutzen sich nicht ab, sie laden nach. Türen reparieren die Wühler.
- Ausrüstung landet beim Aufheben sofort im Lager. Ist es voll (30 Stück), wird sie verkauft.

## Kampf und Ausrüstung
- Alle Einheiten folgen denselben Regeln, auch außerhalb des Bildes. Der Lord unterscheidet sich nur durch Werte und Zauber.
- Umsicht soll Dauerklicken schlagen. Der Test `care_beats_button_mashing` hält das fest.
- Stirbt der Lord, gilt die Wartezeit wie bisher, die Ausrüstung bleibt am Körper.
- Beute dürfen Avatar und Kreaturen tragen. Was besser ist als die Ausrüstung des Lords, bleibt drei Minuten für ihn liegen, Zurückgelegtes unbegrenzt.
- Kreaturen holen Ausrüstung zu Fuß am Herz ab. Stirbt eine, fällt alles zu Boden. Verlässt sie den Dungeon, bleibt es im Lager.
- Weiß: Grundwert. Blau: ein Präfix und/oder ein Suffix. Gelb: Vor- und Nachname, drei bis sechs Eigenschaften, höchstens drei je Art.
- Heiltränke füllen sich nur am Herz und nur, wenn kein Held auf eigenem Boden steht.

- Um dasselbe Ziel stehen höchstens drei Nahkämpfer (gegen Paladine und Erzfeinde vier, um den Lord zwei), die übrigen halten rund ein Feld Abstand und verteilen sich im Kreis. Gegen den Lord holt immer nur einer zur gleichen Zeit aus. Kämpft der Lord selbst gegen einen Helden, machen ihm die eigenen Kreaturen Platz.
- Jeder Angriff hat Ausholen, Trefferphase und Erholung. Nur in der Trefferphase tut er weh, in der Erholung ist man offen. Der Lord kann Folgehieb und Rolle erst ab etwa der Hälfte der Erholung anhängen.
- Gegner verfolgen ihr Ziel beim Ausholen bis kurz vor dem Schlag, dann steht die Richtung fest. Ab Stufe 2 verzögern sie manchmal, damit frühes Rollen bestraft wird.
- Trefferstopp von 50 bis 150 ms steckt in der Simulation, nicht im Bild. So bleibt sie deterministisch, und beide Seiten verlieren gleich viel Zeit.
- Offene Treffer schaden dem Lord um 30 % mehr. Deckung und Ausweichen sollen zählen.
- Die Waffenart hängt am Namen eines Gegenstands.
- Erzfeinde werden ab der Hälfte ihres Lebens schneller und lernen den Bodenschlag. Stiche in den Rücken wirken bei ihnen nicht.
- Gegner reagieren mit begrenzter Aufmerksamkeit (4 % je Tick plus 2 % je Stufe, höchstens 20 %), nicht perfekt.

## Wirtschaft
- Nichts springt: Jede Ware liegt an einem Ort oder steckt in genau einem Paar Hände (`Unit.pack`). Ausnahme: Hebt der Lord selbst etwas auf, gehört es gleich zu seinem Lager am Herz.
- Ohne Waffenkammer lagern 14 Stücke am Herz. Ist alles voll, bleibt Beute liegen, Helden nehmen sie mit, Nahrung verdirbt nach 90 Sekunden.
- Die Schmiede stellt nur Weißes her. Nach Bedarf arbeitet sie nur bei gut gefüllter Kasse, sonst frisst sie den Sold auf.
- Geschmiedetes gehört der Truppe sofort, die Bedenkzeit für den Lord gilt nur für Beute.
- Ohne Speisekammer bleibt alles wie früher: Kreaturen essen roh im Garten und fressen besiegte Helden.
- Geschlachtet wird nur in der Schlachterei und nur durch die Hand. Von selbst verarbeitet niemand Gefangene. Tote tragen Wühler dorthin, ohne Schlachterei in die Speisekammer.

## Folter
- Freigaben gelten je Gefangenem und dürfen gleichzeitig gesetzt sein: Nahrung, Foltern.
- Gebrochene Helden laufen beim Freilassen mit 14 % über und behalten ihre Stufe: Langfinger und Wilderer werden Schurken, Ritter und Paladine Dunkle Ritter, Priester Hexer, Hexenmeisterinnen und Feldscherinnen Hexen, Engel Dämonen, Landsknechte und Soldaten Orks, alle übrigen Zellengeister. Sonst entscheidet sich an der Treppe: 46 % Rächer, 54 % zweieinhalbfache Bekanntheit.
- Rächer kommen mit der nächsten Gruppe, höchstens zwei auf einmal, zwei Stufen stärker, mit besserer Beute. Sie leuchten rötlich.
- Eigene Kreaturen auf dem Gerät verlieren Leben und Laune. Die Domina gewinnt Laune und Erfahrung, sie schlägt verletzt härter zu.
- Gefolterte tragen weiter Kleidung, zu sehen sind Hiebe, Blut und Zappeln, keine Verstümmelung.


## Neue Arten und Heldenverhalten (Schleife 8)
- Orks hören Kämpfe doppelt so weit und fliehen nie. Ein Toter bringt ihnen 20 % Leben und 9 s Blutrausch. Hexen verfluchen (8 s, 35 % weniger Schaden) und heilen alle 6 s. Nachtmahre ängstigen Helden bis zu einer Stufe über sich und fressen Träume statt Pilze.
- Soldaten kommen zu dritt, jeder Nachbar gibt 7 % mehr Deckung. Ritter lassen Wühler in Ruhe. Priester segnen (9 s, 25 % weniger Schaden, keine Furcht). Adern lassen sie seit Schleife 11 in Ruhe. Engel fliegen über Fallen und Wasser. Ein Erzengel weckt jeden Gefallenen höchstens einmal.
- Ab Bekanntheit: Soldat 2, Priester 21, Ritter 24, Engel 50, Erzengel 68, höchstens einer je Gruppe. Jeder achte Erzfeind ist ein Erzengel.
- Fliehen dürfen Helden ab drei Leuten in der Gruppe, wenn höchstens 45 % davon stehen, sie unter 40 % Leben haben. Soldaten im Schildwall halten aus. Paladine, Ritter, Priester, Engel, Rächer und Erzfeinde fliehen nie. Wer entkommt, bringt Bekanntheit und das Wissen über Fallen mit, das die nächste Gruppe dann hat.
- Fallen kennt eine Gruppe erst, wenn jemand hineintritt oder sie sieht (Langfinger am besten). Bekannte Fallen werden umgangen, wenn der Umweg kurz ist. Entschärfte Fallen brauchen neue Bauteile.
- Das Banner gilt für alle Kreaturen zugleich, es gibt nur eins. Hunger, Schlaf, Sold und Gefahr am Herz gehen vor.
- Alte Spielstände werden nicht übernommen, wie gewünscht.

## Hand und Gemüt
- Die Hand hält acht Dinge, das zuletzt Aufgenommene fällt zuerst. Links greift, rechts lässt fallen, gehalten eins nach dem anderen. Rechts mit leerer Hand ist die Schelle, rechts mit einem anderen Werkzeug wechselt zuerst zur Hand. Beim Wechsel in den Lord bleibt der Inhalt in der Hand.
- Gefangene: Zelle sperrt ein, Folterkammer bricht, Speisekammer oder Wirtschaft schlachtet sofort, freier Boden oder Treppe lässt frei. In der Liste stehen nur noch Name und Zustand. Wühler sperren Bewusstlose weiter von selbst ein.
- Eine Kreatur auf dem Tiefenspalt abgesetzt geht für immer. So wird man Streithähne los.
- Die Schelle kostet 5 % Leben, tötet nie, macht 30 s Eifer und trennt Prügelnde. Mächtige ab Stufe 7 und Eitle nehmen sie oft übel. Geißlinge freuen sich.
- Jede Kreatur hat zwei feste Wesenszüge und einen Rufnamen. Der Name entsteht aus Kennung und Art, er wird nicht gespeichert.
- Ansprüche beginnen mit Stufe 4. Unerfüllte Wünsche erzeugen Trotz, je höher die Stufe, desto mehr, und er klingt langsamer ab. Ab 60 verweigert sie Arbeit, bei 100 geht sie.
- Prügeleien enden nie tödlich, ein Drittel endet mit Versöhnung.

## Umbau der Arten und Räume (Schleife 11)
- Werkstatt und Schmiede sind ein Raum: Wer am Amboss steht, fertigt im Wechsel Bauteile und Ausrüstung. Die Raumnummer 7 gehört jetzt der Schlachterei.
- Vier Paare teilen sich Körper und Bewegungen: Langfinger und Schurke, Hexenmeisterin und Hexe, Ritter und Dunkler Ritter, Priester und Hexer. Die Figur der Kreatur entsteht aus der des Helden (`umfaerben` in `figuren.js`) plus wenige eigene Teile.
- Hexer übernehmen die Forschung und kommen durch die Bibliothek. Schattenbrand trifft im Umkreis mit halbem Schaden und bremst. Schurken kommen durch Schatzkammer und Wirtschaft, Dunkle Ritter durch Waffenkammer und Schmiede.
- Dämonen kommen nur, wenn Nester direkt an Lava liegen, je zwei Nester einer. Jede Karte hat zwei Lavastellen im Abstand von 13 bis 17 Feldern vom Herz.
- Fleisch: drei Portionen je Held, vier bei Dämon, Grottenschrat und Nachtmahr, eine je Wühler, sechs je Feld.
- Eigene schlachten: Freunde verlieren viel Laune und werden trotzig, Bekannte und Artgenossen etwas, Feinde freuen sich. Gegessen wird das Fleisch trotzdem.
- Treueschwur: Wer durch den Spalt kommt oder überläuft, geht zuerst zum Herz, 96 Ticks lang. Eine Störung zählt als geschworen. Danach steigt die Laune um 12.
- Wer sich nicht leiden kann, meidet Räume des anderen beim Essen, Trainieren, Feiern und Schlafen, zieht in ein anderes Gym, eine andere Wirtschaft oder ein anderes Nest um, wenn es eines gibt, und geht weg, wenn der andere zu nah steht. Ohne Ausweichmöglichkeit bleibt er.
- Bauleiste: Die Zahl zählt zusammenhängende Räume. Nebeneinander gebaute Räume gleicher Art gelten als einer. Bei Fallen zählt sie zusammenhängende Stellen.
- Meldungen mit Ort bleiben 20 s stehen, damit der Rechtsklick eine Chance hat, die übrigen 9 s.

## Tempo und Trupps
- 1x läuft in der Draufsicht mit 80 % des bisherigen Tempos, 2x und 4x entsprechend. Einstellbar von 50 bis 120 %. Den Lord steuert man weiter in vollem Tempo, weil Paraden und Rollen darauf abgestimmt sind.
- Helden marschieren 18 % langsamer als sie kämpfen.
- Die Uhr für die nächste Gruppe läuft immer weiter. Rund jede fünfte Gruppe folgt nach einem Drittel der Pause. Höchstens drei Trupps und 48 Helden zugleich, ein zweiter Erzfeind wartet auf das Ende des ersten.
- Jeder Trupp sammelt sich 7 bis 12 s an der Treppe. Wird er dort angegriffen, geht es sofort los.
- Das Herz ruft erst nach einem Treffer. Vorher kämpft nur, wer Helden sieht oder hört. Der Puls steigt ab zwölf Schritten Entfernung langsam an.

## Türen, Störung, Nahrung
- Eine Tür zählt, wenn sie direkt an einem Raum liegt: 5 %, dazu bis zu 10 %, je nachdem, wie viele Zugänge dicht sind.
- Gestört wird, wer trainiert, forscht, schmiedet, bastelt, braut, foltert oder schläft und einen Wühler näher als 1,5 Felder sieht: 35 % langsamer, schlechtere Laune, ab und zu ein Tritt. Wände und Türen schirmen ab. Jähzornige und Hexer trifft es doppelt.
- Laune je Mahlzeit: rohe Pilze -7, Suppe und Bier +3, rohes Heldenfleisch +9, Heldenbraten +24. Rohe Pilze erst ab Hunger 78, für Braten kommen sie schon ab 28.

## Todesstöße
- Vier Einstellungen je Szene, alle auf derselben Seite der Kämpfenden. Zeitlupe bei jedem Treffer, am längsten beim letzten. Sie betrifft nur die Anzeigegeschwindigkeit, nicht die Regeln.
- Nur beim Lord in der Verfolgeransicht und beim Anführer einer Gruppe, wenn der tödliche Treffer aus der Nähe oder von einem Zauber kommt. Auch Kreaturen führen sie an Anführern aus. In der Draufsicht läuft die Szene ohne Kamerafahrt.
- Jede Gruppe hat einen Anführer mit Standarte und 20 % mehr Leben, bei Erzfeindgruppen ist es der Erzfeind. Nach dem Todesstoß ist er tot und nicht mehr zu fangen, der Rest der Gruppe läuft kurz kopflos herum.
- Stirbt der Lord, bleibt die Erfahrung der laufenden Stufe am Todesort liegen, bis er sie holt. Stirbt er vorher noch einmal, ist sie weg.
- Last bestimmt die Rolle: bis 35 % weit und schnell, bis 78 % normal, darüber träge.

## Darstellung
- Figuren haben menschliche Proportionen und gedeckte Farben. Leuchten dürfen nur Augen, Glut und Magie. Der Lord ist mit 0,9 Modellmaßen so groß wie ein normaler Mensch (0,86 bis 0,93).
- Der Herzpuls leuchtet im Alltag nur noch mit rund einem Drittel. Panik und schwarze Pulse sind unverändert.
- Rund die Hälfte der Wandflächen in Gängen bleibt schlicht, damit Bilder etwas Besonderes sind.
- Statt einer Übersichtskarte zeigen die Adern, wo Helden sind: Schwarze Pulse laufen vom Helden zum Herz. Wer ihnen vom Herz aus entgegengeht, findet ihn. Helden abseits aller Adern verraten sich nicht.
- 18 % der Gangfackeln brennen nie, 27 % nur schwach. Lampen stehen seit Schleife 8 rund ein Drittel seltener. Die übrigen gehen in stillen Gängen aus und wieder an, sobald jemand kommt. Räume bleiben hell genug zum Bauen.
- Augen im Dunkeln, fernes Raunen und Schritte sind nur Stimmung. Sie erscheinen nie im Kampf und bedeuten nichts.
- Figuren sind 40 % so groß wie ihre Modelle (`SCALE` in `modelle.js`) und werden in der Draufsicht nicht vergrößert, dafür lässt sich näher heranzoomen.
- Die Ego-Ansicht ist durch die Verfolgerkamera ersetzt, damit der Kampf nur für eine Kamera abgestimmt werden muss.
- In der Draufsicht sind Wände nur 55 % hoch, sonst verdeckt die vordere Wand waagerechte Gänge. Beim Kameraflug wachsen sie auf volle Höhe.
- Die Karte ist von Anfang an aufgedeckt, kein Nebel.
- Lampen erscheinen von selbst: Fackeln in Gängen und einfachen Räumen, Rubine in Herzsaal, Schatzkammer, Bibliothek und allen Räumen ab 105 % Wirkung, Leuchtpilze in rohen Höhlen, am Wasser, im Pilzgarten und vereinzelt am Schlafplatz.
- Decken: Höhe nach Raumbreite, Zuschlag und Bauart nach Raumwirkung (unter 85 % Balken, ab 85 % Kreuzgewölbe, ab 105 % Prunkgewölbe mit Leuchtern). Über Rohbau liegt Fels mit Tropfsteinen.
- In der Draufsicht sind Decken ausgeblendet, die Bauart steht im Hinweis zum Raum.
- Stil: dunkel, schmutzig, gotisch. Kalte entsättigte Schatten, warme Lichtinseln. Neues Bauwerk bekommt unregelmäßige Steine, Ruß und Dreck.
- Adern sind die Orientierung: dicker heißt näher am Herz, Pulse laufen vom Herz weg, also gegen die Laufrichtung führt der Weg nach Hause. Bei Gefahr rast das Herz. Nur Anzeige, keine Spielwirkung.
- Strg halten und Maus bewegen dreht und neigt die Draufsicht, der Winkel bleibt stehen. Q, E, mittlere Maustaste und die Knöpfe gehen weiter. Kampftasten sind eine eigene Liste und dürfen sich mit denen der Draufsicht überschneiden.
- Interne Auflösung voreingestellt auf 540 Zeilen. Beim ersten Start ab Schleife 3 wird ein älterer Wert einmal angehoben.
- Schatten sind vorberechnet und ändern sich nur mit dem Bauwerk, Figuren haben einen weichen Fleck unter sich und seit Schleife 13 einen einfachen Schlagschatten.

## Langzeit
- Jede siebte Heldengruppe führt ein Erzfeind mit Namen an. Er hinterlässt immer eine Trophäe und ein Beutestück.
- Erzfeinde hinterlassen Trophäen. Sie zählen nur für die Statistik.

## Schleife 12
- Todesstöße unterbrechen alles: Der ganze Dungeon steht, die Kamera fliegt in rund einer Sekunde heran, das Spiel nimmt keine Eingabe an. Escape löst nur die eingefangene Maus, das macht der Browser selbst. Szenen gibt es für den Lord und für Anführer, die im Nahkampf fallen. Wer durch Fallen, Pfeile oder Kanonen stirbt, stirbt ohne Szene.
- Beim letzten Treffer steht die Zeit fast still, während die Kamera knapp einmal herumfährt. Wände schieben sie näher heran oder höher.
- Kreaturen haben eigene Feierabende, im Mittel knapp die Hälfte der Zeit. Hunger, Müdigkeit und Gefahr gehen vor. Pilzbier kostet 3 Gold, Heldenfleisch 8. Bedient ein Wühler, bringt er das Geld in die Schatzkammer, sonst bleibt es am Boden liegen und Wühler sammeln es ein.
- Feste Bedienungen gibt es ab drei Wühlern, damit die Wirtschaft den Ausbau nicht lahmlegt.
- Jede Waffenart hat eine Waffenkunst auf einer Taste (X, 26 Mana). Der Schlagbogen endet genau dort, wo der Hieb nicht mehr trifft.
- Fallen und Türen liegen in einer Auswahl (Taste O). Zerstörtes wird zum vollen Preis neu gekauft, sobald fünf Felder im Umkreis kein Held mehr ist. Fehlt Gold oder Bauteile, wartet die Stelle. Verkaufen entfernt sie.
- Geschütze drehen sich selbst in eine der vier Richtungen, der Spieler muss nichts ausrichten.
- Die Eisplatte bremst Freund und Feind, Schaden nehmen nur Helden.
- Gegen jedes Element gibt es Arten, die es schlecht oder gut vertragen. Ein Heldentrupp trägt ab der dritten Gruppe meist ein Element. Der Anführer führt es stark und widersteht ihm, knapp die Hälfte der übrigen schwächer. Beute von ihnen ist deutlich öfter magisch oder selten und trägt dann dieses Element.
- Helden erobern kein Gebiet zurück. Ungefähr ein Drittel sucht Gefangene, ein weiteres Drittel Gold, der Rest geht zum Herz. Anführer gehen immer zum Herz. Vom Foltern Gebrochene fliehen nach der Befreiung, die anderen kämpfen mit.
- Spielstände aus älteren Fassungen lassen sich nicht laden.

## Schleife 13
- Start mit 20 Wühlern. Jeder weitere kostet mehr, beginnend bei 120 Gold. Ersatz bis zum zwanzigsten kostet 60, wer fast keinen mehr hat, bekommt ihn umsonst.
- Der Herzraum misst zu Beginn 9 x 9 statt 11 x 11 Felder.
- Eingelagertes Gold ist nur noch eine Zahl, die Haufen zeigen sie an. Sold, Einnahmen der Wirtschaft und Verkäufe werden direkt gebucht. Geschürftes und fallen gelassenes Gold tragen weiter die Wühler. Die Hand rührt Gold nicht mehr an, Zulagen zahlt der Steckbrief. Das ersetzt die Regel aus Schleife 12, nach der die Bedienung das Geld wegbringt.
- Wühler tragen 200 statt 120 Gold.
- Heldenfleisch kostet 12 statt 8 Gold, eine Tüte Kraut 10, Pilzbier weiter 3.
- Ein Hebel für alle Trockenräume, umzulegen mit der Hand. Verkauft wird nur, wenn ein Weg zu einer Treppe führt und keine Helden da sind. Ein Bündel bringt 30 Gold.
- Rausch: gute Laune, keine neuen Prügeleien, weniger Trotz, aber langsamer beim Laufen und Arbeiten und schneller hungrig. Im Kampf bremst er nur wenig, sonst wäre Kraut vor einem Angriff ein Todesurteil.
- Sucht entsteht erst nach mehreren Tüten in kurzer Zeit, bei Verfressenen schneller, bei Fleißigen langsamer. Wer süchtig ist und nichts bekommt, hat zweieinhalb Minuten schlechtere Laune und wünscht sich Kraut. Danach ist es vorbei, die Gewöhnung sinkt mit der Zeit.
- Verkauftes Kraut rauchen die Helden am Treffpunkt. Sie laufen danach eine Minute langsamer.
- Untätige Wühler rauchen mit, wenn Kraut da ist. Das kostet nichts.
- Der Growroom lockt Morchlinge an, der Trockenraum Hexen.
- Ein abgesetzter Wühler nimmt 20 Sekunden lang die nächste Arbeit im Umkreis, egal wie wichtig sie ist.
- Figuren sind in der Draufsicht etwas heller als ihre Umgebung und werfen dunklere Schatten. Beim Lord bleibt das Licht, wie es war.
- Spielstände aus älteren Fassungen lassen sich nicht laden (Format 14).

## Schleife 14
- Der Erzähler arbeitet nur im Hintergrund, ohne eigene Meldungen. Nie kommt zweimal dieselbe Wellenart nacheinander, jede siebte Welle (Erzfeind) ist eine Schlacht. Nach einer Schlacht folgen ruhigere Wellen und eine längere Pause. Bleibt das Herz lange unberührt, wird die nächste Schlacht größer.
- Eine Vorhut von höchstens sechs Helden sammelt sich, der Rest strömt beim Aufbruch aus dem Eingang. Zusammen sind höchstens 120 Helden im Dungeon. Steht das Herz schlecht, stockt der Nachschub, nicht auf Albtraum.
- Elitekämpfer: wenige, erfahren, 35 % weniger Elementschaden, geschützt vor Fallen. Fußvolk: 30 % weniger Leben und wenig Beute.
- Fallenschutz haben Anführer, Elite, Ritter, Paladine, Engel und Erzengel. Er wächst mit der Stufe bis 100 %.
- Gesegneter Boden: 5 x 5 Felder um jeden Eingang. Nicht zu beanspruchen, nicht zu bebauen, nicht aufzuschütten. Wer sich dort sammelt oder nachrückt, ist unverwundbar, bis er den Boden verlässt oder selbst kämpft.
- Bewusstlose sterben nach 90 Sekunden. Liegen sie im Bett, erholen sie sich im Schlaf. Die Hand kann sie auch selbst ins Bett legen.
- Wühler haben kein Bett. Sieben von zehn werden nur ohnmächtig und stehen nach 45 Sekunden mit halbem Leben auf, die übrigen sterben.
- Rückzug unter einem Drittel Leben oder bei Übermacht. Tollkühne und die Domina weichen nie, und wenn das Herz ruft, weicht niemand. Dann schlagen alle 25 % härter zu und auch Wühler kämpfen.
- Das Herz ruft, sobald ein Feind höchstens zwei Wegfelder entfernt ist (ein freies Feld dazwischen) oder es angegriffen wird. Der Ruf hält an, bis kein Feind mehr auf zehn Wegfelder heran ist, sonst liefen die Kreaturen mitten im Kampf wieder weg.
- Vor dem Ruf sind Kreaturen vorsichtig: Sie weichen Helden Richtung Herz aus, damit zuerst die Fallen wirken. Höchstens zwei Mutige zugleich greifen eine Heldengruppe an, nach 15 Sekunden sind andere an der Reihe. Feige nie, Orks öfter, Tollkühne und die Domina immer. Wer gestellt wird, wehrt sich.
- Wache am Banner und Kreaturen beim gesteuerten Lord kämpfen auch vor dem Ruf, im Umkreis von sieben Feldern. Das Banner ist eine Anweisung des Spielers.
- Ruft das Herz, gehen alle zuerst auf die Helden dort los, nicht auf Nachzügler am Eingang.
- Kurz vor dem Ende bäumt sich das Herz einmal je Welle auf, wirft nahe Helden nieder und weckt Bewusstlose. Das gibt knappen Schlachten eine zweite Hälfte. Nicht auf Albtraum.
- Gold der Helden geht an den, der sie besiegt. Reiche Kreaturen zahlen in der Wirtschaft mehr, so kommt es zurück. Was der Lord selbst erlegt, gehört ihm.
- Ausrüstung nehmen Kreaturen nur, wenn sie besser ist als ihre eigene. Das alte Stück bleibt liegen, Wühler tragen es in die Waffenkammer.
- 5 % größer je Stufe für Kreaturen und Helden, bei Stufe 10 also 45 %. Der Lord wächst nicht, sonst passen Kamera und Todesstöße nicht mehr. Erzfeinde sind dafür nur noch 25 statt 45 % größer als ihre Stufe.
- Wühler lernen beim Graben und trainieren umsonst, sonst leeren 20 Wühler die Kasse. Sie belegen höchstens ein Viertel des Gyms.
- Barrikaden: Holz 15 Gold und 1 Bauteil, Eisen 60 Gold und 4 Bauteile. Eigene Leute klettern hinüber, Engel fliegen. Nur ein Teil der kräftigen Helden schlägt sie ein, die übrigen suchen einen Umweg, solange es einen gibt.
- Fallen, Türen und Barrikaden heilen langsam von selbst. Zerstörtes wird weiter neu gekauft.
- Räume bekommen ihren Namen beim Bau und behalten ihn. Umbenennen gibt es nicht. Er steht in Hinweisen, Meldungen, Steckbriefen und auf Schildern an Nordwänden.
- Krautrauch deckt ab, statt zu leuchten, und hängt bis zu 22 Sekunden im Raum. Er hat keine Spielwirkung.
- Spielstände aus älteren Fassungen lassen sich nicht laden (Format 13).

## Schleife 15
- Das Bild darf nie ganz ausfallen. Verliert der Browser die 3D-Grafik, läuft das Spiel in einer 2D-Notansicht weiter und holt sich die Grafik selbst zurück. Fällt sie in 15 Minuten mehrmals aus, wird die Grafikstufe gesenkt.
- Leichen, auch eigene, kommen auf den Kompost. In die Schlachterei kommen nur Lebende: über die Hand oder mit dem Hebel im Gefängnis auf Futter. Eigene lebende Kreaturen lassen sich weiterhin mit der Hand hineinwerfen.
- Eine Leiche ergibt zwei Säcke Dünger, ein Sack reicht für zwei Ernten eines Beets. Gedüngt wächst Kraut 2,7-mal so schnell und wird Premium: 95 statt 40 Gold im Export, 24 statt 10 in der Wirtschaft.
- Edelsteinfelder geben je Wühler rund 170 statt 200 Gold in der Minute und beschäftigen höchstens zwei Wühler. Kraut soll mehr bringen.
- Die Wirtschaft öffnet ab 5 x 5 Feldern. Kleinere lassen sich bauen und erweitern. Vorräte stehen nur hinter dem Tresen, Gäste davor.
- Abgeschlossene Türen halten alle auf, auch den Lord und die Wühler. Helden kommen ohnehin durch keine Tür, ohne sie einzuschlagen. In einer Tür, in der jemand steht, dreht sich kein Schlüssel.
- Benommen nach dem Fallenlassen sind nur Kreaturen, drei Sekunden lang. Wühler legen sofort los, sonst taugt das Symbol in der Kopfleiste nicht.
- Stirbt der Lord, ist die Erfahrung der laufenden Stufe verloren. Nichts bleibt liegen.
- Kamen Wellen nicht auf vier Felder an das Herz heran, wächst die nächste, je nach Schwierigkeit um 3 bis 7,5 % je Welle. Der Zuschlag endet bei einem festen Anteil der eigenen Kampfkraft.
- Elitewellen haben höchstens zwölf Köpfe. Übrige Kampfkraft macht sie erfahrener.
- Auftritte halten nichts an, das Tempo geht dabei auf 1x. Keine Auftritte, solange der Lord gesteuert wird, das Herz ruft oder ein Fenster offen ist. Nach 25 s Wartezeit verfallen sie. In den Einstellungen abschaltbar.
- Schädel am Herz: gefallene Anführer als Schädel, gefangene und geflohene als Helm, Erzfeinde mit Krone. Pyramiden zu zehn, vorn angefangen.
- Die Minimap zeigt Helden nur auf eigenem Gebiet.
- Punkte: Wellen, Helden, Anführer, Erzfeinde, Gold, Kraut, Gebiet, Spielzeit, mal Faktor der Schwierigkeit (0,25 bis 2).
- Prügeleien brauchen mehr Feindschaft und schlechtere Laune als vorher.

## Schleife 16
- Wühler kämpfen nur, wenn das Herz angegriffen wird und höchstens noch halb schlägt. Sonst laufen sie davon, sobald ein Held auf gut fünf Felder herankommt, und lassen Arbeit in seiner Nähe liegen.
- Ab dem 21. kostet ein Wühler 1.000 Gold, jeder weitere 250 mehr. Verluste bis 20 ersetzt man für 60 Gold, unter zwei sind sie umsonst. Sonst wäre eine Niederlage nicht mehr aufzuholen.
- Die sechs Verbesserungen der Bibliothek sind ganz entfernt. Sie erforscht nur noch Räume und Fallen in fester Reihenfolge: Speisekammer, Wirtschaft, Growroom, Trockenraum, Gefängnis, Schmiede, Waffenkammer, Kompost, Schlachterei, Folterkammer, danach Türen, Fallen und Barrikaden. Erst Nahrung und Einkommen, dann Rüstung.
- Eine Bibliothek kostet 50 statt 90 Gold je Feld, weil jetzt jeder sofort eine braucht. Hexen forschen mit, ihr Bottich ist weg.
- Kreaturen trainieren nur, solange der nächste Sold in der Kasse liegt. Mit dem Gym von Anfang an liefen karge Karten sonst in eine Pleite, aus der sie nicht mehr herausfanden.
- Alchemie, Edelsteine als Beute und das Veredeln sind entfernt. Edelsteinfelder in der Karte bleiben als endlose Goldquelle.
- Blaue und gelbe Ausrüstung kommt nur noch von Helden. Es gilt: Wer zuerst kommt. Für den Lord wird nichts zurückgelegt.
- Schmiede: zuerst sechs Bauteile, dann was der Truppe fehlt, dann Bauteile auf Vorrat (drei je Feld). Ohne die ersten sechs stünde lange keine Tür. Ein Hebel schaltet alle Schmieden.
- Wer in die Folterkammer oder Schlachterei geworfen wird, lässt alles fallen und greift zwei Minuten nichts Neues.
- Farben je Figur hängen an der Kennung und bleiben ein Leben lang gleich. Stoff ändert sich am stärksten, Haut und Metall wenig. Der Lord bleibt, wie er ist.
- Räume heißen nach zwei Töpfen: Namen, die nur zu diesem Raum passen, und ein gemeinsamer Vorrat. Je Raumart gibt es rund 230, je Kreaturenart 40 Rufnamen mit Beinamen. Helden haben jetzt auch Namen.
- Die Altersfrage kommt einmal je Browser. Sie ist ein Scherz und kein Jugendschutz.
- Spielstände aus älteren Fassungen lassen sich nicht laden (Format 15).

## Schleife 17
- Die Domina ist eine überzeichnete Comicfigur: schwarzer Lackanzug, Lederkorsett, Augenmaske, rote Lippen, langer geflochtener Zopf, Plateaustiefel mit sehr hohen Absätzen. Sie ist durchgehend bekleidet. Die Schirmmütze ist weg, damit Zopf und Maske wirken.
- Ihr Outfit bleibt immer schwarz. Haarfarbe und Teint wechseln je Figur. Haare aller Figuren haben jetzt natürliche Farben statt beliebiger.
- Premiumkraut bleibt grün. Violett ist nur noch jeder siebte Kelch, dafür sind die Blüten gut 40 % dicker, es gibt fünf statt drei Seitentriebe und Harz.
- Eine Tüte hebt die Laune sofort um 22 (vorher 14), Premium um 34 (vorher 24), und im Rausch steigt sie schneller weiter. Trotz sinkt stärker.
- Nach einer Tüte bleibt eine Kreatur vier Minuten friedlich, bei Premium sieben. Wer neben einem Raucher steht, wird für 45 Sekunden mit gelassen.
- Export, Preise, Sucht und Entzug sind unverändert.
- Spielstände aus älteren Fassungen lassen sich nicht laden (Format 16).

## Schleife 18
Nur Darstellung. Werte, Regeln und Spielstände sind unverändert. Jede Änderung mit dem Grund, warum sie das Bild besser macht.

### Kreaturen
- Lord: Eine Seite ist ganz Panzer, die andere nur Fetzen, dazu eine Krone mit einem abgebrochenen Horn. So erkennt man ihn auch als Schattenriss.
- Wühler: Buckel, lange Schnauze, Kochtopf mit Kerze und Diebessack machen aus einem Arbeiter eine Figur mit Geschichte.
- Grottenschrat: Kopf zwischen den Schultern, Arme bis zum Boden und Fels auf dem Buckel geben ihm Masse, bevor er sich bewegt.
- Morchling: Der windschiefe Hut, die Wurzelbeine und die ungleichen Arme lassen ihn gewachsen statt gebaut wirken.
- Dämon: Gespaltene Brust mit Glut, ein Horn als Stumpf und zerrissene Schwingen lenken den Blick auf die Körpermitte.
- Hexer: Widderschädel mit Fangarmbart in leerer Kapuze, damit er fremd wirkt und nicht wie ein Mensch im Mantel.
- Rostknecht: Ein riesiger Hammerarm gegen eine dünne Kolbenstange, damit das Gewicht sichtbar schief sitzt.
- Zellengeist: Der Kopf steckt im Pranger und darunter ist nur Nebel, damit sein Umriss sofort erzählt, wie er starb.
- Domina: Enger schwarzer Lederanzug mit Korsage, hohe Stiefel, Fächerkragen und Hörnerkrone geben ihr den Umriss einer Herrscherin, den man aus jeder Ansicht erkennt. Sie steht und geht aufrecht mit erhobenem Kinn, damit sie Macht ausstrahlt. Ersetzt den Entwurf aus Schleife 17.
- Ork: Schaufelkiefer, eiserner Arm und Trophäengestell machen ihn breiter und höher als jeden Menschen.
- Hexe: Haken im Rücken und Geweih mit Krähennest ersetzen den üblichen Hut durch einen Umriss, den nur sie hat.
- Nachtmahr: Rippen, ausgehängter Kiefer und ungleiche kalte Flammen lassen das Pferd krank und bedrohlich aussehen.
- Schurke: Die geduckte Haltung und der nackte Schwanz verraten den Rattenmann schon aus der Draufsicht.
- Dunkler Ritter: Genagelte Bänder, geschiente Beine und ein Schild mit Bissspur zeigen, dass er schon oft gefallen ist.

### Helden
- Jeder Beruf hat ein übergroßes Merkmal (Federbarett, Türschild, Wolfskopf, Beutesack, Schnabelmaske, Pulverfass, Turmhut, Sonne, Mitra), damit man im Getümmel weiß, wer kommt.
- Helden sind sauber und poliert, Kreaturen versehrt, damit man die Seiten am Zustand der Ausrüstung unterscheidet.

### Bauten und Waren
- Altar: Der Brustkorb eines toten Gottes umschließt das Herz und vier ungleiche Säulen rahmen ihn, damit der Blick zuerst dorthin geht.
- Betten: Jedes Lager zeigt, wer darin liegt (Knochenkuhle, Baumstamm, Lavaplatte, Hebebühne, Sarkophag und so weiter), damit der Schlafplatz lebt, auch wenn er leer ist.
- Fallen: Drache, Kanone, Spule und Eisplatte haben sichtbare Mechanik und Spuren früherer Opfer, damit sie auch in Ruhe gefährlich aussehen.
- Waren und Schätze: Kein Stück gleicht dem nächsten, damit volle Lager nicht wie ein Muster aussehen.
- Goldhaufen in der Schatzkammer sind rund ein Viertel kleiner, damit Boden und Wege zwischen den Haufen sichtbar bleiben. Der Füllstand bleibt an der Größe ablesbar.
- Aus der Ferne werden je Figur nur die größten rund 620 Flächen gezeichnet, damit Einzelheiten nur dort Leistung kosten, wo man sie sieht.

### Licht, Oberfläche, Stimmung
- Metall, Tuch, Leder, Haut, Bein und Haar haben im Shader je eigene Rauheit und Spiegelung, damit Material ohne Farbe lesbar ist.
- Grate sind blank und Kehlen schmutzig oder rostig, damit Formen auch in schwachem Licht Tiefe haben.
- Licht scheint durch Haut und legt einen roten Saum an die Schattengrenze, damit Körper weich statt wie Plastik wirken.
- Gegenlicht am Umriss löst Figuren vom dunklen Boden.
- Nähe zu Wasser macht Stein dunkler, satter und spiegelnd, trockener Stein bleibt hell und stumpf, damit man Feuchtigkeit sieht statt nur einer blauen Fläche.
- An Lava verkohlt der Stein und reißt glühend auf, damit die Hitze in die Umgebung reicht.
- Steinfugen haben Tiefe durch Verschiebung nach dem Blickwinkel, damit Wände nicht wie bedrucktes Papier aussehen.
- Erde kriecht über den Rand des Pflasters, Ruß sitzt über Flammen und Rinnsale laufen aus Fugen, damit Übergänge zwischen Feldern verschwinden.
- Wandbilder tragen Ruß, Moder und Risse, damit sie so alt aussehen wie die Wand.
- Lampen sind farbiger und fallen steiler ab, damit Lichtinseln mit Dunkel dazwischen entstehen.
- Bodennebel nimmt die Farbe des Lichts an, damit Gänge Tiefe bekommen.
- Das Glühen hat einen zweiten, weiten Schein, damit helle Stellen den Raum füllen, ohne auszufressen.
- Schatten kippen ins Kalte und Licht ins Bernsteinfarbene, damit Feuer wärmer wirkt, ohne heller zu sein.
- Tiefstes Schwarz ist leicht angehoben, damit dunkle Ansichten Zeichnung behalten und der Streifentest besteht.

### Bewegung
- Der ganze Körper holt aus, reißt durch und federt nach, abgestuft nach Gewicht der Art, damit ein Schlag vom Boden kommt und nicht aus dem Handgelenk.
- Umhänge, Haare, Ketten und Schwänze hängen an gedämpften Federn, damit Bewegung ausklingt.
- Der Kopf hält den Blick auf dem Ziel und nickt beim Aufprall nach, damit Kämpfer aufmerksam wirken.
- Stauchen und Strecken bei harten Treffern macht den Aufprall für einen Augenblick übertrieben lesbar.

### Wirkung
- Flammen, Rauch und Frost sind gerechnete Zungen und Wolken mit Abkühlung und Wirbeln statt runder Punkte, damit sie sich wie Stoffe verhalten.
- Bodenzeichen (Risse, Runen, Brand, Schleim, Reif, Spalten) lassen jeden Einschlag eine Spur hinterlassen.
- Platten brechen aus dem Boden und Brocken prallen ab, damit schwere Treffer den Raum verändern.
- Druckwellen und Hitze verzerren das Bild, damit man Kraft sieht, die selbst keine Farbe hat.
- Die Trefferpause hält nur das Bild an, damit der Moment des Aufpralls im Auge bleibt.
- Kritische Treffer sind größer, lauter im Bild und können den Kopf kosten, damit man sie ohne Zahl erkennt.
- Alle zehn Todesstöße haben neue Abläufe mit eigenen Trümmern und Blutbahnen, damit jede Waffe ihr eigenes Ende hat. Zeiten und Dauer sind unverändert.
- Wer brennt, erfriert, unter Strom steht oder gesprengt wird, stirbt sichtbar daran, damit auch Fallen, Zauber und Fernwaffen wehtun.
- Pfeile und Fallen lösen weiterhin keine Kamerafahrt aus, weil das eine Regel der Simulation ist. Sie haben stattdessen eigene Todesarten.

## Sprachen
- Deutsch und Englisch. Umschalten geht sofort und ohne Neustart im Startbildschirm, im Pausenmenü und in den Einstellungen.
- Beim ersten Start entscheidet die Sprache des Browsers. Wer schon gespielt hat, bleibt bei Deutsch, bis er umschaltet.
- Auch Eigennamen sind übersetzt. Die Nummer des Namens ist in beiden Sprachen gleich, aus Krümel wird Crumb und zurück. Die Simulation und die Spielstände kennen keine Sprache.
- Selbst vergebene Namen von Spielständen bleiben, wie sie eingegeben wurden.

## Klang
- Alle Geräusche werden beim Laden gerechnet statt beim Abspielen. So kann jedes aus vielen Schichten bestehen, ohne im Kampf Leistung zu kosten. Es gibt weiterhin keine Audiodateien.
- Metall, Holz, Stein, Knochen und Eis klingen nach ihren echten Eigenschwingungen, Kehlen nach Stimmlippen und Formanten. Gesprochene Worte gibt es nicht.
- Häufige Geräusche haben zwei bis fünf Fassungen, nie läuft dieselbe zweimal hintereinander.
- Jedes Geräusch hat einen gehörgerecht gemessenen Zielpegel. Vorher waren Bässe zu laut und Schwünge kaum hörbar.
- Fernes klingt dumpfer und halliger. In der Ansicht des Lords kommt es aus der Richtung, in der es passiert.
- Waffenkünste, Zauber, Fallen und Todesarten haben eigene Klänge. In der Trefferpause wird auch der Ton kurz dumpf.
- Der Herzschlag fällt mit dem sichtbaren Pulsieren zusammen.
