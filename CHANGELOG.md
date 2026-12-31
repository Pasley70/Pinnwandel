# Änderungen

Format nach [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionen nach [SemVer](https://semver.org/lang/de/).
Neue Einträge oben unter „Unveröffentlicht“; beim Taggen einer Version wandern sie unter deren Nummer.

## [Unveröffentlicht]

## [0.27.0] – 2026-12-31

Actions haben Platz für eine Beschreibung und lassen sich ändern, im Chat gibt es Reaktionen. Wer moderiert, holt seine KI mit einer Rolle dazu.

### Neu
- **Actions mit Beschreibung:** Unter dem Titel ist jetzt Platz für bis zu 2000 Zeichen, zum Beispiel für eine Story mit Akzeptanzkriterien.
  Sie ist freiwillig, zugeklappt und steht im Export. Das gilt auch für Entscheidungen und nächste Schritte.
- **Actions bearbeiten:** Der Stift an einer Action holt sie zurück ins Formular. Das kann, wer sie notiert hat, und die Moderation. Ändert die
  Moderation eine fremde Action, steht das dabei.
- **Reaktionen im Chat:** Stimme ich zu, Sehe ich anders, Bin unsicher, Finde ich lustig. Eine pro Person und Nachricht, mit Namen.
  Eine KI liest sie mit, reagiert aber selbst nicht.
- **„Meine KI dazuholen“ öffnet ein Fenster:** Es sagt, was du brauchst, was die KI darf und wer für sie da ist. Darunter steht der Auftrag zum Kopieren.
- **Rollen für deine KI:** Co-Moderation, Qualität, Business, Anwendersicht oder eine eigene. Ein Klick füllt das Textfeld, du passt es an.
  Die Rolle sehen alle: in der Leute-Liste, im Chat beim Beitritt und mit einem Klick auf „KI“.
- **Kontext für deine KI:** Im selben Textfeld ergänzt du, worum es geht und worauf sie achten soll. Er steht
  im Auftrag und bleibt mit dem Raum gespeichert. Im Raum liest ihn nur deine KI.
- **Die KI stellt sich zum Start vor:** Den Satz gibt sie bei der Anmeldung ein. Er erscheint im Chat, sobald es losgeht.
- **Beta:** Eine KI dazuzuholen ist noch nicht ausreichend erprobt. Das steht jetzt am Knopf und im Fenster.
- **Eine KI ist leichter zu erkennen:** Ihr Profilbild ist eckig statt rund und zeigt einen Roboterkopf. In der Leute-Liste steht sie direkt unter dem Menschen, der sie
  dazugeholt hat, und der Chat nennt ihn beim Beitritt.
- **Private Fragen fallen auf:** Fragt dich deine KI etwas, steht das in der Regie, auch wenn der Chat zu ist. Die Frage selbst siehst du erst
  im Chat, falls du deinen Bildschirm teilst.

### Geändert
- **Neue Raum-Codes:** kurz und zufällig, zum Beispiel `K7M-R4T-XH9`, rund 3,8 Billionen Möglichkeiten statt 416.000. Beim Eintippen sind
  Groß- und Kleinschreibung und Striche egal. Das Feld für einen eigenen Code entfällt. Gespeicherte Räume behalten ihren Code.
- **Eine KI lädst du vor dem Start ein:** „Meine KI dazuholen“ steht jetzt in der Box „Einladung“, unter dem Link für das Team. In der
  Leute-Liste gibt es den Knopf nicht mehr.
- **Hinweis für KI-Agenten:** Die Anleitung steht nur noch auf der Seite, die sich mit einem KI-Link öffnet. Mit dem normalen
  Einladungs-Link steht dort nur, dass KI-Agenten einen eigenen Link brauchen.
- **Neuer Auftrag:** Er enthält deinen Kontext und erlaubt der KI, im Raum ohne Rückfrage zu schreiben, was ihre Rolle zulässt.
- **Regelkarte statt Rollenkarte:** Sie gilt für jede KI, egal in welcher Rolle, und geht der Rolle vor. Neu darauf: erst zuhören,
  Annahmen als Annahmen nennen, nichts erfinden, keine Personen beurteilen, keine Rollen raten, beim
  Zusammenfassen alle offenen Themen durchsehen.

### Behoben
- Klammern im Namen landen nicht mehr im Kürzel: „Kim (Team A)“ wird zu „KT“.
- Im Chat brechen „du“ und die Uhrzeit bei langen Namen nicht mehr um.
- Auf Touch-Geräten war das × zum Löschen einer Action unsichtbar.
- Kurze Meldungen liegen bei offenem Chat nicht mehr auf den Antworten und der Eingabe.
- Anleitung für Cloudflare: Vorhandene DNS-Einträge einer Domain muss man vor dem Umstellen selbst löschen. `wrangler` ersetzt sie nicht.

## [0.26.0] – 2026-12-30

Wer Pinnwandel selbst betreibt, kann jetzt Cloudflare nutzen: für den Umweg-Server, für das Hosting oder für beides.

### Neu
- **TURN über Cloudflare:** Der Umweg-Server lässt sich jetzt je Umgebung wählen: keiner, Metered oder Cloudflare. Bei Cloudflare
  holt ein kleiner Worker Zugangsdaten, die nach 8 Stunden ablaufen. Der Schlüssel kommt nie in den Browser.
- **Hosting bei Cloudflare:** `tools/deploy.sh` spielt auch zu Cloudflare Workers aus (`cloudflare:<worker-name>` in `config/deploy.env`).
  Der Weg auf einen Webspace bleibt, wie er war.
- Neue freiwillige Angabe `hosterDetails` für die Datenschutzerklärung, wenn der Hoster Daten außerhalb der EU verarbeitet.

### Behoben
- Antwortet die Adresse für TURN-Zugangsdaten mit einem Fehler, fragt die App beim nächsten Versuch neu. Bisher galt „kein TURN“ zehn Minuten lang.

## [0.25.1] – 2026-12-29

Nur unter der Haube: Das CSS ist aufgeräumt.

### Geändert
- CSS aufgeräumt: verstreute Regeln zusammengelegt, Ungenutztes entfernt. Am Aussehen ändert sich nichts.

## [0.25.0] – 2026-12-29

Die Moderation lädt im laufenden Raum deutlich weniger hoch.

### Geändert
- **Kleinere Updates:** Nach dem Beitritt schickt die Moderation nur noch, was sich geändert hat, statt jedes Mal den ganzen Raum.
  Bei 15 Leuten und 80 Items sind das für eine Karte rund 2 KB statt 624 KB. Das hilft vor allem bei langsamem Upload.

## [0.24.0] – 2026-12-29

Pinnwandel lässt sich jetzt auch auf dem Board mit der Tastatur bedienen, und kleine Schrift ist besser lesbar.

### Neu
- **Board per Tastatur:** Mit Tab auf einen Zettel, mit den Pfeiltasten weiter. Bearbeiten, punkten, verschieben und stapeln gehen ohne Maus.
  Welche Tasten gerade gelten, steht unten am Board, sobald ein Zettel den Fokus hat. Screenreader lesen Feld, Text, Namen und Punkte vor.

### Geändert
- **Kontrast:** Graue und orange Schrift ist dunkler, ebenso einige Farben der Personen. `tools/check.py` rechnet die Farben nach.

### Behoben
- **Fenster:** Tab bleibt im offenen Fenster. Nach dem Schließen geht es dort weiter, wo man vorher war.
- Das Löschen einer Action ist auch sichtbar, wenn man sie per Tastatur erreicht.

## [0.23.0] – 2026-12-29

Moderation und Gast merken jetzt, wenn sie verschiedene Versionen geladen haben.

### Neu
- **Versionsabgleich:** Haben Moderation und Gast verschiedene Versionen geladen, zum Beispiel nach einem Update, steht das jetzt im Raum.
  Wer die alte hat, bekommt einen Knopf zum Neuladen. Die Moderation sieht, bei wem es hakt. Gesperrt wird niemand.

### Behoben
- Hinweise unten links verdrängen sich nicht mehr gegenseitig. Jeder bleibt stehen, bis ihn jemand wegklickt.

## [0.22.2] – 2026-12-29

Vier Sicherheitslücken sind geschlossen, und bei Verbindungslücken geht nichts Geschriebenes mehr verloren. Wer Pinnwandel selbst betreibt, sollte diesen Stand bald ausspielen.

### Sicherheit
- **Fremde Räume:** Ein manipulierter Raum konnte im Browser seiner Gäste Code ausführen und dort gespeicherte Räume lesen.
  Kennungen aus dem Netz werden jetzt geprüft und maskiert, bevor sie auf der Seite landen.
- **Unsichtbare Gäste:** Mit einer besonderen Kennung kam jemand mit Raum-Code hinein, ohne in der Leute-Liste zu stehen. Das geht nicht mehr.
- **Moderation:** Ein Gast konnte mit einer besonderen Zettel-Kennung den Browser der Moderation durcheinanderbringen. Solche Kennungen fallen jetzt weg.
- **Stilles Schreiben:** Aus dem anonymen Signal ließ sich ausrechnen, wer gerade an welchem verdeckten Zettel tippt. Der Deckname ist jetzt gewürfelt.

### Behoben
- **Verbindungslücken:** Was jemand während einer Lücke schreibt, geht nicht mehr verloren. Es wird nach dem Wiederverbinden nachgeschickt
  und zählt nur einmal, auch wenn die Moderation zwischendurch neu lädt.
- **Zu spät:** Ist die Runde inzwischen weiter und passt ein Text nicht mehr, steht er beim Gast zum Kopieren da. Eine Karte oder ein Punkt
  aus der Lücke zählt nur dort, wo er gemeint war.
- **Neu laden als Gast:** Neue Zettel konnten danach kurz verschwinden, weil sie zu früh als bestätigt galten.
- **Speichern:** Kam ständig etwas Neues, wurde der Raum nicht gesichert. Jetzt fehlen nach einem Absturz höchstens zwei Sekunden.

### Geändert
- PeerJS kommt nur noch vom eigenen Server. unpkg.com und jsDelivr sind als Ersatzquelle raus, die Sicherheitsrichtlinie erlaubt keine fremden Skripte mehr.

## [0.22.1] – 2026-12-29

Die Zeichen im Double Diamond zeigen jetzt beide Diamanten.

### Geändert
- **Double Diamond:** Am Kopf jeder Spalte stehen jetzt beide Diamanten, die passende Hälfte ist gefüllt. Vorher sah das Zeichen aus wie „kleiner als“ und „größer als“.

## [0.22.0] – 2026-12-29

Mit User Story Mapping legt das Team den Weg der Nutzer:innen und schneidet daraus das erste Release.

### Neu
- **User Story Mapping:** Eine Methode in „Planen“. Das Team legt den Weg der Nutzer:innen als Schritte an, hängt Stories darunter und
  schneidet dann das erste Release. Schritte und Releases legt das Team selbst an, benennt und verschiebt sie.
  Der Export enthält die Story Map als Tabelle. Die Stories gibt es auch als CSV, zum Schätzen in einem neuen Raum.
- **Vorgemerkt:** Value Stream Identification in „Ausrichten“ und Value Stream Mapping in „Reflektieren“ stehen gestrichelt mit „folgt“ dabei.

### Geändert
- Intern: Ob eine Runde auf dem Board läuft oder Item für Item, hängt jetzt an der Methode statt an der Rubrik.

### Behoben
- Im Abschluss stand ohne Actions ein Platzhalter aus dem Code statt des Hinweistexts.

## [0.21.0] – 2026-12-29

Mit der Aufwand-Nutzen-Matrix sieht das Team in rund einer halben Stunde, was sich zuerst lohnt.

### Neu
- **Aufwand-Nutzen-Matrix (Value vs. Effort):** Eine Methode in „Planen“ zwischen Bucket System und WSJF. Das Team schätzt erst den Nutzen, dann
  den Aufwand. Danach zeigt die Matrix, was sich zuerst lohnt, mit Rang, Tabelle und Strich. Im Export steht sie als Tabelle.

### Geändert
- Intern: Spalten und Formel stehen jetzt an der Methode (`dims`, `score`) statt als WSJF-Sonderfall im Code. Für WSJF ändert sich nichts.

## [0.20.1] – 2026-12-28

Beim stillen Schreiben sieht die Moderation dasselbe wie das Team.

### Geändert
- **Stilles Schreiben für alle gleich:** Auch die Moderation sieht fremde Zettel jetzt nur als Umriss. Lesbar werden sie für alle
  zusammen im nächsten Schritt. Bis dahin kann sie fremde Zettel weder verschieben noch löschen. Die Hinweise in der Regie und über dem Board sagen das.

## [0.20.0] – 2026-12-28

Mit dem Double Diamond entdeckt das Team Probleme, bevor es Lösungen plant. Die Rubriken folgen jetzt der Arbeit.

### Neu
- **Entdecken mit Double Diamond:** Eine vierte Rubrik für die Zeit vor den Stories. In elf Schritten und einer Pause vom Problem zur
  Lösung: sammeln, auf ein Problem einigen, Ideen entwickeln, prüfen, entscheiden. Eine Abstimmung gibt es nur am Ende.
  Die Moderation startet direkt, das Team wählt hier kein Format.
- **Karten mit Bedeutung:** Im Double Diamond kann ein Zettel sagen, ob er Beobachtung, Frage, Hypothese, Evidenz, Problem, Idee oder
  Prototyp ist. Dazu Quelle, Bezüge und für Hypothese und Evidenz ein Prüfstatus. Alles freiwillig.
- **Anknüpfen:** Im Double Diamond hat jede Karte unten rechts ein Loch. Daraus ziehst du eine neue, verknüpfte Karte in ein Feld weiter rechts.
  Linien zeigen die Verbindungen, ein Klick auf den Endpunkt trennt sie. Frei schreiben geht weiter, dann steht „ohne Bezug“ an der Karte.
- **Schloss:** Blasse Felder sind im Double Diamond fest, auch für die Moderation.
- **Auftrag:** Arbeit nach draußen geben und Ergebnisse zurückholen. Du kopierst den Text selbst, ohne Namen, Raum-Code und Titel.
  Was zurückkommt, wird geprüft und erst nach deinem Klick zu Karten. „Mit KI entstanden“ steht daran.
- **Double Diamond üben:** ein vierter Proberaum.
- **Pausen:** Der Double Diamond hat eine Pause zwischen den beiden Diamanten. Alle sehen, wann es weitergeht. Bei Methoden pro Item
  erinnert die Regie nach etwa 50 Minuten, wenn noch viele Items da sind. „Pause einlegen“ geht dort immer.
- **Retro-Format selbst festlegen:** Die Moderation klickt eine Karte an und startet. „Team wählt selbst“ ist eine eigene Karte und bleibt vorausgewählt.
- **Schnittstelle für die KI:** liest Kartentypen, Quellen, Bezüge und Prüfstatus und kann die ersten drei an neue Zettel schreiben.

### Geändert
- **Methodenwahl überall gleich:** Karte wählen, einstellen, starten. Sobald Items geladen
  sind, schrumpfen die Karten auf eine Zeile.
- **Rubriken neu geordnet:** Entdecken, Ausrichten, Planen (bisher Schätzen), Reflektieren (bisher Retro), jede mit einer Zeile, worum es geht.
  Discovery Sprint, AI Hackathon und User Story Mapping stehen gestrichelt mit „folgt“ da. Double Diamond ist als Beta markiert.
- **Lange Abläufe in der Kopfzeile:** Drei Schritte davor und danach stehen mit Zahl, der Rest als Punkt. Pausen haben eine weiße Tasse auf Dunkel.
- Die Lobby nutzt große Bildschirme besser aus.
- Die Übergabe heißt jetzt „Agenten-Übergabe“.
- Der Timer-Knopf in der Regie heißt „Anhalten“ statt „Pause“. Oben steht dann „steht“.
- Neue Zettel halten Abstand zu hohen Nachbarn und verdecken deren Namen nicht mehr.

### Behoben
- **Zurückspringen verdeckt nichts mehr:** Ging die Moderation in einen stillen Schreibschritt zurück, waren die schon
  besprochenen Zettel für die anderen wieder verdeckt. Jetzt bleiben sie offen, nur Neues ist verdeckt. Gilt für alle Formate.
- **Punkte zurücknehmen geht immer:** auch wenn der Zettel inzwischen in einem Feld liegt, das nicht zur Wahl steht.

## [0.19.0] – 2026-12-24

Eine KI im Raum kann ohne Klicken lesen, warten und schreiben. Hinein kommt sie nur noch mit dem KI-Link eines Menschen.

### Neu
- **Schnittstelle für die KI im Raum:** Eine KI kann auf der Seite Funktionen aufrufen, statt zu klicken: `pinnwandel.stand()`,
  `warte()` und `tu()`. Neues merkt sie sofort, solange sie wartet, und jede Aktion meldet zurück, ob sie geklappt hat.
  Rechte und Klicken bleiben, wie sie waren.

### Geändert
- **Keine KI ohne KI-Link:** Eine KI kann sich nicht mehr mit `&ki=1` selbst anmelden. Sie braucht den KI-Link eines Menschen im Raum.
  `ki.md` erklärt das und bittet Agenten mit dem normalen Link, nach einem KI-Link zu fragen, statt als Mensch beizutreten.

## [0.18.0] – 2026-12-24

Eine KI kann ihren Menschen privat etwas fragen, und ohne ihn bleibt sie nicht im Raum.

### Neu
- **Private Fragen der KI:** Eine KI kann den Menschen, der sie dazugeholt hat, im Chat etwas fragen, ohne dass es die anderen sehen.
  Er antwortet mit einem Klick auf eine fertige Antwort oder „Nicht jetzt“. Beim nächsten Schritt verfällt die Frage, nach dem
  Beenden wird sie gelöscht.

### Geändert
- **Keine KI ohne ihren Menschen:** Ein KI-Link gilt nur, solange der Mensch dahinter im Raum ist. Ist er zwei bis drei Minuten weg
  oder entfernt ihn die Moderation, geht seine KI mit. Das zählt, sobald auch Teilnehmende eine KI dazuholen dürfen.

## [0.17.0] – 2026-12-24

Beiträge tragen Namen, es gibt einen Chat, und die Moderation kann ihre eigene KI als Co-Moderation dazuholen.

### Neu
- **Chat in der Seitenleiste:** Alle können schreiben, niemand muss. Dazwischen steht klein, was im Raum passiert: neue
  Notizen, Zettel und Actions mit Link zur Stelle, das aktuelle Item und je Schritt eine Linie mit Uhrzeit. Neue Nachrichten
  zeigt eine Zahl am Chat-Knopf. Der Chat bleibt beim Ergebnis im Browser der Moderation, im Export steht er nicht.
- **Leute entfernen:** Die Moderation kann jede Person und jede KI aus dem Raum nehmen, in der Leute-Liste und in der Lobby.
  Beiträge bleiben stehen. Mit dem Link ist ein neuer Beitritt möglich.
- **KI als Co-Moderator:** „Meine KI dazuholen“ in der Leute-Liste gibt der Moderation einen eigenen Link für ihre KI. Alle
  sehen das Badge „KI“, ein Klick darauf zeigt, wer sie dazugeholt hat. Hat eine KI nur den normalen Einladungs-Link, steht in
  `ki.md`, wie sie sich selbst anmeldet. Sie liest und schreibt im Chat, schreibt Zettel und Notizen und meldet sich. Eine Rollenkarte sagt ihr,
  was sie tun soll. Die Moderation kann jemanden auch nachträglich als KI kennzeichnen.
  Abstimmen, abhaken und entscheiden kann eine KI nicht, und sie zählt nirgends mit.
  Ist die Session vorbei, sagt ihr die Seite, dass ihr Auftrag beendet ist.
- **Proberaum mit eigenem Agenten:** „Meine KI dazuholen“ öffnet den Proberaum fürs Netz und zeigt einen fertigen
  Auftrag mit Link. Menschen kommen darüber nicht hinein, gespeichert wird weiter nichts.

### Geändert
- **Beiträge tragen Namen:** An Zetteln, Notizen und Actions steht, von wem sie sind, auch im Ergebnis. Zettel zeigen den
  Namen erst nach dem stillen Schreiben. Bei Steckbrief und Wette steht, wer zuletzt geschrieben hat. Punkte, ROTI und
  Confidence Vote bleiben geheim. Räume, die vorher angelegt wurden, bleiben anonym.
- Planning Poker, Wert-Check und Übergabe: Nach dem Aufdecken ist der gewählte Wert schwarz statt grau. Ein Klick auf einen
  anderen Wert korrigiert ihn, übernommen wird erst mit „Nächster Eintrag“.
- Regie: Geht es Item für Item, ist „Weiter“ gesperrt, bis alle Items durch sind.
- WSJF: Die Regie sagt beim Nutzen klarer, dass Dringlichkeit und Aufwand erst später dran sind.

### Behoben
- Große Räume: Ab etwa 26 Items oder 74 Zetteln wurde der Stand zu groß für eine einzelne Nachricht, und Gäste konnten die
  Verbindung verlieren. Er wird jetzt in Teilen verschickt.

## [0.16.0] – 2026-12-23

WSJF lässt sich üben, die Begriffe sind klarer, und wer eine Karte besprechen will, steht mit Namen daran.

### Neu
- Proberaum „WSJF üben“: acht Epics, vier erfundene Leute aus mehreren Teams. Das wichtigste Epic wartet auf Vorarbeit eines anderen Teams.
  Wer mag, lädt dort den eigenen Export. Direkter Link: `?practice=wsjf`.
- Vorbereitung: „Beispiel-Export herunterladen (CSV)“, aufgebaut wie ein Export aus Jira.

### Geändert
- WSJF: Die Regie führt klarer durch jede Spalte. Erst legen alle still, was sie kennen. Der Rest und alles mit ⚑ kommt
  gemeinsam dran.
- Besprechen (⚑) in WSJF und Bucket System: Mehrere können eine Karte markieren, ihre Namen stehen daran. Zurücknehmen
  kann jede:r nur die eigene Fahne. Die Moderation hakt mit „Besprochen“ ab.
- Startseite: „Deine Räume“ zeigt je Raum, wie viele Teilnehmende dabei waren.
- Raum betreten: Am Namen steht jetzt „optional Rolle, Team“. Namen dürfen 40 statt 24 Zeichen lang sein.
- WSJF: Die Spalten heißen überall gleich: Nutzen, Zeitkritikalität, Risikoabbau & Chancen, Jobgröße. Vorher standen dort
  auch „Zeit“, „Risiko & Chancen“ und „Größe“. Auch die Spalten im Export heißen jetzt so.
- WSJF: Beim Bewerten steht, was in die kleinste Stufe gehört und ob die Spalte zum Cost of Delay zählt. Die Rangfolge
  zeigt den Cost of Delay in der Formel und erklärt, dass er berechnet wird.
- WSJF mit mehreren Teams: Die Regie fragt in Rangfolge und Abschluss nach Zuarbeit, Vorarbeit und frei werdender Zeit.
  Ein Tipp für die Moderation: zu Beginn klären, wer für welches Team spricht.

### Behoben
- WSJF-Rangfolge: Die Tabelle ist schmaler, lange Überschriften brechen um. In üblichen Fensterbreiten bleibt der
  Scrollbalken darunter weg.
- Vorbereitung: Unter der Startleiste liegt kein Streifen in Hintergrundfarbe mehr. Er schnitt den Schatten und die
  Karten darunter ab.

## [0.15.3] – 2026-12-23

Die Auswahl Retro, Schätzen, Ausrichten ist in der Vorbereitung nicht mehr zu übersehen.

### Geändert
- Regie: Der Knopf „Bühne“ bleibt orange, wenn die Maus darüber ist. Vorher wurde er dunkel und wirkte schon
  ausgeschaltet.
- Abschluss: mehr Abstand zwischen Ergebnis-Zahl und Balkendiagramm.
- Vorbereitung: Die Auswahl Retro, Schätzen, Ausrichten steht jetzt unter dem Raumnamen und nutzt die ganze Zeile.
  Jedes Feld sagt kurz, was dahintersteckt. Vorher ging sie oben rechts unter.

## [0.15.2] – 2026-12-22

Mehr Ruhe am Retro-Board: weniger zu lesen, weniger, was wie ein Knopf aussieht.

### Geändert
- Retro-Board: weniger Text über den Feldern. Teilnehmende sehen eine Zeile mit ihrer Aufgabe, beim Schreiben mit dem
  Zusatz „Nur die Moderation liest mit.“ Bei der Moderation entfällt die Zeile, „Fokus: Nur du siehst alle Zettel.“
  steht jetzt als Stichpunkt in der Regie. Der Doppelklick steht im Tooltip von „+ Notiz“. Das Board nutzt den gewonnenen Platz.
- Am Handy steht jetzt die Aufgabe über dem Board. Vorher war dort nur die Phase zu lesen.
- Felder: Die Symbole vor den Titeln sind weg, sie sahen aus wie Knöpfe. „+ Notiz“ hat jetzt die Form eines Zettels.

### Behoben
- Confidence Vote: Der Hinweis „Unsicher? Kurz nachfragen, was fehlt.“ steht jetzt in einer eigenen Zeile und rückt dem
  Balkendiagramm nicht mehr zu nahe.
- Abschluss: In schmalen Fenstern stehen die Karten jetzt untereinander. Vorher ragten die Beschriftungen der fünf
  Knöpfe über den Rand, vor allem beim Schätzen mit offener Regie.

## [0.15.1] – 2026-12-22

Notizen lassen sich besser lesen, und ihre Werkzeuge drängen sich nicht mehr vor.

### Geändert
- Größere Schrift auf Notizen und auf den Karten im Bucket System und bei WSJF. Lange Wörter auf Notizen werden mit
  Trennstrich umbrochen.
- Werkzeuge an Notizen (Löschen, Aus dem Stapel lösen, Auf die Bühne) stehen jetzt klein in der untersten Zeile neben
  „du“, statt als weiße Kästchen am Rand. Sie erscheinen beim Überfahren mit der Maus, am Touchscreen beim Antippen.

### Behoben
- Am Handy verdeckte beim Sammeln der Hinweis „Doppelklick ins Feld“ den Titel des Felds.

## [0.15.0] – 2026-12-22

Planning Poker ohne Punkte: die Skala „#NoEstimates“. Dazu ein kürzerer Weg zum eigenen Raum und eigene Seiten für alle,
die Pinnwandel selbst betreiben.

### Neu
- Planning Poker: neue Skala „#NoEstimates“ für Teams, die keine Story Points mehr schätzen wollen. Die einzige Frage
  ist: Ist das Item klein genug? Karten: 1 (passt), ∞ (zu groß), ? (unklar). Bei ∞ wird geredet und geschnitten. Am
  Ende zählt Pinnwandel die passenden Items, statt Punkte zu summieren. Regeln, Tipps und Regie-Stichworte passen dazu.
- Eigene Seiten: Was in `config/public/` liegt, kommt beim Ausspielen zusätzlich in den Webordner, z. B. eine Seite
  „Über uns“. Der Ordner ist nicht im Git. Er ergänzt nur: Überschreibt eine Datei etwas aus `public/` oder etwas
  Erzeugtes, bricht der Build ab. `tools/devserver.py` liefert die Seiten mit aus, `tools/check.py` prüft sie auf
  Zugangsdaten. Für andere Pipelines: `tools/build.py … --extra /pfad/`.
- Neuer Schlüssel `footerLinks` in `config/<umgebung>.json`: eigene Links im Footer der Startseite, vor Impressum und
  Datenschutz.

### Geändert
- Startseite: Die Karte „Raum erstellen“ fragt nicht mehr nach der Rubrik. Ein neuer Raum startet als Retro; Retro,
  Schätzen oder Ausrichten wählt die Moderation in der Lobby, wo sie die Methoden sieht. Code und Name stehen offen da,
  ohne Aufklappen. Der Proberaum hat zwei Knöpfe: „Retro üben“ und „Poker üben“. Wer aus dem Proberaum einen echten
  Raum anlegt, landet in der geübten Rubrik.

### Entfernt
- Das Essay „Pinnwandel 2028“ gehört nicht mehr zum Repo. Der feste Link „2028“ im Footer entfällt.

## [0.14.0] – 2026-12-21

Eine dritte Rubrik für die Fragen, was sich lohnt und wer es macht: Ausrichten mit Wert-Check und Übergabe. Dazu das
Essay „Pinnwandel 2028“.

### Neu
- Essay „Pinnwandel 2028“: Wohin sich Meetings und Workshops entwickeln, wenn KI-Agenten mitarbeiten, was Pinnwandel
  dabei sein will und welche Gefahr darin liegt, dass Bauen kaum noch etwas kostet: Was gebraucht wird, steht nicht im
  Ticket, und gemessen wird Wert, nicht Menge. Dazu die neue Rubrik „Ausrichten“. Mit der eigenen Entwicklung als
  Beispiel, offen gelegt, wer es geschrieben hat (ein Mensch und ein KI-Agent), und mit Quellen. Erreichbar über
  „2028“ im Footer der Startseite.
- Neue Rubrik „Ausrichten“ neben Retro und Schätzen. Wählbar beim Anlegen und in der Lobby. Sie läuft am selben
  Tisch wie Planning Poker, die Karten sind aber Stufen mit Namen statt Story Points. Darin zwei Methoden als schmale
  Karten: Wert-Check und Übergabe. Freie Plätze in der Reihe sind gestrichelt. Räume, in denen die Übergabe noch unter
  Schätzen lief, wechseln beim Öffnen von selbst.
- Wert-Check (Prototyp): Er fragt nicht „Wie groß ist das?“, sondern „Woher wissen wir, dass es gebraucht wird?“. Die
  Karten sind Belegstufen: 0 Vermutung, 1 Gewünscht, 2 Beobachtet, 3 Erprobt, 4 Gemessen, dazu „✕ Lassen“. Aus der
  Stufe folgt der nächste Schritt: lernen, probieren, bauen oder lassen. Im Zweifel gilt der schwächere Beleg. Liegt ein
  ✕, heißt die Auswertung „Lassen?“. Je Item eine Wette: für wen, Signal, kleinster Versuch, nachschauen. „Nicht
  bereit“ heißt hier „Bedarf unklar“. Am Strich („Darauf setzen wir jetzt“) steht, wie viel belegt ist, mit „erst
  lernen“, „✕ Lassen“ und „ohne Signal“. Markdown und Confluence enthalten „Wetten zum Nachschauen“ fürs nächste
  Review, die CSV den nächsten Schritt und die Wette. Der automatische Durchlauf spielt ihn mit durch.
- Übergabe (Prototyp): eine neue Methode in der Rubrik „Ausrichten“. Sie fragt nicht „Wie groß ist das?“, sondern „Wie viel kann
  unser Agent hier allein – mit dem, was er heute weiß?“. Zuerst hakt die Moderation fünf Leitplanken ab, die für alle
  Items gelten (Sicherheit, Prüfungen, Integration, Rechte, Entscheidungen). Dann Ablauf wie Planning Poker; die Karten
  sind Stufen von 0 (Selbst) bis 4 (Abgeben), dazu „⚠ Einbahnstraße“. Je Item gibt es einen Steckbrief: Ziel, Grenzen,
  Prüfweg, „Frag, wenn …“. Im Zweifel schlägt sie die vorsichtigere Stufe vor, und höchstens Stufe 2, solange ⚠ liegt,
  Leitplanken fehlen oder kein Prüfweg da ist. „Nicht bereit“ heißt hier „Kontext fehlt“. Der Strich heißt „Das können
  wir verantworten“ und zählt, was an Agenten geht, mit ⚠ und „ohne Prüfweg“ – keine Summe. Zum Abschluss gibt es die
  Übergabe-Liste als Markdown fürs Repo oder den Kontext eigener Agenten: „Gilt für alle“, dann Stufe und Steckbrief je
  Item, am Ende Fragen zum Nachjustieren in der Retro. Der automatische Durchlauf spielt sie mit durch.
- DoR-Vorlage für Agenten: Im DoR-Dialog der Vorbereitung lädt „Vorlage für Agenten“ eine zweite eingebaute Definition
  of Ready für den Raum – Absicht und Erfolg, Prüfweg, Umkehrbarkeit, Grenzen, lesbarer Kontext, Rückfragepunkt.
- `AGENTS.md`: Leitplanken und getroffene Entscheidungen für alle, die am Code arbeiten, Menschen wie Coding-Agenten.
- Automatischer Durchlauf: `tools/check.py` spielt im Proberaum eine Retro (Start, Stop, Continue) und Planning Poker
  von Anfang bis Ende durch, Poker einmal mit Fibonacci und Namen, einmal mit T-Shirt-Größen und anonym. Geprüft werden
  der Stand, was jede Person sehen darf, und der Satz der Regie. Läuft ohne Browser in Node, auch in der CI.
  Einzeln: `node tools/durchlauf.mjs`.
- Timer-Ton: In den letzten 5 Sekunden tickt eine Uhr, langsam lauter, dann klingelt es. Bei der Moderation an, bei
  Teilnehmenden aus. Der Lautsprecher neben der Zeit schaltet um. Erzeugt im Browser, ohne Tondateien, und auch
  pünktlich, wenn der Tab im Hintergrund liegt.

## [0.13.0] – 2026-12-20

Einstieg für die Moderation: ein Proberaum zum Üben, weniger auf einmal, und die Regie zeigt den nächsten Griff.

### Neu
- Proberaum: Wer zum ersten Mal moderiert, übt mit einem erfundenen Team eine Retro (Start, Stop, Continue) oder eine
  Schätzung (Planning Poker). Ohne Netz, nichts wird gespeichert. „Proberaum öffnen“ steht auf der Startseite in der Karte
  „Raum erstellen“.
- „Wie läuft das?“ an jeder Methoden-Karte: Beschreibung, Ablauf und Tipps für die Moderation schon vor der Wahl.

### Geändert
- Die Regie steht jetzt unten rechts. So bleiben Spaltenköpfe frei, und „Weiter“ sitzt in jedem Schritt an derselben Stelle.
  Ein Knopf oben in der Karte dockt sie oben rechts an.
- Planning Poker: Der berechnete Wert ist nach dem Aufdecken grau statt schwarz markiert, denn er ist nur ein Vorschlag.
  Die Zeile darüber sagt, dass ein Klick übernimmt und zum nächsten Item springt. „Neue Runde“ heißt „Runde wiederholen“.
- Der „Demo-Modus“ heißt jetzt „Nur in diesem Browser“. Er war nie eine Demo, sondern ein Raum ohne Netz für mehrere Tabs.
- Regie: „Weiter“ bleibt ruhig und wird erst hell, wenn der Schritt erledigt oder die Zeit um ist. Klicken geht immer. Beim
  Besprechen ist zuerst „Bühne starten“ hell. Auch die eingeklappte Regie zeigt den Knopf, und solange die Bühne läuft ‹ ›.
- Regie: höchstens drei Stichworte pro Schritt, und der Schrittname steht nur noch in der Kopfleiste (am Handy in der Regie).
- Besprechen in der Retro (z. B. „Reflexion“): Für die Moderation entfällt die Hinweiszeile über dem Board. Teilnehmende
  lesen den Hinweis aufs Stapeln nur noch einmal.
- Vorbereitung beim Schätzen: Die Startleiste bleibt unten stehen, egal wie lang die Item-Liste ist. Bei Planning Poker und
  Bucket System sind die Einstellungen auf eine Zeile eingeklappt, „Anpassen“ klappt sie auf.
- Abschluss: Neben „Für Confluence kopieren“ liegen die übrigen Exporte unter „Weitere Formate“.
- Startseite: Code und Name der Moderation liegen unter „Code und Name anpassen“, der Proberaum steht unter „Raum öffnen“.

### Behoben
- Bucket System und WSJF: Auf Laptops lagen die großen Stufen außerhalb des Bildschirms. Die Spalten füllen jetzt genau die
  Breite. Die Regie darf darüberliegen und wird beim Ziehen einer Karte durchlässig.
- „Wer?“ bei den Actions und „Typ“ beim Item zeigten Safaris graue Vorschlagsliste statt einer normalen Auswahl. Beide
  sind jetzt Auswahlfelder wie alle anderen, freie Eingabe über „Jemand anderes …“ oder „Anderer Typ …“. Bei „Wer?“ steht
  die Moderation jetzt mit in der Liste.
- Abschluss beim Schätzen: Beim Ziehen des Strichs erschien rechts ein zweiter Scrollbalken, und die gezogene Linie war
  nicht zu sehen. Jetzt folgt sie dem Zeiger wie die Items, und die Seite bleibt, wie sie ist.
- Die Reaktionsleiste verdeckte in Lobby und Vorbereitung Einstellungen. Reaktionen gibt es jetzt erst, wenn es losgeht.
- Auf dem Handy lagen die Bühnen-Karte der Retro und die Karte im Schritt „Klären“ (Bucket System) für die Moderation
  hinter der eingeklappten Regie. Jetzt stehen sie darüber.
- Safari mit dauerhaft sichtbaren Scrollbalken (Maus angeschlossen oder Systemeinstellung „Immer“): Der Balken blieb beim
  Scrollen mit dem Scrollrad stehen und sprang erst beim Fensterwechsel an die richtige Stelle. Pinnwandel gestaltet die
  Balken dort jetzt selbst.

## [0.12.0] – 2026-12-20

Feinschliff an der Oberfläche: weniger Ablenkung, einfachere Auswahl, ruhigere Eingaben in Safari.

### Neu
- `operator.turnDetails`: Sitz, Speicherdauer und Verarbeitungsorte des TURN-Anbieters für die Datenschutzerklärung.
  Ein Beispiel für Metered steht in `config/example.json`.

### Geändert
- Definition of Ready: Ansehen, Vorlage laden, Hochladen und Zurücksetzen liegen jetzt an einer Stelle, in der
  Vorbereitung beim Schätzen direkt unter den Items und nur für die Moderation. Eine hochgeladene gilt für den Raum und
  auf Wunsch auch für neue Räume. Vorher verteilte sich das auf Startseite und Seitenleiste.
- Schätzen: Der Bereich der Skala wird in einer Leiste mit allen Werten gewählt, per Klick oder Ziehen, statt über zwei
  Auswahllisten.
- Auswahlfelder beim Jira-Import und in der WSJF-Rangliste sehen jetzt auch in Safari aus wie der Rest.
- Startseite: Fußzeile auf eine Zeile gekürzt – Demo-Modus links, Impressum und Datenschutz rechts.
- Datenschutzerklärung: nennt das Zählen von Abrufen aus den Server-Logs (nur Summen) und in der Kurzfassung auch
  Server-Protokoll und Raum-Code.

### Behoben
- Jira-Import: Auswahlfelder überlappten sich bei langen Spaltennamen und ragten auf dem Handy aus der Karte.
- Schätzen, Einstellungen auf dem Handy: Die Auswahl der Skala ragte rechts aus der Karte.
- Safari bot in Textfeldern wie „Dein Name“ oder „Titel“ Kontaktdaten an. `autocomplete="off"` übergeht es;
  die Felder sind jetzt so benannt, dass Safari sie in Ruhe lässt (`field()` in `js/util.js`).
- README und BETRIEB.md: Inhalte werden „nicht zentral“ gespeichert statt „nirgends“ – der Raum liegt im Browser der Moderation.
- Doku: Die Metered-Adresse mit `apiKey` liefert immer dieselben TURN-Zugangsdaten, nicht jedes Mal frische.
  BETRIEB.md beschreibt jetzt, was es für wechselnde Zugangsdaten braucht.

## [0.11.0] – 2026-12-19

Gespeicherte Räume: klarer, löschbar, sparsamer.

### Neu
- Startseite „Deine Räume“: alle gespeicherten Räume statt der letzten vier, getrennt nach „Weiter moderieren“ und
  „Ergebnis ansehen“, mit Restzeit, Hinweis zum Speicherort und × zum Löschen.
- „Doch weitermachen“: Eine beendete Retro oder Schätzung lässt sich fortsetzen, bis der Raum geschlossen wird.
- Warnung, wenn der Browser den Raum nicht speichern kann, und bevor ein neuer Raum einen gespeicherten überschreibt.

### Geändert
- Räume bleiben 7 Tage nach der letzten Änderung (vorher 48 Stunden, und jedes Öffnen verlängerte). Zugangsdaten der
  Teilnehmenden verfallen ebenfalls nach 7 Tagen (vorher nie).
- Beendete Räume öffnen sich nur noch als Ergebnis in diesem Browser, ohne Netz. Beim Schließen wird entfernt, wer was
  geschrieben, gepunktet oder bewertet hat.
- Gewürfelte Codes sind länger (z. B. `OTTER-KEKS-427`): rund 416.000 statt 1.980 Möglichkeiten.
- Hinweise, wie lange Code und Ergebnis gelten, für Moderation und Teilnehmende passend.

### Behoben
- Der Timer lief in einer Pause weiter und stand danach oft auf 0.
- Mit dem Code kam man in beendete Räume, sobald die Moderation das Ergebnis noch einmal ansah.
- Teilnehmende konnten beim Wiederverbinden in einem fremden Raum mit demselben Code landen.

## [0.10.0] – 2026-12-19

WSJF für den Einstieg: T-Shirt-Größen statt Zahlen.

### Neu
- WSJF: zweite Skala „Einfach“ mit T-Shirt-Größen XS–XL (gerechnet als 1, 2, 3, 5, 8). Bei der Jobgröße markiert XL
  die Grenze des gemeinsamen Zeitraums. „Klassisch“ (SAFe 1–20) bleibt Standard, Ablauf und Rechnung sind gleich.
- `tools/build.py`: baut den auslieferbaren Ordner (config.json, Impressum, Datenschutz, robots.txt) für jede
  Pipeline. `deploy.sh` und der Dev-Server nutzen ihn ebenfalls; `check.py` macht einen Probe-Build.

### Geändert
- WSJF-Texte sprechen von der „kleinsten Stufe“ statt von der „1“ und passen so für beide Skalen.
- Git-Hook wird nach `.git/hooks/` kopiert statt per `core.hooksPath` aus `tools/hooks/` geladen. Neue Hook-Dateien
  aus dem Repo werden so nie von selbst aktiv. `check.py` weist auf die alte Einrichtung hin.
- GitHub-Prüfung: `actions/checkout` auf einen Commit festgelegt, ohne gespeicherte Zugangsdaten, keine weiteren Actions.
- Doku: Selbst betreiben allgemein beschrieben, mit Abschnitten zu eigener Pipeline und fremden Änderungen.

## [0.9.1] – 2026-12-18

Bereit für den Livebetrieb auf eigenem Webspace.

### Neu
- Impressum und Datenschutzerklärung (`public/impressum.html`, `public/datenschutz.html`), verlinkt auf der Startseite.
  Die Angaben kommen aus `operator` in `config/<umgebung>.json`; Produktion wird ohne vollständige Angaben nicht ausgespielt.
- `robots.txt` je Umgebung: Test wird nicht von Suchmaschinen erfasst.

### Behoben
- `.htaccess` sperrte den Ordner `.well-known`, über den Let's Encrypt die Domain prüft – das Zertifikat hätte so scheitern können.
- `deploy.sh` beendete sich nach dem Hochladen still, wenn die Domain noch nicht erreichbar war.

## [0.9.0] – 2026-12-18

Erste Version unter dem Namen **Pinnwandel** (vorher Arbeitstitel „Teamtisch“/„retromat“).

### Neu
- Eigener Name, MIT-Lizenz, Git-Repository.
- Konfiguration je Umgebung (`config/dev.json`, `test.json`, `prod.json`) statt fest im Code. Vorlage: `config/example.json`.
- TURN (z. B. Metered) ist optional. Ohne Eintrag läuft Pinnwandel nur mit direkten Verbindungen.
- Ausspielen mit `tools/deploy.sh test|prod` (rsync, mit Sicherheitsnetz gegen falsche Zielordner).
- Prüfungen mit `tools/check.py` (Zugangsdaten, Importe, Syntax, Prüfsumme) – als Git-Hook und in GitHub Actions.
- Startseite zeigt Version und, außerhalb von Produktion, die Umgebung.
- Content-Security-Policy in `index.html`, Sicherheits-Header und Caching in `public/.htaccess`.

### Geändert
- Ordner: Die App liegt in `public/` (nur dieser Ordner geht auf den Server), Werkzeuge in `tools/`, Doku in `docs/`.
- Interne Kennungen heißen `pinnwandel` (Peer-ID `pinnwandel-v1-…`). Browser-Daten unter den alten Namen werden einmal umgezogen.
  Räume, die mit einer älteren Version geöffnet wurden, erreichen neue Gäste erst nach Neuladen bei der Moderation.

### Funktionen (Stand dieser Version)
- Retro: Start-Stop-Continue, Was-warum-und-jetzt, TRIZ; Whiteboard, Stapel, Punkten, Actions, Export.
- Schätzen: Planning Poker, Bucket System, WSJF, Reife-Check; Jira-Import; Ergebnis-Liste mit Strich; Export inkl. CSV.
- Netz: PeerJS mitgeliefert, Verbindung in Etappen mit Klartext-Fehlern, Verbindungstest, TURN als Plan B.

[Unveröffentlicht]: https://github.com/Pasley70/Pinnwandel/compare/v0.27.0...HEAD
[0.27.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.26.0...v0.27.0
[0.26.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.25.1...v0.26.0
[0.25.1]: https://github.com/Pasley70/Pinnwandel/compare/v0.25.0...v0.25.1
[0.25.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.24.0...v0.25.0
[0.24.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.23.0...v0.24.0
[0.23.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.22.2...v0.23.0
[0.22.2]: https://github.com/Pasley70/Pinnwandel/compare/v0.22.1...v0.22.2
[0.22.1]: https://github.com/Pasley70/Pinnwandel/compare/v0.22.0...v0.22.1
[0.22.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.21.0...v0.22.0
[0.21.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.20.1...v0.21.0
[0.20.1]: https://github.com/Pasley70/Pinnwandel/compare/v0.20.0...v0.20.1
[0.20.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.19.0...v0.20.0
[0.19.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.15.3...v0.16.0
[0.15.3]: https://github.com/Pasley70/Pinnwandel/compare/v0.15.2...v0.15.3
[0.15.2]: https://github.com/Pasley70/Pinnwandel/compare/v0.15.1...v0.15.2
[0.15.1]: https://github.com/Pasley70/Pinnwandel/compare/v0.15.0...v0.15.1
[0.15.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/Pasley70/Pinnwandel/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/Pasley70/Pinnwandel/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/Pasley70/Pinnwandel/releases/tag/v0.9.0
