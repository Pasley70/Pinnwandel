# Pinnwandel – Handbuch

Retros, Schätzungen und Entscheidungen für 5–15 Leute. Direkt im Browser. Ohne Konto, ohne Server-Speicher.
Eine eigene Instanz einrichten, konfigurieren und ausspielen: [Selbst betreiben](BETRIEB.md).

Der Moderations-Browser ist der Raum. Alle anderen verbinden sich per Peer-to-Peer mit ihm.
Zettel, Namen, Schätzungen und Actions liegen nur in den Browsern der Teilnehmenden.

Ein neuer Raum startet mit **Reflektieren**, also als Retro. In der Lobby wählt die Moderation bis zum Start, was im Raum passiert:

| Rubrik | Worum es geht | Methoden |
|---|---|---|
| **Entdecken** | Probleme verstehen, Lösungen entwickeln | Double Diamond (Beta) · *Discovery Sprint, AI Hackathon folgen* |
| **Ausrichten** | Wert erkennen, Entscheidungen treffen | Wert-Check · Agenten-Übergabe · *Value Stream Identification folgt* |
| **Planen** | Aufwand schätzen, Arbeit priorisieren | Planning Poker · Bucket System · Aufwand-Nutzen-Matrix · WSJF · Reife-Check · User Story Mapping |
| **Reflektieren** | Zurückschauen und besser werden | Start, Stop, Continue · Was, warum, und jetzt? · TRIZ · *Value Stream Mapping folgt* |

Die Auswahl steht unter dem Raumnamen, nur für die Moderation. Was noch folgt, ist gestrichelt und nicht wählbar (`soon` an der Rubrik).
Die Runden heißen weiter „Schätzung“ und „Retro“, auch in Dateinamen (`noun`). Ein Format kann einen eigenen Namen haben, wie „Story Map“.

Überall gilt: Karte wählen, einstellen, starten. Bei der Retro ist „Team wählt selbst“ vorausgewählt. Die Rubriken stehen an einer Stelle: `KINDS` in
`public/js/flows.js`. Welche Methode wohin gehört, sagt `kind` am Eintrag in `METHODS` oder `FORMATS`. Ob eine
Runde auf dem Board läuft oder mit Items am Tisch, hängt an der Methode (`isEst`). Die Rubrik (`flow`) gibt nur den Standard vor.

Der Name steht an einer Stelle: `APP_NAME` in `public/js/config.js`, der Kurzname für interne Kennungen
(Peer-ID, `localStorage`) daneben als `NS`. Browser-Daten unter den früheren Namen (`retromat:…`,
`teamtisch:…`) zieht die App beim ersten Start einmal um.

---

## Starten

Statische Dateien, kein Build. Details: [BETRIEB.md](BETRIEB.md).

```bash
python3 tools/devserver.py
```

Dann `http://localhost:5173` öffnen. ES-Module brauchen `http://`, ein Doppelklick auf `index.html` reicht nicht.

**Nur in diesem Browser** (ohne Netz, mehrere Tabs im selben Browser): `http://localhost:5173/?net=local`
oder das Häkchen unten auf der Startseite. Ein Tab moderiert, weitere Tabs treten bei. Gut zum Testen.

---

## Zum ersten Mal moderieren

Wer moderiert, nimmt die anderen mit, zum Beispiel in einer Videokonferenz. Die Einstiegshilfen richten sich deshalb
nur an die Moderation. Teilnehmende brauchen keine Vorbereitung: Regeln und Hinweise stehen im Raum.

- **„Wie läuft das?“** an jeder Methoden-Karte (Lobby und Vorbereitung): worum es geht, Ablauf mit Zeiten und die Tipps
  für die Moderation, bevor die Wahl fällt. Der Text ist derselbe wie im Regeln-Schritt.
- **Proberaum** („Retro üben“, „Poker üben“, „WSJF üben“ oder „Double Diamond üben“ auf der Startseite, in der Karte „Raum erstellen“): ein Raum mit vier
  erfundenen Leuten, rund fünf Minuten. Titel, Code und Name braucht es nicht. Wer danach „Jetzt mit deinem Team“
  klickt, legt einen echten Raum in der geübten Rubrik an.
  - *Retro:* Start, Stop, Continue – abstimmen lassen, Zettel stapeln, Bühne, Wortmeldung, Punkte, Actions.
  - *Schätzen:* Planning Poker mit drei Beispiel-Items – einmal einig, einmal weit auseinander, einmal nicht reif.
  - *WSJF:* acht Epics aus dem Beispiel-Export, vier Leute aus mehreren Teams. Eine Karte legst du selbst. Am Ende wartet
    das wichtigste Epic auf Vorarbeit eines anderen Teams. Eigene Items gehen auch: Beispiele entfernen, Export laden.
    Das Team schätzt sie mit erfundenen Werten.
  - *Ausrichten:* Wert-Check und Übergabe laufen am selben Tisch wie Planning Poker. Geübt wird deshalb dort.
  - *Entdecken:* ein Double Diamond zur Frage, warum viele die Registrierung abbrechen. Einen Auftrag kopieren, zwei Sätze
    zum Problem stapeln, eine Idee mit dem Problem verknüpfen, ein Testergebnis einschätzen, mit Grund entscheiden.
  - Die Regie führt wie im echten Raum. Dazu kommt ein Satz „Probier mal“, der sich nach dem Stand richtet.
  - Kein Netz, kein Code, niemand kann hinein, und nichts wird gespeichert. Neu laden beginnt von vorn.
  - *Mit eigenem KI-Agenten:* „Meine KI dazuholen“ (in der Lobby) öffnet den Raum fürs Netz
    und zeigt in einem Fenster den fertigen Auftrag mit Link. Nur Agenten kommen damit hinein. Das erfundene Team spielt weiter, chattet
    aber nicht. Sprich den Agenten im Chat an. Mehr unter [Eine KI als Gast](#eine-ki-als-gast).
  - Direkter Link: `?practice=retro`, `?practice=est`, `?practice=wsjf` oder `?practice=dd`.

---

## Retro

### Ablauf

| Phase | Moderation | Teilnehmende |
|---|---|---|
| **Raum** | Titel eingeben, Link kopieren. Den Code (z. B. `K7M-R4T-XH9`) vergibt Pinnwandel, der eigene Name ist optional | Code + Name, „Rein da“ |
| **Lobby** | „Team wählt selbst“: sieht, wer gewählt hat, und deckt auf. Oder sie klickt ein Format an und startet ohne Abstimmung. | Wählen geheim eines von 3 Formaten. Steht das Format fest, sehen sie nur diese Karte. |
| **Regeln** | „Los geht’s“ · sieht zusätzlich Tipps nur für die Moderation | Lesen: Worum geht’s, Spielregeln, Ablauf |
| **Schreiben** | Sieht dasselbe wie die Teilnehmenden, dazu in der Regie, wie viele fertig sind | **Fokus**: eigene Zettel lesbar, fremde nur als Umriss. Bewegung und Tippen der anderen bleiben sichtbar. |
| **Reflexion** | „Bühne starten“: Zettel oder Stapel nacheinander groß zeigen. Der Knopf ist hell, bis die Bühne einmal lief – auch in der eingeklappten Regie. | Alles aufgedeckt, Gleiches stapeln |
| **Punkten** | Sieht Summen live | 3 Punkte, geheim. Summen erst danach. |
| **Actions** | Top-Themen → Action mit Wer & Bis wann | Ebenso |
| **Abschluss** | Retro beenden, Ergebnis sichern | ROTI 1–5, Ergebnis sichern |

Die **Regie** (dunkle Karte unten rechts) sagt der Moderation pro Schritt, was zu tun ist:
höchstens drei Stichworte (beim Schreiben dazu der Fokus-Hinweis), Status („3/5 fertig“), Timer, Weiter. Hell ist immer nur der nächste sinnvolle Griff:
„Weiter“ wird hell, wenn der Schritt erledigt oder die Zeit um ist. Klicken geht auch vorher, außer in Schritten pro
Item (Planning Poker, Reife-Check, Wert-Check, Übergabe): Dort ist „Weiter“ gesperrt, bis alle Items durch sind. „Später“ und
„Nicht bereit“ zählen mit. Wer früher aufhören will, springt am Desktop über den Ablauf in der Kopfzeile. Verdeckt sie etwas, lässt sie sich einklappen oder
oben rechts andocken (Knöpfe oben in der Karte).

### Pausen

Der Fluss geht vor. Eine Pause kommt frühestens nach 45 bis 60 Minuten Arbeit, nur zwischen zwei Abschnitten und nur, wenn
danach noch ein größerer Teil folgt. Sie dauert 10 bis 15 Minuten und steckt in der angegebenen Dauer.

- **Double Diamond:** 15 Minuten zwischen den beiden Diamanten, also nach „Einigen“ und vor „Ideen“. Die Pause ist ein eigener
  Schritt mit Tasse im Ablauf. Alle sehen, bis wann sie geht und was danach kommt. „Weiter“ geht jederzeit, auch sofort.
- **User Story Mapping:** 10 Minuten nach „Durchgehen“ und vor „Schneiden“, ebenfalls als eigener Schritt.
- **Pro Item** (Planning Poker, Reife-Check, Wert-Check, Übergabe): Die Dauer hängt an der Zahl der Items. Nach etwa 50 Minuten
  (Items × Timebox) wird „Zeit für eine Pause“ in der Regie hell, wenn noch mindestens 20 Minuten übrig sind. Bei 3 Minuten pro
  Item ist das ab 24 Items so. Dann steht die Dauer samt Pause schon in der Vorbereitung. „Pause einlegen“ geht immer.
  Danach läuft der Timer weiter, wo er stand.
- **Ohne Pause:** Start, Stop, Continue (44 min), Aufwand-Nutzen-Matrix (31), Bucket System (40), WSJF (53), Was, warum, und jetzt? (55) und TRIZ (65).
  Nach 45 Minuten bliebe dort nur der Schluss, oder die Pause fiele mitten in einen Schritt.

Räume, die vor dieser Version begonnen haben, bleiben im selben Schritt. Die Regeln stehen in `js/breaks.js`.

**Timer-Ton:** In den letzten 5 Sekunden tickt eine Uhr, langsam lauter, dann klingelt es wie bei einer Eieruhr.
Bei der Moderation ist der Ton an, bei den Teilnehmenden aus. So ticken nicht zehn Laptops durcheinander, wenn
das Team zusammensitzt. Der Lautsprecher neben der Zeit schaltet ihn um, bis die Seite neu geladen wird.
Browser spielen Töne erst nach einem Klick im Raum ab. Nach dem Neuladen also einmal irgendwo hinklicken.

### Formate

| | Format | Dauer | Schritte |
|---|---|---|---|
| ●○○ | **Start, Stop, Continue** | ~45 min | Regeln 3 · Sammeln 7 · Reflexion 15 · Punkten 3 · Actions 12 · Abschluss 4 |
| ●●○ | **Was, warum, und jetzt?** | ~60 min | Regeln 3 · Was? 7 · Fakten teilen 6 · Warum? 7 · Bedeutung 8 · Und jetzt? 7 · Punkten 4 · Festhalten 9 · Abschluss 4 |
| ●●● | **TRIZ** | ~70 min | Regeln 6 · Albtraum 10 · Einsortieren 20 · Punkten 4 · Erste Schritte 20 · Abschluss 5 |

- **Start, Stop, Continue:** Was fangen wir an, was lassen wir, was behalten wir? Gut zum Einstieg.
- **Was, warum, und jetzt?** Erst Fakten, dann Bedeutung, dann Taten – strikt nacheinander.
  Für Themen, die tiefer gehen. Nach Terry Borton, bekannt aus den Liberating Structures.
  Die Spalten öffnen sich nacheinander: Was noch nicht dran ist, bleibt abgedunkelt und zu,
  auch beim Besprechen („Fakten teilen“: nur „Was?“, „Bedeutung“: „Was?“ und „Warum?“).
- **TRIZ (Kopfstand-Methode):** Den sicheren Absturz planen, ehrlich prüfen, was davon wir schon tun, damit aufhören.

Texte und Abläufe angelehnt an
[Meine 5 Lieblings-Retrospektiven](https://www.scrum.org/resources/blog/meine-5-lieblings-retrospektiven-und-wie-du-dich-als-scrum-master-verbesserst) (Scrum.org).

Formate sind reine Daten in `public/js/formats.js`: Rubrik (`kind`), Felder, Schritte, Spielregeln, `about` (für alle),
`modTips` (nur Moderation), Regie-Stichworte. Ein neues Format = ein neuer Eintrag.
Hat eine Rubrik nur ein Format, ist es schon gewählt. Was die Moderation festlegt, steht als `pick` im Raumzustand, `null` heißt: Das Team stimmt ab.
Ein Wechsel verwirft abgegebene Stimmen. Vorher fragt die Seite nach.

**Lange Abläufe:** Ab zwölf Schritten zeigt die Kopfzeile nur drei Schritte davor und danach mit Zahl, bei schmalem Fenster einen. Der
Rest sind Punkte, auch sie lassen sich anklicken. Pausen bleiben immer als Tasse sichtbar und teilen die Leiste in Blöcke.

**Zurückspringen:** Über den Ablauf in der Kopfzeile geht es jederzeit zurück. Was schon aufgedeckt war, bleibt für alle
lesbar. Neue Zettel in einem stillen Schritt sind wieder verdeckt, bis er vorbei ist.

### Whiteboard

| Aktion | Maus / Touch | Taste |
|---|---|---|
| Zettel wählen | Anklicken | `Tab`, dann Pfeiltasten |
| Notiz anlegen | Doppelklick ins Feld, „+ Notiz“ – liegt immer obenauf | `N` |
| Bearbeiten | Eigene Notiz anklicken | `Enter` |
| Fertig | Klick daneben | `Enter`, `Esc` |
| Löschen | Notiz überfahren oder antippen, × unten rechts | `Entf` |
| Verschieben | Ziehen – auch neben die Felder | `Umschalt` + Pfeil: ins nächste offene Feld |
| Stapeln | Zettel deutlich über einen anderen ziehen | `S`, Pfeile zum Ziel, `Enter` |
| Punkten | Zettel anklicken, − nimmt zurück | `Enter`, `Entf` nimmt zurück |
| Aus Stapel lösen | Zettel im Stapel überfahren oder Stapel antippen, ↗ unter dem Text | `Tab` zum Knopf |
| Zoomen | Mausrad, Pinch | `+` `−` `0` |
| Ansicht schieben | Leere Fläche ziehen, Shift + Mausrad | |
| Bühne (Moderation) | ‹ › in der Regie | `←` `→`, solange kein Zettel den Fokus hat |

**Tastatur:** `Tab` führt auf das Board und wieder hinaus. Dazwischen ist nur ein Zettel samt seinen Knöpfen an der Reihe.
Sobald ein Zettel den Fokus hat, stehen die passenden Tasten unten am Board. Die Ansicht rückt mit.

**Farbe & Feld:** Das Feld, in dem eine Notiz angelegt wird, bestimmt Farbe und Zugehörigkeit.
Liegt sie später daneben, bleibt beides. Erst ein anderes Feld ändert es.

**Wachsende Felder:** Ragt eine Notiz über den Rand ihres Felds, wächst das Feld mit.
- Breiter: Die Felder rechts (bzw. links) davon rücken samt Notizen und Pfeilen zur Seite.
- Höher: Alle Felder wachsen mit, die Reihe bleibt gleich hoch.
- Notiz über Titel und Frage: Das Feld wächst nach oben, der Kopf bleibt lesbar.
- „+ Notiz“ in einem vollen Feld: Das Feld wird länger.
- Wieder rein- oder zusammengeschoben: Das Feld schrumpft, bis zur Grundgröße.
- Notizen ganz neben den Feldern ändern keine Größe. Sie rücken nur mit, damit kein Feld sie überdeckt.

**Stapel:** Texte stehen untereinander, durch Linien getrennt. „du“ markiert die eigenen.
Ein Stapel zählt als ein Thema: Punkte gelten für den Stapel, die Bühne zeigt alle Texte,
Actions verweisen auf den ganzen Stapel. Beim Schreiben (Fokus) lassen sich nur eigene Zettel stapeln.
An fremde, verdeckte Zettel kommt auch die Moderation erst im nächsten Schritt.

Außerdem: Hand heben (Wortmeldungen in Reihenfolge) und, sobald es losgeht, Reaktionen (👏 😂 💡 ❤️ 🤔).

### Actions mit Beschreibung

Der Titel einer Action fasst 200 Zeichen. „Beschreibung ergänzen“ öffnet darunter ein Feld für bis zu 2000 Zeichen, zum Beispiel für eine
Story mit Akzeptanzkriterien. In der Liste ist sie zugeklappt, im Export steht sie ganz.

**Ändern:** Der Stift an der Action holt sie zurück ins Formular, mit allem: Titel, Beschreibung, Wer, Termin, Bezug. Das kann, wer sie
notiert hat, und die Moderation, solange der Schritt läuft. Ändert die Moderation eine fremde Action, steht „geändert von …“ dabei.
„Abbrechen“ oder `Esc` verwirft die Änderung. Was vorher im Formular stand, kommt zurück.

### Ergebnis sichern

Im Abschluss, für alle im Raum. Alles außer „Für Confluence kopieren“ liegt unter „Weitere Formate“:

| Weg | Wofür |
|---|---|
| **Für Confluence kopieren** | Formatiert in die Zwischenablage. In Confluence einfügen: Überschriften, Actions als Tabelle (Action · Wer · Bis wann · Bezug), Listen bleiben. Klappt genauso in Word, Outlook, Google Docs. In reine Textfelder kommt Markdown. |
| Markdown laden / kopieren | Für Git, Wikis mit Markdown, Notizen |
| HTML-Datei laden | Zum Ablegen oder Weiterschicken, öffnet in jedem Browser |

Inhalt: Actions mit Beschreibung und Bezug, Top-Themen nach Punkten, alle Zettel nach Feld (Stapel als Unterliste), ROTI.
An jedem Zettel steht, von wem er ist. Wer wie gepunktet oder bewertet hat, steht nirgends.

---

## Leute entfernen

Die Moderation klickt in der Leute-Liste oder in der Lobby auf das × neben dem Namen. Das geht in jeder Phase.

- Die Person landet auf der Startseite und liest, dass sie entfernt wurde. Ihr Browser kommt nicht von selbst zurück.
- Ihre Beiträge bleiben mit Namen stehen. Offene Karten, Punkte und Bewertungen des laufenden Schritts zählen nicht mehr.
- Das ist kein Bann: Mit dem Einladungs-Link kann sie neu beitreten. Ohne Konten lässt sich das nicht sicher verhindern.

---

## Chat und Protokoll

Der Knopf mit der Sprechblase oben rechts öffnet die Seitenleiste. Dort liegen Chat und Leute-Liste.

- **Schreiben:** `Enter` sendet, `Shift + Enter` macht eine neue Zeile. Alle im Raum lesen mit, der Name steht dabei.
- **Reagieren:** Das Gesicht neben einer Nachricht öffnet vier Reaktionen: 👍 Stimme ich zu, 👎 Sehe ich anders, 🤔 Bin unsicher, 😂 Finde ich
  lustig. Eine pro Person und Nachricht, ein zweiter Klick nimmt sie zurück. Wer wie reagiert hat, steht mit Namen in der Auswahl.
  Das ist ein Stimmungsbild. Eine KI im Raum liest es mit, reagiert aber selbst nicht. Geheim abgestimmt wird auf dem Board.
- **Klein dazwischen:** neue Notizen, Zettel und Actions, Steckbrief und Wette, ⚑, übernommene Ergebnisse.
- **Springen:** Ein Klick auf den Titel führt zur Stelle. Steht sie nicht auf der aktuellen Ansicht, öffnet sie sich in einem
  Fenster. Den Schritt wechselt der Link nicht, das macht die Moderation.
- **Wann war das?** Jeder Schritt zieht eine Linie mit Uhrzeit. „Jetzt: …“ zeigt das Item oder den Zettel auf der Bühne.
- **Was nicht darin steht:** wer gerade still schreibt, Karten, Punkte und Bewertungen. Gelöschtes verschwindet auch hier.
- **Nachlesen:** Der Chat bleibt beim gespeicherten Raum der Moderation, bis dieser verfällt. Im Export steht er nicht.
- **Grenze:** 400 Einträge. Danach gehen zuerst die ältesten kleinen Zeilen, dann alte Nachrichten.

---

## Eine KI als Gast

Ein KI-Agent mit eigenem Browser kann dem Raum beitreten. Pinnwandel selbst ruft keine KI auf.

- **Dazuholen:** Vor dem Start in der Box „Einladung“ auf „Meine KI dazuholen“ klicken, in jeder Rubrik. Ein Fenster erklärt das Wichtigste, darunter steht der
  Auftrag zum Kopieren. Er enthält einen Link nur für deine KI. Das kann fürs Erste nur die Moderation, mit einer KI. Kommt über
  denselben Link eine neue, löst sie die alte ab. Entfernt die Moderation die KI, gilt der Link nicht mehr.
  Nach dem Start gibt es den Knopf nicht mehr. Der Link von vorher gilt weiter, auch wenn die KI erst später kommt oder kurz weg war.
- **Rolle:** Im Fenster wählst du, aus welcher Sicht deine KI mitdenkt: Co-Moderation (vorausgewählt), Qualität, Business, Anwendersicht oder
  eine eigene mit freiem Namen. Den Namen der Rolle sehen alle: in der Leute-Liste, im Chat beim Beitritt und mit einem Klick auf „KI“.
- **Kontext:** Die Rolle füllt das Textfeld mit einer Vorlage. Pass sie an und ergänze: Worum geht es, wer ist ungefähr dabei, worauf
  soll sie achten? Wechselst du die Rolle, bleibt Ergänztes stehen. Der Text steht im Auftrag und im Raum auf ihrer Regelkarte. Andere im Raum sehen ihn nicht.
  Er bleibt mit dem Raum in deinem Browser gespeichert und wird beim Schließen nach dem Ende gelöscht. Ihre Rechte ändert er nicht.
  Den Rest lernt sie im Raum: Sie fragt nach, du stellst richtig.
- **Vorstellung:** Ihren ersten Satz gibt die KI bei der Anmeldung ein. Pinnwandel stellt ihn beim Start in den Chat, damit alle ihn sehen.
  Kommt sie später, steht er sofort da. Sie muss also nicht wissen, wann es losgeht.
- **Beta:** Das Ganze ist noch nicht ausreichend erprobt. Das steht am Knopf und im Fenster.
- **Nur der normale Link?** Wer damit kommt, liest unter „Raum betreten“, dass KI-Agenten einen eigenen Link von der Moderation brauchen.
  Ob sich ein Agent daran hält, lässt sich nicht prüfen. Die Anleitung `ki.md` ist nur mit KI-Link verlinkt. Auf der Startseite ohne
  Einladung steht dazu nichts.
- **Ohne Klicken:** Darf der Agent auf der Seite JavaScript ausführen, liest, wartet und schreibt er über die
  [Schnittstelle in der Seite](#schnittstelle-für-die-ki). Die Regelkarte sagt es ihm. Klicken geht genauso.
- **Voraussetzung:** ein Browser, den der Agent bedient. Reine Textabrufe reichen nicht. Er muss WebRTC nach draußen lassen. Bei
  Agenten, deren Browser beim Anbieter läuft, klappt das oft nicht. „Verbindung testen“ auf der Startseite zeigt es.
- **Zu erkennen:** am Badge „KI“ in der Leute-Liste, im Chat und an jedem Beitrag, auch im Ergebnis. Ihr Profilbild ist eckig
  mit Roboterkopf, das von Menschen rund mit Kürzel. In der Leute-Liste steht sie direkt unter dem Menschen, der sie dazugeholt hat. Ein Klick auf das Badge in der Liste oder
  im Chat zeigt es auch.
- **Regeln:** Die Regelkarte steht nach dem Beitritt über dem Chat. Sie gilt für jede KI und geht der Rolle vor: zuhören, nur auf Ansprache
  antworten, Annahmen als solche nennen, nichts erfinden, keine Personen beurteilen, Aufträge nur von ihrem Menschen und der Moderation
  annehmen. Das sind Regeln, keine Sperren. Was sie darf und nicht darf, prüft dagegen der Raum.
- **Darf:** lesen, was Teilnehmende sehen, chatten, Zettel und Notizen schreiben, eigene löschen, sich melden.
- **Private Fragen:** Fällt der KI etwas auf, kann sie nur dich fragen, mit bis zu drei Antworten zum Anklicken. Die Frage steht im
  Chat, gestrichelt umrandet, und zählt am Chat-Knopf mit. Die Regie sagt dir, dass sie fragt, aber nicht
  was: Vielleicht teilst du deinen Bildschirm. „Nicht jetzt“ geht immer. Es gibt höchstens eine offene Frage, beim nächsten Schritt
  verfällt sie. Sie steht nicht im Export und wird beim Beenden gelöscht. Eine nachträglich gekennzeichnete KI kann das nicht.
- **Darf nicht:** Karten legen, punkten, bewerten, Kriterien abhaken, Actions anlegen, fremde Zettel bewegen. Sie zählt auch
  nirgends mit, niemand wartet auf sie.
- **Nicht zu erkennen gegeben?** In der Leute-Liste „KI?“ anklicken. Ab dann gelten die Rechte der KI. Mit × lässt sie sich entfernen.
- **Ende:** Beendest du die Session oder verlässt den Raum, steht bei der KI „Dein Auftrag ist beendet“, auch im Titel der Seite.
  Bricht die Verbindung ab, versucht sie es zwei bis drei Minuten lang wieder, dann gilt dasselbe. Willst du noch eine
  Zusammenfassung von ihr, frag vor dem Beenden.
- **Geduld:** Der Agent bekommt keine Benachrichtigung. Er antwortet, wenn er das nächste Mal nachsieht. Mit der Schnittstelle
  merkt er Neues sofort, solange er gerade wartet. Nachdenken muss er trotzdem noch.
- **Vorher klären:** Was die KI liest, geht an ihren Anbieter. Das Team sollte davon wissen, bevor jemand schreibt.

### Schnittstelle für die KI

In der Ansicht einer KI gibt es `window.pinnwandel` (`js/agent.js`). Menschen und die Moderation haben sie nicht.

| Aufruf | Was er tut |
|---|---|
| `pinnwandel.hilfe` | Kurze Anleitung als Text |
| `await pinnwandel.stand()` | Schritt, Leute, Chat, Zettel oder Items. `kann` nennt, was gerade geht. Mit `{ item }` kommt die volle Beschreibung dazu. |
| `await pinnwandel.warte({ seit, sekunden })` | Wartet auf eine Nachricht, einen neuen Schritt, ein neues Item, einen Zettel auf der Bühne oder die Antwort auf die private Frage. Ohne Angabe 15 Sekunden, höchstens 40. |
| `await pinnwandel.tu({ was, … })` | `chat`, `notiz`, `zettel`, `aendern`, `loeschen`, `melden`, `fragen` |

- **`seit`** ist ein Merkzettel aus dem letzten Aufruf. Damit geht nichts verloren, was zwischen zwei Aufrufen passiert.
- **Rückmeldung:** `ok: true` heißt, die Wirkung steht im Raum. Sonst steht unter `grund`, warum nicht. `ende: true` heißt, der Auftrag ist beendet.
- **Rechte:** Sie liest dieselbe Sicht wie die Seite und schickt dieselben Nachrichten wie ein Klick. Der Host prüft wie immer.
- **Karten:** Kennt der Ablauf Kartentypen (Double Diamond), stehen sie unter `schritt.kartentypen`. Ein neuer Zettel nimmt dann auch
  `typ`, `quelle` und `bezug` an. Den Prüfstatus liest die KI, setzen kann sie ihn nicht.
- **Vertrag:** Fremde Agenten verlassen sich auf das Format. Neue Felder sind in Ordnung, alles andere braucht eine neue `VERSION`.

---

## Planen

Sechs Methoden. Fünf davon arbeiten mit Items und haben eigene Module, [User Story Mapping](#user-story-mapping) läuft auf dem Board. Die Module:
Kartentisch (Poker), Eimer-Board (Bucket/Matrix/WSJF), Rangliste (Matrix/WSJF) und Reife-Checkliste (DoR).
Vorbereitung, Items, DoR, Regeln, Ergebnis-Liste und Export gelten für die fünf Methoden mit Items und genauso für die Rubrik [Ausrichten](#ausrichten).

| | Methode | Für | Tempo | Schritte |
|---|---|---|---|---|
| ●○○ | **Planning Poker** | Stories | ≈ 3 min pro Item | Regeln · Schätzen (pro Item) · Abschluss |
| ●●○ | **Bucket System** (oder Magic Estimation) | viele Items | ≈ 20–100 Items/h | Regeln · Anker · Einsortieren · Gegenprüfen · Klären · Abschluss |
| ●●○ | **Aufwand-Nutzen-Matrix** (Value vs. Effort) | Epics, Features | ≈ 20–40 min | Regeln · Nutzen · Aufwand · Matrix · Abschluss |
| ●●● | **WSJF** (Weighted Shortest Job First) | Epics, Features, Enabler | ≈ 45–90 min | Regeln · Nutzen · Zeitkritikalität · Risikoabbau & Chancen · Jobgröße · Rangfolge · Abschluss |
| ●○○ | **Reife-Check** (Definition of Ready) | Stories & Epics | ≈ 3 min pro Item | Regeln · Prüfen (pro Item) · Abschluss |
| ●●○ | **User Story Mapping** | ein Vorhaben | ≈ 95 min | Regeln · Weg · Stories · Durchgehen · Pause · Schneiden · Nächste Schritte · Abschluss |

- **Planning Poker:** Item vorstellen, alle wählen geheim eine Karte, gemeinsam aufdecken.
  Ergebnis: Spanne, Verteilung, Urteil (einig / nah beieinander / auseinander / keine Zahl) und ein
  Vorschlag – nie der Durchschnitt, sondern der häufigste Wert oder der obere Median.
  Unter „Schätzung übernehmen“ ist der Vorschlag schon gewählt (schwarz). Die Moderation kann einen anderen Wert
  anklicken. „Nächster Eintrag“ übernimmt den schwarzen Wert und holt das nächste Item, beim letzten heißt der Knopf
  „Übernehmen“. „Runde wiederholen“ schätzt dasselbe noch einmal.
  Ausreißer (höchste und niedrigste Karte in der Minderheit) sind markiert. Ab Runde 3 erinnert die
  Regie ans Entscheiden. Items lassen sich zurückstellen oder als „nicht bereit“ markieren.
- **Bucket System / Magic Estimation:** Erst legt die Moderation 1–3 Anker – das Team sagt, wohin.
  Dann bekommt jede:r eigene Karten (reihum verteilt); auf jeder Karte steht der Name der Person,
  die sie legt, die eigenen tragen zusätzlich „du“. Danach darf jede:r jede Karte verschieben – still.
  Die Namen verschwinden dann wieder: Ab hier gehört jede Karte allen.
  Wandert eine Karte zweimal, bekommt sie ein ⚑ und kommt im Schritt „Klären“ auf die Bühne;
  dort legt die Moderation fest. Ein ⚑ setzen geht auch von Hand, siehe „Besprechen mit ⚑“.
  Unklares nach „?“, Riesiges nach „∞“.
  Zeichen auf den Karten (mit Legende über dem Board): farbiger Punkt = Reife laut DoR,
  ⚑ = zu besprechen, Notiz-Symbol mit Zahl = Notizen, ⚓ = Anker. Auf der Bühne öffnet ein Knopf
  direkt die Notizen. Wer eine Karte nicht schieben darf, erfährt beim Versuch, warum
  (z. B. „Die Moderation legt die Anker“).
- **Aufwand-Nutzen-Matrix (Value vs. Effort):** Zwei Spalten im Eimer-Board, eine nach der anderen. Danach zeigt ein Bild, was wo liegt.
  Sie passt, wenn eine reine Größe zu wenig und WSJF zu lang ist.
  - **Nutzen:** „Was geht verloren, wenn wir es nicht tun?“ Dringlichkeit steckt damit schon im Nutzen. Das ist Cost of Delay
    in einem Satz.
  - **Aufwand:** relativ zueinander, wie die Jobgröße bei WSJF.
  - **Skala:** fest, XS bis XL. Gerechnet wird mit 1, 2, 3, 5, 8. In jeder Spalte liegt mindestens ein Item auf XS.
    Bei nur drei Stufen lägen zu viele Items gleichauf.
  - **Rang = Nutzen ÷ Aufwand**, bei Gleichstand mehr Nutzen zuerst. Die Zahl im Bild ist der Rang. Fehlt ein Wert, steht das
    Item nur in der Tabelle darunter.
  - **Ecken:** Schnelle Erfolge, Große Vorhaben, Füllarbeit, Zeitfresser. Sie sind nur Beschriftung. Deshalb kann
    Füllarbeit (2 ÷ 1 = 2) vor einem großen Vorhaben (8 ÷ 5 = 1,6) stehen. Die Regie weist darauf hin, umsortieren geht im
    Abschluss.
  - **Nur Ansicht:** Im Bild legt und zieht niemand etwas. Nachjustieren kann die Moderation in der Tabelle, Bild und Rang
    rechnen mit. Ein Klick auf ein Item öffnet die Details. Auf dem Handy stehen im Bild nur die Zahlen.
  - Abhängigkeiten zeigt die Matrix nicht.
- **WSJF:** Das Eimer-Board als Erweiterung des Bucket Systems – eine Spalte pro Runde
  (Nutzen, Zeitkritikalität, Risikoabbau & Chancen, Jobgröße). Zwei Skalen stehen zur Wahl:
  - **Klassisch:** SAFe-Skala 1, 2, 3, 5, 8, 13, 20.
  - **Einfach:** T-Shirt-Größen XS, S, M, L, XL. Gerechnet wird mit 1, 2, 3, 5, 8; die Umrechnung steht bei der Rangliste.
    Bei der Jobgröße ist XL die Grenze: füllt den ganzen Zeitraum (z. B. PI oder Quartal) oder mehr.
    Solche Items später schneiden. Welcher Zeitraum gilt, klärt die Runde zu Beginn im Gespräch.

  Ablauf und Rechnung sind bei beiden gleich.

  **Ablauf in jeder Spalte.** Die Regie führt die Moderation durch vier Punkte. Gesperrt ist nichts, das Team kann
  jederzeit legen und in Absprache verschieben.
  1. Zum Einstieg gern ein bekanntes Item gemeinsam legen.
  2. Still: Jede:r legt die Items, die er oder sie gut kennt.
  3. Was liegen bleibt, liest die Moderation vor. Die Runde legt es gemeinsam.
  4. Karten mit ⚑ besprechen.

  Die Regie warnt, solange in einer Spalte die kleinste Stufe leer ist. Danach die Rangliste:
  WSJF = Cost of Delay ÷ Jobgröße. Der Cost of Delay ist die Summe aus Nutzen, Zeitkritikalität sowie Risikoabbau &
  Chancen. Er wird immer berechnet und lässt sich nicht direkt setzen. Die Moderation kann die vier geschätzten Werte
  dort noch nachjustieren, Cost of Delay und WSJF rechnen mit.

  | Spalte | Nach SAFe | Hohe Stufe heißt |
  |---|---|---|
  | Nutzen | User-Business Value | bringt viel |
  | Zeitkritikalität | Time Criticality | ist dringend (nicht: dauert lange) |
  | Risikoabbau & Chancen | Risk Reduction / Opportunity Enablement | senkt viel Risiko oder macht Neues möglich (nicht: ist riskant) |
  | Jobgröße | Job Size | viel Aufwand |

  **Mehrere Teams:** WSJF schlägt eine Reihenfolge vor. Ob ein Epic mit Zuarbeit anfangen kann, entscheiden alle
  beteiligten Teams. Die Regie hat dafür Fragen in den Schritten Rangfolge und Abschluss. Über dem Strich steht nur, was
  alle mittragen. Wer für welches Team spricht, klärt die Runde zu Beginn. Im Namen ist Platz für Rolle und Team, wer
  mag (höchstens 40 Zeichen). Die Schreibweise ist frei, Pinnwandel leitet daraus nichts ab.
  Dasselbe gilt für Titel: „[Team A] …“ bleibt stehen, wie es aus Jira kommt.
- **Besprechen mit ⚑** (Bucket System, Matrix und WSJF): Karte anklicken, „Besprechen“. Das geht beim Legen und Gegenprüfen.
  - Mehrere können dieselbe Karte markieren. Die Namen stehen im Detail und als Hinweis am ⚑, ab zwei Personen mit Anzahl.
  - Jede:r nimmt nur die eigene Fahne zurück („Hat sich erledigt“).
  - Wer markiert hat, begründet. Das Ergebnis kommt als Notiz ans Item. Dann drückt die Moderation „Besprochen“,
    und alle Fahnen dieser Karte sind weg.
  - Bei Matrix und WSJF bleibt eine offene Fahne in der nächsten Spalte stehen. Im Detail steht dann, aus welcher Spalte sie kommt.
  - Beim Beenden werden die Namen an den Fahnen gelöscht.

  | Im Item-Detail | Wofür |
  |---|---|
  | Beschreibung | Nachlesen, worum es geht. |
  | Reife | Nur bei Zweifeln: Ist das Item klar genug zum Schätzen? |
  | Notizen | Ergebnis einer Besprechung, offene Fragen. |
  | Besprechen (⚑) | Ich sehe es anders oder habe eine Frage. |
- **Reife-Check:** Item für Item gegen die DoR prüfen – je Kriterium erfüllt / fehlt / trifft nicht zu,
  Fehlendes als Notiz.

Reife und Notizen gibt es bei **jeder** Methode: Reiter „Reife“ und „Notizen“ am Item. Bei Übergabe und Wert-Check
kommt ein Reiter dazu: „Steckbrief“ bzw. „Wette“.

### User Story Mapping

Nach Jeff Patton („User Story Mapping“, 2014). Das Team legt den Weg der Nutzer:innen von links nach rechts und hängt die Stories darunter.
So werden Zusammenhänge und Lücken sichtbar. Dann schneidet es waagerecht: Was reicht, damit der ganze Weg einmal funktioniert?

| Schritt | Minuten | Was passiert |
|---|---|---|
| **Regeln** | 5 | Für wen ist das, und was will die Person erreichen? |
| **Weg** | 15 | Gemeinsam die großen Schritte anlegen. Noch keine Zettel. |
| **Stories** | 10 | Still schreiben, eine Story pro Zettel, unter den passenden Schritt. |
| **Durchgehen** | 20 | Schritt für Schritt besprechen, Gleiches stapeln, Lücken füllen. |
| *Pause* | 10 | |
| **Schneiden** | 20 | „Release 1“ entsteht über den Stories. Was hineingehört, zieht das Team nach oben. |
| **Nächste Schritte** | 10 | Offene Fragen, Abhängigkeiten, Zuständige. Die Stories aus dem ersten Release stehen oben. |
| **Abschluss** | 5 | ROTI und Export |

- **Schritte** („+ Schritt“) sind die Spalten. Epics gehören hier nach oben. Höchstens 20.
- **Releases** („+ Release“) sind die Bahnen, das erste liegt oben. Ganz unten bleibt immer „Ohne Release“. Höchstens 7.
- **Ändern** dürfen alle: Schritte in „Weg“, „Durchgehen“ und „Schneiden“, Releases in „Schneiden“. Die Moderation
  darf es auch beim stillen Schreiben. Eine KI im Raum darf es nicht.
- **Verschieben:** Die Pfeile am Schritt tauschen ihn mit dem Nachbarn. Seine Zettel wandern mit.
- **Löschen** geht nur, wenn nichts mehr darunter liegt. So geht kein Zettel verloren.
- Schritte und Releases sind gemeinsame Überschriften und tragen keinen Namen. Die Zettel tragen ihn wie überall.
- Abgestimmt wird nicht. Ob im ersten Release ein Schritt leer bleibt, steht in der Regie, nicht auf dem Board.
- **Export:** die Story Map als Tabelle (Markdown, HTML, Confluence) und die Stories als CSV mit Titel, Typ, Schritt, Release und Beschreibung.
- **Danach schätzen:** Das CSV in einem neuen Raum unter „Planen“ laden. Jede Story wird ein Item.

**Technik:** Der Raum hält nur Namen und Reihenfolge (`grid` mit `cols` und `lanes`). Die Felder rechnet `gridFormat` in `js/grid.js` daraus.
Ein Format bekommt ein Raster mit `grid`, am Schritt steht, was offen ist (`grid`, `lanes`, `split`).

### #NoEstimates

Eine Skala für Planning Poker, die ohne Punkte auskommt. Die Idee: Items klein und ähnlich groß schneiden und mit der
Anzahl planen, die das Team sonst pro Sprint fertig bekommt (Durchsatz). Mehr dazu bei
[it-agile](https://www.it-agile.de/agiles-wissen/agile-entwicklung/was-bedeutet-no-estimates/).

| Karte | Heißt | Dann |
|---|---|---|
| **1** | Passt: klein genug. Faustregel: höchstens ein halber Sprint | übernehmen |
| **∞** | Zu groß | schneiden, Teile als neue Items anlegen |
| **?** | Unklar | klären |

- **Urteil:** Schon eine Karte ∞ neben einer 1 heißt „Uneinig“: Wer ∞ gelegt hat, erzählt zuerst. Bei Gleichstand ist
  ∞ der Vorschlag. Legen alle ∞, heißt es „Zu groß“.
- **Ergebnis:** gezählt statt summiert, auch im Export („7 Items · 5 passen · 2 zu groß“).
- **Strich:** nach so vielen Items setzen, wie sonst pro Sprint fertig werden. Diese Zahl bringt das Team mit,
  Pinnwandel kennt sie nicht. Neue Teams haben sie noch nicht und schätzen besser erst klassisch.
- Regeln, Tipps und Regie-Stichworte wechseln mit der Skala (`texts` in `SCALES`, geholt über `methodFor`).
- Im Bucket System gibt es die Skala nicht. War sie gewählt, gilt dort Fibonacci.

### Vorbereitung (Lobby)

Sobald Items geladen sind, schrumpfen die Methoden-Karten auf eine Zeile. „Ändern“ klappt sie wieder auf, die nächste Wahl klappt sie zu.

Bei Planning Poker und Bucket System stehen die Einstellungen in einer Zeile, „Anpassen“ klappt sie auf.
Die Leiste mit dem Startknopf bleibt unten stehen.

| Einstellung | Werte |
|---|---|
| Skala | Fibonacci (1–89), Fibonacci modifiziert (0, ½, 1 … 100), T-Shirt (XS–XXL), Zweierpotenzen, [#NoEstimates](#noestimates) (nur Planning Poker) |
| Bereich | von–bis innerhalb der Skala, mind. 3 Karten (z. B. Fibonacci 1–21). In der Leiste klicken oder ziehen: außerhalb erweitert, innerhalb rückt das nähere Ende heran, ein Klick auf ein Ende nimmt es weg. Bei #NoEstimates stehen die Karten fest |
| Sonderkarten | ? (unklar), ∞ (zu groß), ☕ (Pause) – einzeln abschaltbar |
| Aufdecken | mit Namen oder anonym (nur Werte, sortiert – keine Zuordnung möglich) |
| Timebox | 2, 3, 5 oder 8 min pro Item |
| Skala (WSJF) | Klassisch (SAFe 1–20) oder Einfach (T-Shirt XS–XL) |
| Moderation schätzt mit | aus (Standard) / an – nur, wer selbst mitbaut |

WSJF hat eigene Skalen (siehe oben), die Matrix eine feste, der Reife-Check nutzt die DoR. Übergabe und Wert-Check haben feste Stufen statt
einer Skala; einstellbar sind Sonderkarten (?, ☕ und ⚠ bzw. ✕), Aufdecken, Timebox und „Moderation stuft mit ein“. Die
Leitplanken der Übergabe hakt die Moderation erst im Schritt „Regeln“ ab, gemeinsam mit dem Team.

### Items laden

- **Jira-Export:** Datei auf die Fläche ziehen oder auswählen.
  - CSV (Komma, Semikolon oder Tab; UTF-8 oder Windows-1252; mehrzeilige Felder)
  - Excel `.xlsx` (wird im Browser entpackt, ohne Bibliothek)
  - Jira-„Excel“ aus Jira Server/Data Center (eigentlich eine HTML-Tabelle)
  - Altes binäres `.xls` geht nicht – dann als CSV exportieren.
  - Zum Ausprobieren: „Beispiel-Export herunterladen (CSV)“ unter der Fläche. Acht erfundene Epics, aufgebaut wie aus
    Jira (`js/sample.js`).
- Spalten werden erkannt (deutsch und englisch): Titel, Key, Typ, Beschreibung, Akzeptanzkriterien,
  Story Points, Status, Priorität, Parent. Die Zuordnung lässt sich in der Vorschau ändern.
  Typen lassen sich filtern (Sub-Tasks sind vorab abgewählt), einzelne Zeilen abwählen.
  Jira-Wiki-Markup wird zu lesbarem Text.
- **Einfügen:** Zeilen aus Jira/Excel (mit Kopfzeile) oder eine Liste, ein Item pro Zeile
  (`ABC-12 Titel`, `ABC-12 ⇥ Titel` oder nur Titel).
- **Von Hand:** „+ Item“, auch noch während der Schätzung.
- Höchstens 150 Items pro Raum. Lange Texte (Beschreibung, AK) gehen nur für das aktuelle
  oder gerade geöffnete Item über die Leitung.

Nichts geht zurück nach Jira. Die Exporte haben aber Key und Titel, falls ihr selbst übertragen wollt.

### Definition of Ready

Die DoR ist ein eigenes Dokument: **`dor.md`** neben `index.html` (Standard-Vorlage: `public/dor.md`).
Markdown-Checkliste mit `## Story` und `## Epic` (Features und Enabler nutzen die Epic-Liste),
„(Pflicht)“ markiert Muss-Kriterien, Text nach „ – “ ist ein Hilfetext. Auch `.txt` und `.json` gehen.

Welche DoR gilt (erste, die vorhanden ist):

1. **Für diesen Raum** hochgeladen
2. **Für neue Räume** gemerkt (Häkchen beim Hochladen, nur in diesem Browser)
3. **Für alle:** `dor.md` auf dem Server – das ist der Weg für Admins
4. Eingebaute Vorlage (gleicher Inhalt wie `dor.md`)

Ansehen und ersetzen kann sie nur die Moderation, in der Vorbereitung jeder Schätz-Methode: unter den Items →
„Ansehen oder ersetzen“. Dort gibt es auch die Vorlage zum Herunterladen und den Weg zurück zur Standard-Vorlage.
Teilnehmende sehen die Kriterien am Item, Reiter „Reife“.

**Vorlage für Agenten:** Im selben Dialog lädt „Vorlage für Agenten“ eine zweite eingebaute DoR für diesen Raum. Sie
fragt, was ein Agent je Item braucht: Absicht und Erfolg, Prüfweg und Umkehrbarkeit (Pflicht), dazu Grenzen, lesbaren
Kontext, Rückfragepunkt, Größe zum Prüfen am Stück und wo Urteil nötig ist. Was für alle Items gilt (Sicherheit,
Prüfungen, Integration, Rechte, Entscheidungen), steht nicht in der DoR, sondern einmal im Repo – das sind die
Leitplanken der Übergabe. „Zurück zu …“ stellt die vorige DoR wieder her. Wer die Vorlage anpassen will: „Als Vorlage
laden (.md)“, ändern, hochladen.

Reifegrad je Item: **Bereit** = alle Pflicht-Kriterien und mind. 80 % erfüllt ·
**Fast bereit** = keine Pflicht offen, mind. 50 % · sonst **Nicht bereit** · „Trifft nicht zu“ zählt nicht mit.
Die Moderation pflegt die Checkliste, alle sehen sie und können Notizen schreiben.

### Regeln (aus Best Practices abgeleitet)

Stehen kurz im Regeln-Schritt jeder Methode, die Moderation bekommt zusätzlich Tipps und pro Schritt Stichworte in der Regie.

**Onboarding**
1. Ziel nennen: Welche Items, wofür (Sprint, Release, PI)?
2. Eine Referenz nennen, die alle kennen („Das war eine 3“). Wir schätzen relativ, nicht in Stunden.
3. Wer baut, schätzt. PO erklärt, schätzt aber nicht. Die Moderation nur, wenn sie mitbaut.
4. Nur reife Items schätzen – sonst erst Reife-Check.

**Durchführung**
1. Erst verstehen, dann schätzen. Fragen vor der ersten Runde.
2. Geheim wählen, gemeinsam aufdecken (Poker) – still sortieren (Bucket/Matrix/WSJF).
3. Ausreißer erklären zuerst, die Leisen zuerst. Nie den Durchschnitt nehmen.
4. Timebox pro Item. Nach 3 Runden: höheren Wert nehmen oder zurückstellen.
5. Matrix und WSJF: eine Spalte nach der anderen, das kleinste Item bekommt die kleinste Stufe.
6. „?“ und „∞“ sind Ergebnisse: klären bzw. schneiden.

**Abschluss**
1. Ergebnis zusammenfassen: geschätzt, zurückgestellt, nicht bereit.
2. Reihenfolge ziehen, Strich setzen: Was nehmen wir uns vor?
3. Offene Fragen: wer klärt was bis wann (als Notiz am Item).
4. Confidence Vote (1–5, anonym): Können wir damit planen?
5. Ergebnis sichern. Jira bleibt unverändert.

### Ergebnis-Liste: sortieren und Strich ziehen

Auf der Abschluss-Seite ist das Ergebnis eine Liste – bei allen Methoden.

- **Reihenfolge:** Startet wie importiert (Backlog-Reihenfolge), bei WSJF nach WSJF-Wert,
  bei der Matrix nach Nutzen ÷ Aufwand.
  Die Moderation zieht Zeilen an ihren Platz (Maus: ganze Zeile, Touch: am Griff ⠿,
  Tastatur: Griff fokussieren, ↑/↓). „Original-Reihenfolge“ bzw. „Nach WSJF“ oder „Nach Nutzen ÷ Aufwand“ setzt zurück.
  Bei WSJF und Matrix steht neben dem Wert der errechnete Rang, wenn die eigene Reihenfolge davon abweicht.
- **Strich:** „Strich ziehen“ legt eine Linie in die Liste. Sie verhält sich wie ein Eintrag:
  Zieht man ein Item darüber, gehört es dazu (wie der Sprint-Bereich im Jira-Backlog).
  Am Strich steht, was darüber liegt, und klein, was darunter liegt:

  | Methode | Am Strich |
  |---|---|
  | Poker, Bucket (Zahlen-Skala) | Anzahl · Σ Story Points |
  | Poker, Bucket (T-Shirt) | nur Anzahl |
  | Poker (#NoEstimates) | Anzahl · wie viele passen – keine Summe |
  | WSJF | Anzahl · Σ Jobgröße (relativ, nur innerhalb dieser Runde vergleichbar) |
  | Aufwand-Nutzen-Matrix | Anzahl · Σ Aufwand (relativ, nur innerhalb dieser Runde vergleichbar) |
  | Reife-Check | Anzahl · davon bereit |
  | Übergabe | Anzahl · davon an Agenten (Stufe 1–4) – keine Summe |
  | Wert-Check | Anzahl · davon belegt (Stufe 2–4) – keine Summe |

  Warnungen darüber: bei #NoEstimates **zu groß** und **offen**, sonst Items **ohne Punkte/Größe** (offen, zurückgestellt, „?“, „∞“) und **nicht bereite** Items,
  bei der Übergabe außerdem **⚠ Einbahnstraße** und **ohne Prüfweg** (Stufe 3 oder 4 ohne Prüfweg im Steckbrief),
  beim Wert-Check **erst lernen** (Stufe 0 oder 1), **✕ Lassen** und **ohne Signal** (eingestuft, aber kein Signal in
  der Wette).
- Alle sehen Reihenfolge und Strich live, ändern kann nur die Moderation.
  Nach dem Beenden ist die Liste fest. Die Exporte übernehmen beides
  (zwei Tabellen „Über dem Strich“ / „Unter dem Strich“, CSV mit Spalten „Rang“ und „Über dem Strich“).

### Ergebnis sichern

Wie bei der Retro – Confluence (Tabelle), Markdown, HTML-Datei – plus **CSV für Excel**
(Semikolon, UTF-8 mit BOM). Inhalt: Rang, ggf. Strich, Schätzung bzw. WSJF-Werte und WSJF-Rang, Status,
Jira-Schätzung, Reife, fehlende DoR-Kriterien, Notizen, Summe und Confidence. Bei der Matrix kommen Nutzen, Aufwand und Rang
dazu, in Confluence, Markdown und HTML auch das Bild als Tabelle mit den Nummern aus dem Ergebnis.

---

## Ausrichten

Schätzen fragt, wie groß etwas ist. Wenn Agenten einen Teil der Arbeit übernehmen, werden andere Fragen knapp:
Lohnt sich das überhaupt? Und wer macht es – wir oder ein Agent? Dafür gibt es die Rubrik **Ausrichten**: die Arbeit
auf das ausrichten, was gebraucht wird, und auf die, die es am besten machen. Sie nutzt denselben Tisch wie Planning
Poker, nur die Karten sind andere: Stufen mit Namen statt Story Points.

| | Methode | Frage | Für | Tempo |
|---|---|---|---|---|
| ●○○ | **Wert-Check** (neu) | Woher wissen wir, dass es gebraucht wird? | Ideen & Epics | ≈ 3 min pro Item |
| ●●○ | **Agenten-Übergabe** (neu) | Was geben wir an Agenten ab? | Stories & Epics | ≈ 4 min pro Item |

Beide laufen in drei Schritten: Regeln · Einstufen (pro Item) · Abschluss. Gut hintereinander: erst der Wert-Check
(Lohnt es sich?), dann die Übergabe (Wer macht es?).

Die Übergabe ist mit Delegation Poker aus Management 3.0 verwandt. Dort klärt ein Team mit sieben Stufen, wie viel
Entscheidung bei wem liegt. Die Übergabe stellt eine ähnliche Frage zwischen Team und Agent, mit fünf eigenen Stufen.

### Agenten-Übergabe: Was geben wir an Agenten ab?

Neu und bewusst anders: Wenn Agenten Code in Stunden schreiben, lohnt es kaum noch, Aufwand zu schätzen. Knapp sind dann
Kontext und die Menschen, die prüfen, entscheiden und verantworten. Die Übergabe fragt deshalb Item für Item:
**Wie viel kann unser Agent hier allein – mit dem, was er heute weiß?** Bereit ist ein Item nie für sich, sondern nur
für einen Empfänger mit seinem Kontext. Darum zwei Teile: Leitplanken für alle Items, ein Steckbrief je Item.

**Leitplanken** (im Schritt „Regeln“, einmal je Sitzung): Stehen diese Dinge dort, wo euer Agent sie liest, etwa in
einer `AGENTS.md` im Repo? Abhaken darf die Moderation, sehen können es alle.

| Leitplanke | Gemeint |
|---|---|
| Sicherheit | Was der Agent nie tut: Zugangsdaten, echte Kundendaten, fremde Systeme. |
| Prüfungen | Tests oder Prüfskripte laufen automatisch. Er kann sich selbst prüfen. |
| Integration | Der Weg ins Produkt ist klar: Branch, Review, wer übernimmt. |
| Rechte | Was er allein darf: committen, deployen, löschen? |
| Entscheidungen | Konventionen und Geschmack stehen aufgeschrieben. |

Fehlt eine, ist Aufschreiben die erste Aufgabe – nicht Abgeben. Bis dahin schlägt die Übergabe höchstens Stufe 2 vor.

**Einstufen** wie beim Planning Poker: Absicht verstehen, geheim eine Karte wählen, gemeinsam aufdecken, Ausreißer
erzählen zuerst. Die Karten sind Stufen:

| Karte | Stufe | Bedeutet |
|---|---|---|
| 0 | Selbst | Wir machen es selbst. Hier zählen Urteil, Beziehung oder Verantwortung. |
| 1 | Vorschlag | Der Agent entwirft. Wir entscheiden und bauen. |
| 2 | Prüfen | Der Agent baut. Wir prüfen alles, bevor es live geht. |
| 3 | Stichprobe | Der Agent baut, die Prüfungen laufen automatisch. Wir schauen in Stichproben. |
| 4 | Abgeben | Der Agent macht es allein. Wir erfahren davon und können zurückdrehen. |
| ⚠ | Einbahnstraße | Lässt sich nicht zurückdrehen. Dann höchstens Stufe 2. |

Dazu „?“ (Absicht unklar oder Kontext fehlt) und „☕“ (Pause), beide abschaltbar, ebenso „⚠“. Für Ausreißer gibt es vier
Fragen: Lässt es sich zurückdrehen? Billig prüfbar? Steht der Kontext dort, wo der Agent liest? Braucht es Urteil oder
Geschmack?

**Steckbrief** (Reiter am Item, nur bei der Übergabe): das, was einer klassischen Story für einen Agenten fehlt. Vier
Felder, je höchstens 280 Zeichen, füllen dürfen alle. Am Feld steht, wer zuletzt geschrieben hat, in der Übergabe-Liste nicht. Gespeichert wird beim Verlassen des
Felds oder mit Enter.

| Feld | Frage |
|---|---|
| Ziel | Was soll sich ändern? Woran merken wir es? |
| Grenzen | Was bleibt unangetastet? |
| Prüfweg | Wer oder was prüft das Ergebnis? |
| Frag, wenn … | Wann soll er stoppen statt raten? |

- **Vorschlag:** der häufigste Wert, sonst der *untere* Median – im Zweifel die vorsichtigere Stufe. Beim Planning
  Poker ist es umgekehrt (oberer Median), denn dort ist der höhere Wert der vorsichtige.
- **Deckel:** höchstens Stufe 2, solange ⚠ liegt, Leitplanken fehlen oder das Item keinen Prüfweg hat. Wäre ohne
  Deckel mehr herausgekommen, heißt die Auswertung „Gedeckelt“ statt „Einig“ und sagt, was fehlt. Übernehmen lässt sich trotzdem jede Stufe; die Chips über
  dem Deckel sind gestrichelt. Das Team entscheidet.
- **⚠ Einbahnstraße:** Liegt ein „⚠“ auf dem Tisch, heißt die Auswertung „Einbahnstraße?“ statt „Einig“. Wer ⚠
  gespielt hat, erzählt zuerst. Wird übernommen, während ein ⚠ liegt, trägt das Item das Zeichen ⚠ im Ergebnis. Wer
  nach dem Gespräch umkehrbar sagt, wiederholt die Runde.
- **Kontext fehlt** heißt bei der Übergabe, was sonst „Nicht bereit“ heißt: Das Item kommt zurück, wenn der Kontext
  nachgeliefert ist.
- **Übernehmen** geht nur mit einer Stufe, nicht mit einer Sonderkarte. Nach Runde 3 erinnert die Regie: vorsichtigere
  Stufe nehmen oder Kontext nachliefern.
- **Am Strich** („Das können wir verantworten“) steht keine Summe, sondern wie viele Items an Agenten gehen, dazu ⚠
  und „ohne Prüfweg“. Eine Summe aus Gewichten täuschte Genauigkeit vor und übersähe den größten Aufwand: Kontext
  nachliefern.
- **Abschluss:** Verteilung nach Stufen, Stand der Leitplanken, Confidence Vote „Trauen wir uns diese Übergabe zu?“
  und zusätzlich die **Übergabe-Liste** (Markdown), geschrieben für den Agenten als Leser: „Gilt für alle“ mit den
  Leitplanken (vorhanden oder fehlt noch), die Stufen, dann je Item Stufe, Steckbrief, ⚠ und Notizen. Gibt es einen
  Strich, stehen nur die Items darüber bei den Stufen, der Rest unter „Später“. Am Ende steht „Nachjustieren“ fürs
  Team. Die übrigen Exporte zeigen die Stufe mit Namen („2 · Prüfen“), die CSV den Steckbrief in eigenen Spalten.
- **Nachjustieren** in der Retro, nach ein paar Wochen: Wo haben wir zu viel abgegeben, wo zu wenig? Was mussten wir
  zweimal erklären? Jede Antwort wird eine Zeile in den Leitplanken. Ein eigenes Retro-Format gibt es dafür bewusst
  nicht – die Fragen passen in jede Retro.

Prototyp: Die Leitplanken sind abgehakte Aussagen, Pinnwandel prüft das Repo nicht. Einen eigenen Proberaum gibt es
für die Übergabe nicht; der automatische Durchlauf (`tools/durchlauf.mjs`) spielt sie trotzdem durch.

### Wert-Check: Woher wissen wir, dass es gebraucht wird?

Wenn Bauen billig wird, wird eine andere Frage teuer: Lohnt es sich überhaupt? Der Wert-Check schätzt nicht die Größe,
sondern den Beleg. Er trennt, was Nutzer:innen sagen, von dem, was sie tun. Ein Wunsch ist ein Anfang, kein Beweis.

**Einstufen** wie beim Planning Poker. Die Karten sind Belegstufen, aus jeder folgt ein nächster Schritt:

| Karte | Stufe | Bedeutet | Nächster Schritt |
|---|---|---|---|
| 0 | Vermutung | Wir glauben, dass es hilft. Gesehen hat es niemand. | Lernen |
| 1 | Gewünscht | Jemand hat danach gefragt. Ob es das Problem löst, wissen wir nicht. | Lernen |
| 2 | Beobachtet | Wir haben das Problem bei echten Nutzer:innen gesehen. | Probieren |
| 3 | Erprobt | Ein kleiner Versuch mit echten Nutzer:innen hat es bestätigt. | Bauen |
| 4 | Gemessen | Zahlen aus echter Nutzung zeigen den Wert. | Bauen |
| ✕ | Lassen | Würden wir heute nicht anfangen. | Lassen |

- **Lernen:** erst herausfinden, ob es gebraucht wird – zuschauen, nachfragen, eine Attrappe zeigen.
- **Probieren:** klein bauen, echten Nutzer:innen geben, das Signal messen.
- **Bauen:** Der Bedarf ist belegt. Bauen und weiter messen.

Dazu „?“ (unklar, wessen Problem das ist) und „☕“ (Pause), beide abschaltbar, ebenso „✕“.

**Wette** (Reiter am Item, nur beim Wert-Check): vier Felder, je höchstens 280 Zeichen, füllen dürfen alle. Am Feld steht, wer zuletzt geschrieben hat.

| Feld | Frage |
|---|---|
| Für wen | Wer hat das Problem? Wo haben wir es gesehen? |
| Signal | Woran merken wir, dass es wirkt? Eine Zahl oder eine Beobachtung. |
| Kleinster Versuch | Was lernen wir in ein paar Tagen, bevor wir groß bauen? |
| Nachschauen | Wann und wo? Zum Beispiel im Review in vier Wochen. |

- **Vorschlag:** der häufigste Wert, sonst der *untere* Median wie bei der Übergabe. Im Zweifel gilt der schwächere
  Beleg. Wer mehr gesehen hat, erzählt es – dann neu wählen.
- **✕ Lassen:** Liegt ein ✕ auf dem Tisch, heißt die Auswertung „Lassen?“ statt „Einig“. Wer ✕ gespielt hat, erzählt
  zuerst. Übernehmen lässt sich auch ✕: Nicht zu bauen ist ein Ergebnis.
- **Bedarf unklar** heißt beim Wert-Check, was sonst „Nicht bereit“ heißt.
- **Am Strich** („Darauf setzen wir jetzt“) steht, wie viele Items belegt sind (Stufe 2–4), dazu „erst lernen“,
  „✕ Lassen“ und „ohne Signal“.
- **Abschluss:** Verteilung nach nächstem Schritt, Confidence Vote „Setzen wir auf die richtigen Dinge?“. Markdown und
  Confluence enthalten zusätzlich **Wetten zum Nachschauen**: je Item Stufe, nächster Schritt und Wette, gedacht fürs
  nächste Review. Gelassene Items stehen dort nicht. Die CSV hat „Nächster Schritt“ und die Wette in eigenen Spalten.
- **Nachschauen** im Review: Hat sich das Signal gezeigt? Wenn nicht: lernen, ändern oder lassen. Pinnwandel misst
  nichts selbst. Die Zahlen kommen aus euren eigenen Quellen.

Die Stufen lehnen sich an Evidence-Based Management (Scrum.org) an: Wert zeigt sich an Ergebnissen bei Kund:innen,
nicht an gelieferten Features. Und an eine alte Regel aus der Nutzungsforschung: Schau, was Leute tun, nicht nur, was
sie sagen.

### Was nicht dazukommt

Pinnwandel bleibt klein: kostenlos, ohne Konto, ohne eigene KI, Peer-to-Peer, selbst zu betreiben. Für die Rubrik
Ausrichten heißt das:

- **Keine Messwerte und Dashboards**, keine Anbindung an Analyse-Werkzeuge. Signale stehen als Text in der Wette,
  gemessen wird woanders.
- **Keine KI**, die Items schneidet, Stufen vorschlägt oder Wetten formuliert. Das Gespräch ist der Wert.
- **Kein eigenes Kickoff-Modul** zum Schneiden von Epics, solange die Nutzung keinen Anlass gibt. Bis dahin geht es mit
  dem, was da ist: Epic laden, im Wert-Check einstufen, den kleinsten Versuch als neues Item anlegen („+ Item“).

---

## Entdecken

Planen und Ausrichten brauchen Items. Entdecken kommt davor: Welches Problem lösen wir überhaupt? Die Rubrik läuft auf
demselben Board wie die Retro, mit Zetteln, Stapeln, Bühne und Punkten.

### Double Diamond

Zweimal öffnen, zweimal verdichten. Am Kopf jeder Spalte stehen beide Diamanten, gefüllt ist die Hälfte, um die es dort geht: links öffnen, rechts verdichten. Der erste Diamant klärt das Problem, der zweite die Lösung. Rund zweieinviertel Stunden, davon 15 Minuten Pause.

| Schritt | min | Offene Felder | Was passiert |
|---|---|---|---|
| Regeln | 5 | – | Thema, Zielgruppe, Regeln |
| Entdecken | 10 | Entdecken | Still: Beobachtungen, Fragen, Vermutungen |
| Sichten | 15 | Entdecken | Bühne, stapeln, Lücken als Frage notieren |
| Problem | 7 | Definieren | Still: Jede:r schreibt einen Satz zum Problem |
| Einigen | 15 | Entdecken, Definieren | Aus vielen Sätzen wird einer, ohne Abstimmung |
| Pause | 15 | – | Zwischen den beiden Diamanten |
| Ideen | 10 | Entwickeln | Still: mehrere Ideen |
| Ausarbeiten | 15 | Entwickeln | Vorstellen, zusammenlegen, weiterdenken |
| Überprüfen | 15 | Entwickeln, Überprüfen | Befunde und Zweifel zu den Ideen |
| Punkten | 4 | Entwickeln | 3 Punkte, nur auf Ideen |
| Entscheiden | 12 | – | Bauen, weiter testen oder verwerfen, mit Grund, Name und Termin |
| Abschluss | 5 | – | ROTI, Ergebnis sichern |

- **Start:** Es gibt nur ein Format, also wählt das Team nichts. Die Moderation startet, wenn alle da sind.
- **Kein Wasserfall:** Neue Erkenntnis? Zurückspringen. Alle Zettel bleiben. Schon vergebene Punkte bleiben auch, jede:r kann
  sie im Schritt „Punkten“ zurücknehmen und neu setzen.
- **Punkte entscheiden nicht.** Sie zeigen eine Tendenz unter den Ideen. Ob ein Befund stimmt, klärt keine Abstimmung.
- **Entscheidungen** sind technisch Actions mit eigenen Wörtern (`acts` am Format), auch im Export.
- **Unterbrechen:** Für Interviews oder Prototypen den Raum schließen und später weitermachen, höchstens 7 Tage
  (siehe [Gespeicherte Räume](#gespeicherte-räume)).
- **Danach schätzen:** Dafür einen neuen Raum öffnen. Ein Raum läuft mit einer Methode.

### Karten: Was wissen wir, was vermuten wir?

Ein Zettel kann sagen, was er ist. Das Symbol am Zettel öffnet seine Karte. Alles darin ist freiwillig.

- **Typ:** Beobachtung, Frage, Hypothese, Evidenz, Problem, Idee oder Prototyp. Neue Zettel in „Definieren“ beginnen als Problem, in
  „Entwickeln“ als Idee. Der Typ hängt am Zettel, nicht am Feld: Verschieben ändert ihn nicht.
- **Quelle:** freier Text, bis 200 Zeichen. Steht eine Webadresse darin, lässt sie sich öffnen.
- **Bezüge:** bis zu fünf andere Zettel, die schon alle lesen können. Sie entstehen auf dem Board (siehe [Anknüpfen](#anknüpfen-von-links-nach-rechts)), im Karten-Fenster lassen sie sich nachlesen und lösen. Sie überstehen Stapeln und Verschieben. Wird ein Zettel gelöscht, verschwindet der Bezug.
- **Prüfstatus:** nur an Hypothese und Evidenz: offen, gestützt, widerlegt, unklar. Beim Besprechen setzt ihn jeder Mensch im Raum, mit
  Namen. Eine KI kann das nicht. Ändern sich Text, Typ oder Quelle, ist die Karte wieder offen.
- Typ, Quelle und Bezüge ändert, wer den Zettel geschrieben hat, oder die Moderation. Beim stillen Schreiben sind sie verdeckt wie der Text.
- Im Ergebnis stehen die Angaben unter dem Zettel.

### Anknüpfen: von links nach rechts

Die Felder bauen aufeinander auf. Aus Beobachtungen wird ein Problem, aus dem Problem eine Idee. So bleibt sichtbar, worauf sich etwas stützt.

- **Herausziehen:** Fahr über eine Karte. Gibt es rechts davon ein offenes Feld, erscheint unten rechts ein Loch mit „+“. Klick darauf und zieh eine neue
  Karte heraus, in ein offenes Feld weiter rechts. Woanders losgelassen, verschwindet sie wieder.
- **Verknüpfen:** Bis auf eine vorhandene Karte weiter rechts ziehen. Das kann, wer diese geschrieben hat, oder die Moderation.
- **Nur tippen:** Ein Klick auf das Loch ohne Ziehen legt die Karte gleich ins aktive Feld. Am Handy erst die Karte antippen, dann das Loch.
- **Trennen:** Fahr über den Endpunkt links an der späteren Karte. Er wird zum „×“, ein Klick trennt, „Rückgängig“ steht kurz in der Meldung. Am Handy erst die
  Karte antippen. Es gelten dieselben Rechte wie beim Verknüpfen, bei einem Stapel für alle Zettel, die an der Linie hängen.
- **Linien** führen vom Loch zur linken Kante der späteren Karte. Sie laufen unter den Karten durch. Ist eine Karte markiert, liegen ihre Linien
  farbig obenauf. Im Stapel gelten sie für den ganzen Stapel.
- **Frei schreiben** geht immer. Ab dem zweiten Feld steht dann „ohne Bezug“ an der Karte, und die Regie nennt beim Besprechen die Zahl. Hat eine
  Karte im Stapel einen Bezug, gilt er für den ganzen Stapel. Verknüpfen, stehen lassen oder verwerfen entscheidet das Team.
- **Schloss:** Blasse Felder sind nicht dran und darum fest, auch für die Moderation: nichts dazu, nichts weg, nichts verschieben oder ändern. Lesen,
  herausziehen und beim Besprechen den Prüfstatus setzen geht. In offenen Feldern lässt sich alles bearbeiten, auch links. Ein Sprung über den Ablauf öffnet ein Feld wieder.

### Auftrag: Arbeit nach draußen und zurück

Recherche, Interviews oder ein Prototyp passieren außerhalb des Raums, von Menschen oder mit einer eigenen KI. „Auftrag“ in der Leiste
unten hilft beim Übergeben, solange ihr besprecht. Pinnwandel verschickt nichts und ruft keine KI auf.

- **Vergeben:** Art wählen (Recherche, Bauen, Testen, Stories), Ziel schreiben, Karten anhaken, kopieren. Problem und offene Fragen sind
  vorausgewählt. Die Vorschau zeigt genau den Text, der in der Zwischenablage landet.
- **Ohne Namen:** Der Text enthält weder die Namen an den Karten noch Raum-Code oder Titel. Was jemand in eine Karte getippt hat, steht darin.
  Vor dem Kopieren lesen.
- **Zurückbringen:** Antwort einfügen und prüfen lassen. Jedes Ergebnis lässt sich einzeln abwählen. Erst „Übernehmen“ macht Karten daraus.
- **Herkunft:** Die Karten tragen den Namen der Person, die sie übernimmt. „Mit KI entstanden“ ist vorausgewählt und lässt sich
  abschalten. Das ist eine Angabe, kein Nachweis. Alle Ergebnisse kommen offen an, den Prüfstatus setzt das Team.
- **Hinweise:** wenn Evidenz keine Quelle hat, ein Bezug fehlt oder sich eine Karte seit dem Auftrag geändert hat. Dasselbe Ergebnis geht nur einmal.
- **Der Raum merkt sich** Art, Ziel, Person und welche Karten dabei waren, höchstens 50 Aufträge. Die Leitplanken und den fertigen Text merkt er sich nicht.

**Format der Rückgabe** (steht auch in jedem Auftrag), höchstens 12 Ergebnisse:

```json
{
  "schemaVersion": 1,
  "briefId": "Auftrags-ID aus dem Text",
  "findings": [
    { "resultId": "ergebnis-1", "type": "evidence", "text": "…", "source": "…", "refs": ["ID einer Karte"] }
  ]
}
```

`type` ist `observation`, `question`, `hypothesis`, `evidence`, `problem`, `idea` oder `prototype`. Text um den Block herum stört nicht.

**Technik:** `cards` und `orders` am Format schalten Karten und Aufträge frei, `derive` das Herausziehen, die Linien und das Schloss (`activeZone` und `isFrozen` in `formats.js`), `type` an einem Feld ist der Anfangstyp. Prüfungen stehen in
`cards.js` und `briefing.js`, der Host prüft jede Karte noch einmal. Die Retro-Formate haben beides nicht.

---

## Gestaltung

- Warmes Papier, dunkle Tinte, ein Akzent (Orange). Felder in gedeckten Tönen.
- Viel Raum, große Schrift, kurze Sätze. Etwas Humor („Hätte eine Mail sein können“).
- **Jede Stimme zählt gleich:** Alle schreiben zugleich und verdeckt. Wahl und Karten sind geheim bis zum Aufdecken, Punkte
  und Bewertungen immer.
- **Beiträge haben einen Absender:** An Zetteln, Notizen und Actions steht ein Name, sobald sie sichtbar sind. So sind
  Rückfragen möglich. Räume aus der Zeit davor bleiben anonym.
- **Fokus statt Ablenkung:** Beim Schreiben sieht man, *dass* andere schreiben, nicht *was*.
- Leichte Animationen, respektiert `prefers-reduced-motion`.
- Über dem Board steht nur die Aufgabe, und nur für Teilnehmende. Die Moderation hat die Regie.
- Schrittwechsel ohne Overlay: Die Leiste oben rückt weiter, die Aufgabe gleitet herein
  und bekommt kurz einen Akzent-Ring. Text liegt nie über dem Board.

---

## Architektur

```
            ┌───────────── Moderations-Browser ─────────────┐
            │  Host (js/host.js)                            │
            │  · einziger Zustand des Raums                 │
            │  · prüft jede Aktion (Rechte, Schritt, Budget)│
            │  · projiziert pro Person eine eigene Sicht    │
            └───────┬──────────────┬──────────────┬─────────┘
                WebRTC         WebRTC         WebRTC
                    │              │              │
               Teilnehmer     Teilnehmer     Teilnehmer
```

- **Stern-Topologie, Host entscheidet.** Clients schicken Absichten (`note:add`, `dot` …),
  der Host antwortet mit dem neuen Zustand. Optimistische UI mit Sequenznummern.
- **Projektion = Privatsphäre.** Jede Person bekommt nur, was sie sehen darf:
  keine Namen und keine fremden Texte im Fokus, keine fremden Stimmen oder Karten vor dem Aufdecken,
  beim anonymen Aufdecken nur sortierte Werte ohne Personen.
  Was nicht ankommt, kann auch niemand in den DevTools finden.
- **Live-Signale** (Cursor, Ziehen, Tippen, Reaktionen) laufen flüchtig über den Host.
  Im Fokus anonymisiert: Der Host würfelt je Person und Schritt einen Decknamen, er steht nirgends im Raum.
- **Kleine Updates (`js/patch.js`).** Nach jedem Verbinden bekommt ein Gast seine ganze Sicht (`state`), danach nur den Unterschied
  zur vorigen (`patch`). Der Host merkt sich dafür je Verbindung, was er zuletzt geschickt hat. Beide zählen mit (`n`): Fehlt dem Gast
  etwas, holt er sich mit `full` einmal alles. Ein Gast sagt beim Beitritt, dass er Unterschiede versteht. Ältere Tabs bekommen
  weiter den ganzen Stand. Listen vergleicht `patch.js` nach `id` oder `pid`. Eine neue Liste ohne Kennungen geht bei jeder Änderung ganz hinaus.
- **Verbindungslücken (`js/outbox.js`).** Ein Gast hält jede Nachricht fest, bis der Host ihre Nummer quittiert (`ack`). Nach dem
  Wiederverbinden schickt er den Rest in derselben Reihenfolge nach. Der Host kennt je Person und Zählung (`sid`) die letzte Nummer
  und übergeht, was er schon hat. Diese Quittungen stehen mit im gespeicherten Raum, bis er versiegelt wird. Geschriebenes geht immer nach, alles andere nur,
  wenn Schritt, Item und Schätzrunde noch dieselben sind. Neue Nachricht mit Text? Dann gehört sie in `WRITTEN`.
  Der Ausgang liegt nur im Arbeitsspeicher: Lädt der Gast während der Lücke neu, ist er weg. Der Browser fragt vorher nach.
- **Versionsabgleich (`js/stand.js`).** Ein Tab behält den Stand, mit dem er geladen wurde. Beim Beitritt nennen beide Seiten ihren
  (`v` in `join` und `welcome`, aus `build.version` der `config.json`). Sind sie verschieden, liest jede Seite die `config.json` neu
  und weiß dann, ob ihr eigener Tab alt ist. Es bleibt bei einem Hinweis, ohne Sperre. Fehlt `v` ganz, ist die Seite älter als der
  Abgleich. Ohne `config.json` oder ohne Git beim Bauen ist der Stand unbekannt, dann gibt es keinen Hinweis.
- **Prüfung an der Leitung (`js/safe.js`).** Host und Gast säubern jede Nachricht aus dem Netz, bevor sie jemand benutzt.
  Freier Text darf nur in bekannten Feldern stehen (Liste `TEXT`), die Oberfläche maskiert ihn mit `esc()`. Alles andere
  verliert Zeichen, aus denen HTML oder CSS wird. Ein neues Feld mit freiem Text gehört in die Liste, der Durchlauf prüft das.
- **Timer** läuft im Host, Clients gleichen die Uhr ab.
- **Wiederaufnahme:** Der Host speichert den Raum im `localStorage` der Moderation (`js/rooms.js`).
  Neu laden → Raum ist wieder da, Teilnehmende verbinden sich automatisch neu. Details: [Gespeicherte Räume](#gespeicherte-räume).
- **Proberaum:** ein normaler Host ohne Netz und ohne Speichern. Für den eigenen Agenten hängt `admit()` auf Klick einen
  Transport nach außen dazu und lässt nur Beitritte als KI durch. Das erfundene Team (`js/practice.js`) schickt dieselben
  Nachrichten wie echte Gäste, der Host prüft sie genauso. Ändert sich ein Ablauf von Start, Stop, Continue,
  Planning Poker oder WSJF, gehört das Drehbuch dort mit angepasst.
- **KI-Link:** Wer einen bekommt, steht in `AI_INVITERS` (`js/host.js`), fürs Erste nur die Moderation. Auf Wunsch (`agent`) bekommt eine Person einen zufälligen Schlüssel (`ticket`), den nur sie sieht. Er steht als `ki=` im
  Link. Wer damit beitritt, bekommt die Rolle `ai` und einen Verweis auf diese Person (`from`). Ohne gültigen Schlüssel lehnt der Host ab (`ticket`).
  Der Link gilt nur, solange diese Person verbunden ist. Ist sie länger als `AI_GRACE` weg, entfernt `sweep()` ihre KI.
  Wird sie entfernt oder als KI gekennzeichnet, geht ihre KI sofort mit.
- **Raum-Kennung:** Jeder Raum hat neben dem Code eine zufällige Kennung (`rid`). Gäste schicken sie beim Wiederverbinden mit.
  Läuft unter dem Code inzwischen ein anderer Raum, lehnt der Host ab – niemand landet unbemerkt in einer fremden Gruppe.

### Netz

- [PeerJS](https://peerjs.com) 1.5.4, nur bei Bedarf geladen, aus der mitgelieferten Kopie
  `js/vendor/peerjs.min.js`. Fremde Quellen gibt es nicht.
- Signalisierung über den öffentlichen PeerJS-Server `0.peerjs.com`. Er vermittelt nur den Verbindungsaufbau.
  Inhalte laufen direkt, per WebRTC verschlüsselt (DTLS).
- STUN: Google und Cloudflare. TURN ist **optional** und wird je Umgebung in `config/<umgebung>.json`
  eingetragen (Metered oder Cloudflare, siehe [BETRIEB.md](BETRIEB.md#turn-optional)). Ohne TURN läuft alles wie
  gewohnt, nur Gäste hinter strengen Firewalls kommen dann nicht in den Raum.
- **TURN nur als Plan B:** Erst wird es direkt versucht, nur mit STUN. Klappt das nicht, holt der Gast
  die TURN-Zugangsdaten (fest eingetragen oder über `turnCredentialsUrl`) und wählt über den Umweg neu. Die TURN-Liste schickt er der
  Moderation mit, die den Umweg nur für diese eine Verbindung dazunimmt. Ihr Browser übernimmt dabei nur
  `turn:`/`turns:`-Adressen mit Namen und üblichen Ports (53, 80, 443, 3478, 5349) oder genau die aus
  der eigenen `config.json`. Wer einmal den Umweg brauchte, nimmt ihn beim Wiederverbinden im selben Tab gleich mit.
  So erfährt der TURN-Anbieter nur von Gästen, die ihn brauchen.
- Peer-ID der Moderation: `pinnwandel-v1-<code>`.
- „Nur in diesem Browser“ nutzt `BroadcastChannel` statt WebRTC.
- Beitreten in Etappen mit eigener Frist: Bibliothek (10 s je Quelle) → Vermittlung (12 s) →
  Raum finden (10 s) → direkte Leitung (20 s; mit Plan B 10 s) → Plan B über TURN (25 s, nur wenn
  eingerichtet und nötig) → Platz nehmen (8 s). Hakt es, steht da, wo und warum.

### Verbindung im Firmennetz

**Anlass:** In einer Runde kamen 3 von 6 Leuten nicht in den Raum – mit demselben Firmen-Laptop wie
die anderen drei. Die Ladeanzeige blieb einfach stehen.

**Befund (Dezember 2026):**

1. **Kein Umweg-Server (TURN).** WebRTC verbindet die Browser direkt. Klappt das nicht – typisch bei
   Firmen-Firewalls, VPN, Proxy, gesperrtem UDP oder im selben Büronetz ohne mDNS –, braucht es einen
   TURN-Server, der den Verkehr umleitet. PeerJS bringt dafür ab Werk `eu-0.turn.peerjs.com` und
   `us-0.turn.peerjs.com` mit (Port 3478). **Beide Namen lösen im DNS nicht mehr auf** (geprüft über
   1.1.1.1 und 8.8.8.8). Wer keinen direkten Weg bekommt, hatte also gar keinen Ausweg. Das erklärt
   gut, warum es bei manchen klappt und bei anderen nicht: Es hängt am Netz, in dem jemand gerade sitzt,
   nicht am Gerät. Je nach Studie brauchen etwa 10–20 % aller WebRTC-Verbindungen TURN, in Firmennetzen mehr.
2. **Stilles Warten.** Das Laden der Bibliothek hatte keine Frist (ein Proxy, der die Anfrage festhält,
   ließ die Anzeige ewig stehen). Fehler waren allgemein („Verbindung klappt nicht“), ohne Ursache.
3. **Abhängigkeit von Dritten:** CDN (unpkg/jsDelivr) und PeerJS-Cloud können von Firmen-Proxys gesperrt sein.
   Das CDN ist inzwischen raus: PeerJS liegt in `js/vendor/` und kommt vom eigenen Server.

**Was jetzt passiert:**

- Beim Beitreten sieht man die Etappen mit Häkchen und Sekunden. Scheitert eine, steht dort die
  Ursache in Klartext mit Tipps (anderes Netz/Hotspot, VPN an/aus, anderer Browser) und den Knöpfen
  „Nochmal versuchen“, „Verbindung testen“, „Zurück“. Abbrechen geht jederzeit.
- Unterschieden werden: Bibliothek lädt nicht · Vermittlung gesperrt · Raum nicht gefunden ·
  Raum antwortet nicht (Moderations-Tab eingefroren) · **keine direkte Leitung** (TURN nicht eingerichtet,
  nicht erreichbar oder auch gescheitert) · WebRTC abgeschaltet.
- Ist TURN eingetragen, kommt nach der direkten Leitung der Schritt „Plan B: über den Umweg-Server“.
  Er läuft nur, wenn der direkte Weg nach 10 s nicht steht, sonst wird er übersprungen.
- **Die Moderation sieht es auch:** „Ben kommt nicht in den Raum“ mit Tipps – sie weiß damit, wer draußen wartet.
  Scheitert nur der direkte Versuch und läuft Plan B noch, bleibt sie ungestört.
- **Verbindungstest** (Startseite, „Klappt es nicht? Verbindung testen“, und in jeder Fehlermeldung):
  prüft WebRTC, Bibliothek, Vermittlung, STUN und TURN, sagt, was das heißt, und lässt sich als Text kopieren –
  zum Weitergeben an die Moderation oder die IT.
- Im Raum: Reißt die Verbindung ab, sagt das Banner, ob der Raum weg ist oder die Leitung blockiert,
  und bietet nach 20 s „Jetzt versuchen“ und den Verbindungstest an.
- **Wiederverbinden ist gedrosselt**, damit vergessene Tabs die Vermittlung nicht fluten (sie sperrt
  sonst die ganze IP-Adresse, siehe „Grenzen“): Gäste versuchen es nach 1, 2, 4, 8, 16, 32 s, dann
  etwa jede Minute (leicht gestreut), und hören nach 30 Minuten auf. Das Banner sagt, wann der nächste
  Versuch kommt. „Jetzt versuchen“, Netz wieder da oder Tab wieder vorne verbinden sofort. Die Moderation
  meldet sich nach einem Abriss bei der Vermittlung mit wachsendem Abstand neu an (2 s bis 30 s).

**Was ihr tun solltet – nach Wirkung sortiert:**

1. **TURN-Server eintragen** (optional, je Umgebung in `config/<umgebung>.json`, siehe
   [BETRIEB.md](BETRIEB.md#turn-optional)). Bewährt: Metered mit festen Zugangsdaten, Ports 80/443 inkl.
   `turns:` über TLS. Im Metered-Dashboard das Limit fest lassen (keine Überziehung): Die Zugangsdaten sind
   im Browser lesbar, schlimmstenfalls geht das Kontingent aus. Andere Wege:
   - **Eigener coturn** auf einem Firmen- oder Cloud-Server. Volle Kontrolle, IT kann ihn freigeben.
   - **Metered Open Relay:** kostenlos bis 20 GB im Monat, Ports 80/443 inkl. TLS, Konto mit API-Schlüssel.
     Passt zu `turnCredentialsUrl` (der Schlüssel liefert immer dieselben Zugangsdaten, keine wechselnden).
   - **Cloudflare TURN:** TLS auf 443, 1.000 GB im Monat frei. Der Worker in `cloudflare/worker.js` erzeugt
     kurzlebige Zugangsdaten und gibt sie über `turnCredentialsUrl` aus. Der Schlüssel bleibt dort.
   Pinnwandel braucht wenig: Es fließen nur kleine Textnachrichten, kein Video. Und nur Gäste ohne
   direkten Weg laufen darüber (Plan B, siehe „Netz“).
2. ~~PeerJS selbst ausliefern~~ – erledigt: `public/js/vendor/peerjs.min.js` (1.5.4, Prüfsumme in
   `public/js/vendor/README.md`), ohne fremde Ersatzquelle.
3. **Eigener PeerJS-Server** (`npx peerjs --port 9000`, Eintrag `peerServer` in `config/<umgebung>.json`), wenn die IT
   `0.peerjs.com` sperrt oder ihr unabhängig sein wollt.

**Bibliothek wechseln?** Nein. PeerJS ist die verbreitetste Bibliothek für WebRTC-Datenkanäle und
macht ihren Teil zuverlässig. Alternativen wie simple-peer oder Trystero nutzen dieselbe Technik und
hätten dasselbe Problem ohne TURN. Was fehlte, war Infrastruktur (TURN), nicht Code.
Die eine wirklich andere Bauweise wäre ein Relay über WebSocket (alle Nachrichten über einen eigenen
Server, Port 443): kommt durch jede Firewall, braucht aber einen Server und gibt „Inhalte laufen
direkt zwischen den Browsern“ auf – siehe Ausblick.

### Dateien

```
public/                Alles, was auf den Webserver kommt (Dokument-Wurzel)
  index.html
  .htaccess            Apache: HTTPS, Sicherheits-Header, Caching
  ki.md                Anleitung für KI-Agenten: KI-Link, Rolle, Ende
  dor.md               Definition of Ready (Standard-Vorlage, vom Admin anpassbar)
  impressum.html       Vorlage, gefüllt aus "operator" in config/<umgebung>.json
  datenschutz.html     Vorlage, passt sich der Konfiguration an (Vermittlung, STUN, TURN)
  css/app.css          Gestaltung
  js/app.js            Start, Routing, Raum betreten/verlassen
  js/config.js         Name, Standardwerte, liest config.json (Umgebung, STUN/TURN, PeerJS-Server)
  js/host.js           Zustand, Regeln, Projektion (Retro + gemeinsamer Rahmen)
  js/host-est.js       Schätzen: Aktionen, Kartenverteilung, Projektion
  js/cards.js          Karten mit Bedeutung: Typen, Prüfstatus, Quelle, Bezüge
  js/briefing.js       Auftrag als Text, Rückgabe prüfen. Rechnet nur, kein Netz
  js/log.js            Chat und Protokoll: Einträge, Obergrenze, Sicht einer Person
  js/parts.js          Große Nachrichten in Teilen verschicken (PeerJS-Grenze 16.300 Bytes)
  js/airoles.js        Rollen für eine KI: Vorlagen beim Dazuholen
  js/agent.js          Schnittstelle für eine KI im Raum: window.pinnwandel (Stand, Warten, Handeln)
  js/rooms.js          Gespeicherte Räume: sichern, Frist, löschen, Ergebnis ohne Zuordnung der Stimmen
  js/patch.js          Unterschied zwischen zwei Ständen bilden und anwenden
  js/outbox.js         Ausgang eines Gasts: merken, nachschicken, was zu spät kam
  js/stand.js          Versionsabgleich zwischen Moderation und Gast
  js/safe.js           Prüfung jeder Nachricht aus dem Netz, bei Host und Gast
  js/session.js        Verbindung aus Sicht eines Clients, gespeichertes Ergebnis
  js/practice.js       Proberaum: erfundenes Team, Drehbuch und „Probier mal“
  js/sample.js         Beispiel-Export im Jira-Format, für Download und „WSJF üben“
  js/net.js            PeerJS + „Nur in diesem Browser“, Etappen und Fristen beim Verbinden, STUN/TURN
  js/formats.js        Formate für das Board (Retro, Double Diamond, User Story Mapping), Felder, Icons, Illustrationen
  js/grid.js           Raster: Schritte und Releases, die das Team selbst anlegt (User Story Mapping)
  js/estimate.js       Schätz-Methoden, Skalen, Poker-Auswertung, Spalten und Rangfolge (WSJF, Matrix)
  js/breaks.js         Pausen: Schritt, Plan pro Item, alte Räume umrechnen
  js/flows.js          Rubriken (KINDS), Formate und Methoden unter einem Dach
  js/dor.js            DoR lesen (MD/TXT/JSON), Reifegrad berechnen, Vorlage für Agenten
  js/importer.js       Jira-Import: CSV, XLSX, Jira-„Excel“, Einfügen, Spalten erkennen
  js/layout.js         Wachsende Felder: Größen, Verschiebung, Umrechnung Grundraster ↔ Board
  js/export.js         Ergebnis vom Board (Retro, Entdecken, Story Map) als Markdown, HTML (Confluence), HTML-Datei, Stories als CSV
  js/export-est.js     Schätz-Ergebnis als Markdown, HTML, HTML-Datei, CSV
  js/ui/*.js           Startseite, Lobby, Board, Actions, Abschluss, Raum-Rahmen
  js/ui/boardkeys.js   Tastatur auf dem Board: welcher Zettel ist dran, welche Taste heißt was
  js/ui/gridheads.js   Köpfe am Raster: anlegen, benennen, schieben, löschen
  js/ui/cards.js       Karten-Fenster und Auftrag-Fenster auf dem Board
  js/ui/pause.js       Pause: Uhrzeit und was danach kommt
  js/ui/chat.js        Chat in der Seitenleiste, Sprung zur Stelle
  js/ui/agentui.js     „Meine KI dazuholen“: Knopf, Fenster mit Erklärung, Auftrag
  js/ui/about.js       „Wie läuft das?“: Methode ansehen, bevor sie gewählt ist
  js/ui/prep.js        Schätzen: Vorbereitung (Methode, Einstellungen, Import, DoR)
  js/ui/range.js       Bereich einer Skala wählen (klicken oder ziehen)
  js/ui/poker.js       Planning Poker, Reife-Check, Übergabe und Wert-Check
  js/ui/bucket.js      Eimer-Board (Bucket System, Spalten von Matrix und WSJF)
  js/ui/rank.js        Rangliste für WSJF und Matrix, Spalten aus `dims` der Methode
  js/ui/matrix.js      Matrix als Bild über der Rangliste (`view: 'matrix'` am Schritt)
  js/ui/erules.js      Regeln vor dem Schätzen
  js/ui/eclose.js      Abschluss mit Confidence Vote und Export
  js/ui/estparts.js    Gemeinsame Teile: Item-Detail, Reife, Notizen, Steckbrief, Leitplanken, Dialoge
  js/ui/netui.js       Verbinden: Etappen, Fehler mit Tipps, Verbindungstest
  js/ui/sound.js       Timer-Ton: Ticken und Klingeln, im Browser erzeugt (Web Audio)
  js/vendor/           PeerJS 1.5.4, Herkunft, Prüfsumme und Lizenztexte
config/                Umgebungen: example.json im Repo, dev/test/prod.json und deploy.env nur lokal
tools/                 devserver.py, deploy.sh, check.py, durchlauf.mjs (Proberaum-Test), legal.py (Impressum/Datenschutz), Git-Hook
docs/                  Handbuch und Betrieb
```

---

## Gespeicherte Räume

Auf der Startseite stehen unter „Deine Räume“ alle Räume, die in diesem Browser moderiert wurden. Teilnehmende sehen dort
nichts: Bei ihnen liegen nur Name, Kennung und ein Schlüssel zum Wiederverbinden, keine Inhalte.

| | Offener Raum (Pause) | Beendeter Raum |
|---|---|---|
| **Kachel** | „Weiter moderieren“ | „Ergebnis ansehen“ |
| **Was passiert** | Raum öffnet sich mit demselben Code, Schritt, Zetteln und Stimmen. Der Timer steht, die Restzeit bleibt. | Nur die Ergebnis-Seite mit Export. Kein Netz, niemand kann hinein. |
| **Teilnehmende** | Verbinden sich 30 Minuten lang von selbst neu, danach beim Zurückkehren in den Tab oder per Knopf. | Sehen das Ergebnis, bis sie ihren Tab schließen. |
| **Wer hat was geschrieben?** | Steht im Browser der Moderation. | Bleibt mit Namen, auch der Chat. Wer wie gepunktet oder bewertet hat, wird beim Schließen entfernt. |

- **Beenden ist erst mit dem Schließen endgültig.** Solange der Raum offen ist, geht „Doch weitermachen“.
  Neu laden zählt als Schließen.
- **Frist:** 7 Tage nach der letzten Änderung. Anschauen verlängert nicht. Gelöscht wird, sobald Pinnwandel danach
  in diesem Browser geöffnet wird. Die Kachel zeigt die Restzeit.
- **Anzahl:** Die Kachel zeigt, wie viele Teilnehmende dabei waren, ohne die Moderation. Ist noch niemand beigetreten,
  steht dort nichts.
- **Löschen:** × an der Kachel. Ist der Raum gerade in einem anderen Tab offen, erst dort schließen.
- **Einladungs-Code:** gilt, solange der Raum offen ist. Pinnwandel vergibt ihn zufällig, neun Zeichen in drei Gruppen, ohne
  leicht verwechselbare wie 0 und O. Beim Eintippen sind Groß- und Kleinschreibung und Striche egal. Eine Liste vergebener Codes gibt es
  nicht: Lehnt die Vermittlung einen doppelten ab, nimmt Pinnwandel den nächsten.
- **Speicher voll oder gesperrt:** Die Moderation sieht ein Banner. Dann den Tab offen lassen und das Ergebnis exportieren.

---

## Selbst betreiben

Hosting, Umgebungen, TURN, Ausspielen, Sicherheits-Header und Datenschutz für eine eigene Instanz: [BETRIEB.md](BETRIEB.md).

---

## Grenzen

- **Der Raum lebt im Moderations-Browser.** Tab zu = Raum pausiert. Neu laden setzt fort. Ein anderer Browser oder
  Rechner kennt ihn nicht. Im privaten Fenster, oder wenn der Browser beim Beenden alles löscht, ist er danach weg.
- **Zugang nur über den Code.** Wer den Code kennt, kommt rein, solange der Raum offen und nicht beendet ist.
  Gewürfelte Codes nehmen, nicht posten.
- **Verdeckt heißt nicht verschlüsselt.** Beim stillen Schreiben zeigt Pinnwandel auch der Moderation keine fremden Texte und
  beim Schätzen keine Karten. Ihr Browser hält aber den ganzen Raum: Wer dort die Entwicklerwerkzeuge öffnet, kann sie finden.
- Schätzen: höchstens 150 Items pro Raum. Altes binäres `.xls` wird nicht gelesen.
- Kein Rückspielen nach Jira (gewollt).
- **TURN ist optional.** Ohne TURN, oder wenn das Kontingent des Anbieters aufgebraucht ist, scheitern
  Gäste in strengen Firmennetzen – Pinnwandel sagt dann, woran es liegt. Netze, die nur freigegebene
  Adressen durchlassen, brauchen eine Freigabe für den TURN-Server (bei Metered `standard.relay.metered.ca`, bei Cloudflare `turn.cloudflare.com`).
- Echtes Netz (PeerJS) bisher mit mehreren Tabs auf einem Rechner getestet, nicht über getrennte Netze.
  Ein blockiertes Netz wurde nachgestellt (nur TURN erlaubt, keiner eingetragen). Plan B wurde mit
  einem nachgestellten Umweg geprüft (Ablauf, Fristen, Anzeige). Der Metered-Server antwortet im
  Verbindungstest über UDP, TCP und TLS. Eine echte Sitzung lief über ihn: Gast mit gesperrtem
  Direktweg, nach 10,6 s im Raum über `standard.relay.metered.ca:80`, 36 ms Laufzeit, Abstimmung kam an.
  Noch nicht getestet: getrennte Netze und ein echtes Firmennetz.
- **Die PeerJS-Cloud (`0.peerjs.com`) begrenzt Verbindungen je IP-Adresse.** Nach vielen Testverbindungen
  lehnte sie mit „429 Too Many Requests“ ab, für rund eine Stunde. In Firmen teilen sich oft viele Leute
  eine öffentliche IP. Pinnwandel drosselt deshalb sein Wiederverbinden. Ganz unabhängig macht davon
  nur ein eigener PeerJS-Server (siehe [BETRIEB.md](BETRIEB.md)).
- Mobil nutzbar, aber für Laptops gedacht.

---

## Ausblick

Vorgemerkt (Ergebnis-Liste):

- **Umrechnungs-Tabelle** für abstrakte Schätzungen – entweder T-Shirt → Story Points (z. B. S = 3, M = 5)
  oder → Dauer in Sprints, nach einer Vor-Definition des Teams (ähnlich der DoR: als Datei vom Admin
  oder im Raum). Dann zeigt der Strich auch bei T-Shirt eine Summe bzw. „≈ 2 Sprints“.
- **Kapazität** als Zielwert (z. B. Velocity 30 SP): Der Strich warnt, wenn darüber mehr liegt,
  und kann sich auf Wunsch selbst an die Grenze setzen.
- **Retro-Abschluss (optionales Modul):** Actions per Ziehen ordnen und ein Strich
  „Das schaffen wir diesen Sprint“. Lohnt erst bei mehr als 3 Actions – die Regel bleibt „höchstens 3“,
  deshalb nicht standardmäßig.

Vorgemerkt (Modular): Methoden ein- und ausschalten, eigene Methoden. Stand Dezember 2026, Aufwand grob in
Personentagen (PT).

- **Ausblenden per `config.json`** (1–2,5 PT), z. B. `"hide": { "kinds": [], "formats": [], "methods": ["value"] }`.
  Gefiltert wird nur das Angebot: Lobby, Vorbereitung, Proberaum. `METHODS`, `FORMATS` und `KINDS` bleiben, damit
  gespeicherte Räume, Ergebnisse und Exporte heil bleiben. Ein gespeicherter Raum mit ausgeblendeter Methode fällt in
  die Lobby zurück, wie heute bei einem gestrichenen Format. Der Host lehnt Start, Abstimmung und Rubrikwechsel dafür
  ab. Offen: Ausschluss-Liste (Neues erscheint nach einem Update von selbst) oder Liste der erlaubten Einträge.
- **Eigene Varianten als Daten, ohne Code** (6–10 PT, in Teilen ab 1 PT): eigene Skalen, Retro-Formate und
  Einstufungs-Methoden aus der Konfiguration oder aus einer Datei in `config/public/`. Vorher nötig:
  - ein Prüfer für fremde Daten: kein SVG oder HTML, Töne und Icons nur aus festen Listen, eigene IDs mit Präfix;
  - eine Kopie der Definition im Raumzustand, damit später kommende Gäste und Archive sie kennen.
  Nur mit Anlass aus der Nutzung.
- **Plugins mit eigenem Code** (16–25 PT, dazu ein Aufschlag auf jede spätere Arbeit an Methoden): bewusst nicht.
  Gut die Hälfte wäre Umbau, weil die Sonderlogik von WSJF, Übergabe und Wert-Check über rund zehn Dateien verteilt
  ist. Projektion, geheime Stimmen und „kein Tracking“ lassen sich für fremden Code nicht durchsetzen.

Kleine Vorarbeiten, die sich auch allein lohnen:

- Versionsabgleich bei `join` und `welcome`. Wird mitten in einer Sitzung ausgespielt, passen Moderation und Gäste
  heute unbemerkt nicht zusammen (0,5 PT).
- Zugriffe auf `METHODS[…]`, `FORMATS[…]` und `FLOWS[…]` (rund 70 in 21 Dateien) nach und nach über eine
  Nachschlage-Funktion führen (1 PT). Das ist das Fundament für Ausblenden und eigene Varianten.
- Durchlauf für Bucket, Reife-Check, wwj und triz (2 PT). Ohne dieses Netz ist jeder Umbau blind.
- Die Standardwerte `mid = 'handover'` in `estimate.js` (`hasCheck`, `briefCount`, `needsCheck`) entfernen.

Vorgemerkt (Methoden):

- **Aufwand-Nutzen-Matrix: Story Points statt Aufwand schätzen.** Bringt der Import Story Points mit, könnte die Spalte Aufwand
  entfallen. Bewusst noch nicht gebaut: Die Schritte einer Methode stehen fest, und Werte wie 13 passen nicht auf fünf
  Stufen. Nur mit Anlass aus der Nutzung.
- **Value Stream Identification** (in „Ausrichten“ als „folgt“ zu sehen). Welche Wertströme haben wir, für wen, und wer
  arbeitet daran mit? Das klärt, woran sich Teams ausrichten. Aufwand noch nicht geschätzt.
- **Value Stream Mapping** (in „Reflektieren“ als „folgt“ zu sehen). Wie läuft Arbeit heute von der Idee bis zur
  Nutzung, und wo liegt sie herum? Das Team schaut auf den eigenen Ablauf und leitet Verbesserungen ab.
  - Die Schritte von links nach rechts gibt es schon: `grid.js` aus dem User Story Mapping.
  - Vorher nötig: Zeiten je Schritt (Arbeit und Warten) und ihre Summe. Aufwand noch nicht geschätzt.

Vorgemerkt (Methoden filtern):

- **Eine Methode in mehreren Rubriken**, die Reiter oben werden zum Filter über alle Methoden, dazu „Alle“. Erster echter
  Fall wäre die Story Map (Planen und Entdecken).
- Vorher nötig: `kind` an der Methode wird eine Liste. Ablaufart, Name der Runde und die Auswahl bei „Team wählt selbst“
  hängen dann nicht mehr an der Rubrik. Für die Ablaufart ist das seit dem User Story Mapping so.
- Zwischenschritt: Dieselbe Karte steht in zwei Reitern. Den Filter erst bauen, wenn man in den Reitern suchen muss.

Vorgemerkt (Methoden verketten):

- **Von Raum zu Raum:** Das Ergebnis einer Methode wird zum Anfang der nächsten. Beispiel: Raum A sammelt Stories mit User
  Story Mapping, Raum B schätzt sie mit Planning Poker.
- **Ohne neue Mechanik:** Stories in Raum A exportieren, in Raum B importieren. Die Vorbereitung nimmt heute schon CSV und
  eine eingefügte Liste, ein Item pro Zeile. Die Story Map exportiert ihre Stories dafür als CSV.
- **Als Idee, mit Mechanik:** Die Kette merkt sich, woher etwas kommt. An der Story stünde dann, aus welchem Raum und
  welchem Schritt sie stammt und was dort besprochen wurde. So entsteht mit der Zeit ein Kontext. Offen ist, wo er
  liegt: Räume verfallen nach 7 Tagen, und es gibt keinen Server. Naheliegend ist eine Datei, die das Team selbst behält.
- Ein Raum läuft weiter mit einer Methode.

Vorgemerkt (Verbindung):

- **WebSocket-Relay als Rückfallebene:** Scheitert WebRTC, laufen die Nachrichten über einen eigenen
  kleinen Server (Port 443). Optional mit Ende-zu-Ende-Verschlüsselung (Schlüssel im Einladungs-Link),
  damit der Server keine Inhalte lesen kann.
- PeerJS auf 1.5.5 heben, nachdem die Änderungen geprüft sind.

Sonst:

- Jira-API (JQL) direkt statt Export-Datei – braucht Token und CORS-Freigabe, daher bewusst nicht drin.
- Poker: Item-übergreifende Referenzleiste („Das war eine 3“) aus bereits geschätzten Items.
- Mehr Retro-Formate (Ecocycle, Perfection Game, 4L), Stapel benennen,
  Raum als Datei sichern und wieder öffnen.
