# AGENTS.md

Für Coding-Agenten und für Menschen, die neu dazukommen. Hier steht, was für **jede** Änderung an Pinnwandel gilt –
das, was die Übergabe in Pinnwandel „Leitplanken“ nennt. Was nur für eine Aufgabe gilt, steht in der Aufgabe.

Fehlt dir etwas: frag, statt zu raten. Musste ein Mensch etwas zweimal erklären, gehört es als Zeile hierher.

## Worum es geht

Pinnwandel ist ein Werkzeug für Retros, Schätzungen und das gemeinsame Entdecken von Problemen im Team: kostenlos, ohne Konto, ohne KI im Produkt,
datensparsam, leicht selbst zu betreiben. Es bleibt bewusst klein. Eine neue Funktion braucht einen Anlass aus der
Nutzung, nicht nur eine gute Idee.

## Leitplanken

### Sicherheit

- Keine Zugangsdaten ins Repo. `config/*` bleibt lokal, im Repo liegen nur `config/example.json` und
  `config/deploy.example.env`.
- Nie eine `config.json` in `public/` anlegen. Sie entsteht beim Ausspielen.
- Keine echten Namen, Adressen oder Kundendaten in Beispielen und Tests. Platzhalter wie `example.org`.
- Nachrichten aus dem Netz gehen durch `public/js/safe.js`. Ein neues Feld mit freiem Text gehört dort in `TEXT` und in der
  Oberfläche durch `esc()`. Kennungen in HTML auch maskieren. Einträge nach fremder Kennung mit `own()` holen.
- Keine fremden Quellen in der Sicherheitsrichtlinie (`index.html`), auch kein CDN.
- Fremder Code nur nach `public/js/vendor/`: Prüfsumme ins README dort, Lizenz nach `LICENSES.txt` und
  `THIRD_PARTY_NOTICES.md`.

### Prüfungen

- `python3 tools/check.py` – Zugangsdaten, Importe, JavaScript-Syntax, Prüfsumme von PeerJS, alte Namen, Durchlauf.
  Muss grün sein.
- `node tools/durchlauf.mjs` – spielt Retro, Planning Poker, Aufwand-Nutzen-Matrix, WSJF und Übergabe im Proberaum, dazu einen Double Diamond mit Karten und Aufträgen, User Story Mapping und die Pausen, ohne Browser durch (Node ab 20).
  Neue Abläufe bekommen hier einen Lauf.
- Was im Browser sichtbar ist, im Browser ansehen: Desktop und 375 px breit.
- Safari prüft ein Mensch im echten Safari. Ein grüner Lauf in einer anderen WebKit-Umgebung beweist dort nichts.

### Integration

- Arbeit auf einem eigenen Branch, nie direkt auf `main`.
- Commits nach Thema bündeln, nicht einer pro Kleinigkeit. Neues kommt ins `CHANGELOG.md` unter „Unveröffentlicht“.
- Doku im selben Zug: `docs/HANDBUCH.md` (Bedienung, Architektur), `docs/BETRIEB.md` (Selbst betreiben), `README.md`.

### Rechte

- Committen, pushen, mergen und ausspielen nur, wenn ein Mensch darum bittet.
- Nichts löschen, was du nicht selbst angelegt hast, ohne zu fragen.

### Entscheidungen

Getroffen und begründet. Wer eine davon ändern will, fragt vorher.

| Entscheidung | Warum |
|---|---|
| Zettel, Notizen und Actions tragen den Namen der Person, auch im Export. Beim stillen Schreiben noch nicht. | Wer etwas Konkretes sagt, bekommt Rückfragen und Feedback. Wer das nicht möchte, schreibt nichts. |
| Räume, die noch mit anonymen Zetteln angelegt wurden, bleiben anonym (`names` fehlt im Raumzustand). | Dort wurde unter einem anderen Versprechen geschrieben. |
| Was einmal aufgedeckt war, bleibt offen, auch wenn die Moderation in einen stillen Schritt zurückspringt. Nur Neues ist dort verdeckt. | Gelesen ist gelesen. Zurückspringen gehört zur Arbeit. |
| Die Methodenwahl läuft in jeder Rubrik gleich: Karte wählen, einstellen, starten, alles auf der Seite. Bei der Retro ist „Team wählt selbst“ eine Karte und vorausgewählt. | Eine Seite, ein Muster. Einstellungen und Items brauchen mehr Zeit als die Wahl, ein Popup würde sie verdecken. |
| Rubriken in dieser Reihenfolge: Entdecken, Ausrichten, Planen, Reflektieren. Geplantes steht gestrichelt mit „folgt“ dabei, ohne Funktion. Die Runden heißen weiter „Schätzung“ und „Retro“. | Die Reihenfolge folgt der Arbeit: vom Problem bis zum Rückblick. |
| Beim stillen Schreiben sieht die Moderation dasselbe wie das Team: eigene Texte, fremde Zettel nur als Umriss. Fremde verdeckte Zettel kann sie dort weder ändern noch löschen. | Sie nimmt die Perspektive der Teilnehmenden ein. So ist der Schritt vom Schreiben zum Besprechen auch für Neue in der Rolle klar. |
| Double Diamond: Auf das Problem einigt sich das Team ohne Abstimmung. Gepunktet wird einmal, am Ende, nur auf Ideen. | Eine Mehrheit macht einen Befund nicht wahr. |
| Kartentypen, Quelle, Bezüge und Prüfstatus sind freiwillig. Der Typ hängt am Zettel, nie am Feld. | Ein Zettel soll schnell geschrieben sein. Verschieben ändert nicht, was etwas ist. |
| Double Diamond: Verknüpfte Karten zieht man am Loch unten rechts heraus, nach rechts in ein offenes Feld. Linien zeigen die Bezüge. Ein Bezug ist nie Pflicht, sein Fehlen steht als „ohne Bezug“ an der Karte. | Der Fokus bleibt sichtbar. Eine Pflicht brächte Alibi-Bezüge und bremst das stille Schreiben. |
| Double Diamond: Blasse Felder tragen ein Schloss und sind fest, auch für die Moderation. Offene Felder bleiben ganz bearbeitbar. Ein Sprung im Ablauf öffnet ein Feld. Das ist eine Ausnahme von „keine Sperren“. | Was blass ist, ist nicht dran. So ändert sich dort nichts aus Versehen. |
| Den Prüfstatus setzt beim Besprechen jeder Mensch, mit Namen, nie eine KI. Neuer Text, Typ oder neue Quelle setzt ihn zurück. | Wer etwas einschätzt, ist ansprechbar. Die Einschätzung galt für die alte Fassung. |
| Ein Auftrag nach draußen enthält keine Namen, keinen Raum-Code und keinen Titel. Das ist die Ausnahme von „Namen auch im Export“. | Der Text geht oft an fremde Dienste. |
| Pinnwandel verschickt Aufträge nicht. Menschen kopieren hinaus und fügen ein. Zurück kommt alles offen und erst nach einem Klick, „mit KI entstanden“ ist vorausgewählt. | Keine KI im Produkt. Wer etwas hereinholt, hat es gelesen und steht mit Namen daran. |
| Punkte, ROTI und Confidence Vote bleiben geheim. | Das sind Stimmen, keine Beiträge. |
| Eine KI im Raum hat eine eigene Rolle (`ai`) und ist überall gekennzeichnet. Sie chattet, schreibt Notizen und meldet sich, sonst nichts. | Alle wissen, wer spricht. Entscheiden tun Menschen. |
| Eine KI kommt über den persönlichen KI-Link eines Menschen dazu, eine pro Person. Fürs Erste hat ihn nur die Moderation. Der Weg für Teilnehmende ist fertig und bleibt im Code (`AI_INVITERS` in `host.js`). Das Badge „KI“ zeigt auf Klick, von wem. In der Leute-Liste steht sie unter ihrem Menschen, ihr Profilbild ist eckig. Bei der Anmeldung gibt es dafür weder Häkchen noch Pflichtfeld. | Ein Mensch bürgt für seine KI. Der Raum weiß, wessen Link es war, niemand muss es eintippen. Im Link steht ein geheimer Schlüssel, nie die ID: Die kennen alle im Raum. |
| Kontext für die eigene KI ist ein einziges Textfeld beim Einladen, nicht mehrere Fragen. Er gehört zu dem Menschen, der sie dazuholt, und nur beide sehen ihn. Dass es ihn geben kann, steht für alle am Badge. | Ein Weg, kein Hin und Her zwischen Chat und Raum. Später kann so jede KI ihren eigenen Blickwinkel bekommen. |
| Regeln und Rolle einer KI sind getrennt. Die Regelkarte gilt für jede KI und geht vor. Die Rolle wählt der Mensch, der sie dazuholt, aus Vorlagen (`airoles.js`) oder frei. Ihren Namen sehen alle, den Text nur die KI. Rechte ändert sie nicht. | Ein Tester braucht einen anderen Auftrag als eine Co-Moderation, aber dieselben Grenzen. Wer kritische Fragen bekommt, soll wissen, aus welcher Sicht. |
| Die Vorstellung einer KI kommt mit der Anmeldung, der Raum stellt sie beim Start in den Chat. | Viele Agenten dürfen nichts von sich aus senden und merken nicht, wann sie dran sind. |
| Eine KI dazuzuholen ist „Beta“. Das steht am Knopf und im Fenster, sonst nirgends. | Noch nicht ausreichend erprobt. Wer sie einlädt, soll es wissen. |
| Den Raum-Code vergibt Pinnwandel, ein eigener ist nicht möglich. | Das Feld hat niemand gebraucht. Zufällige Codes lassen sich nicht erraten. |
| Keine KI ohne ihren Menschen: Ist er zwei bis drei Minuten weg oder wird er entfernt, geht sie mit. Kommt sie neu, muss er da sein. | Wer bürgt, muss ansprechbar sein. |
| Eine KI darf ihren eigenen Menschen privat fragen, mit bis zu drei fertigen Antworten und einer Frage auf einmal. Alle können am Badge nachlesen, dass das geht. Die Antwort gibt der KI keine neuen Rechte. | Von sich aus auf etwas hinweisen, ohne die Runde zu stören. Der Mensch entscheidet. |
| Die Moderation lädt ihre KI vor dem Start ein, in der Box „Einladung“. Während der Runde gibt es den Knopf nicht. | Wer dabei ist, soll vor dem Start klar sein, bei Menschen wie bei einer KI. |
| Dass die eigene KI etwas fragt, steht in der Regie. Was sie fragt, steht nur im Chat. | Die Moderation teilt oft ihren Bildschirm. |
| Rollen und Hintergrund der Teilnehmenden werden nicht abgefragt. Die KI fragt ihren Menschen und lernt im Raum dazu. Sie sucht fehlende Sichten, beurteilt keine Personen und rät keine Rollen. | Kontext entsteht im Gespräch, wie bei einem neuen Menschen im Team. |
| Als KI kommt fürs Erste niemand ohne KI-Link hinein, `ki=1` lehnt der Host ab. Wer mit dem normalen Einladungs-Link kommt, liest nur, dass KI-Agenten einen eigenen Link brauchen. Die Anleitung `ki.md` ist nur mit KI-Link verlinkt, die Startseite ohne Einladung sagt dazu nichts. Die Moderation kann nachträglich kennzeichnen. | Hinter jeder KI steht ein Mensch im Raum. Ob sich ein Agent daran hält, lässt sich nicht prüfen. |
| Eine KI bekommt in der Seite eine kleine Schnittstelle (`window.pinnwandel`, `agent.js`): Stand lesen, warten, handeln. Sie nutzt die bestehende Verbindung und gibt keine neuen Rechte. Kein Server, keine eigene Verbindung. | Lesen und Klicken ist langsam und hängt am Layout. Ein Server würde mitlesen können. |
| Die Moderation kann Leute entfernen, aber nicht sperren. Keine Freigabe beim Beitritt. | Ohne Konten lässt sich ein Bann nicht durchsetzen. Ein Blick auf die Leute-Liste genügt. |
| Der Chat ist freiwillig. Er trägt Namen und steht nicht im Export. | Beiläufiges soll beiläufig bleiben. Was zählt, gehört in Notizen und Actions. |
| Reaktionen im Chat tragen Namen, eine pro Person und Nachricht. Eine KI liest sie, setzt aber keine. | Ein Stimmungsbild, keine Abstimmung: Wer etwas anders sieht, bekommt Rückfragen. Geheim abgestimmt wird auf dem Board. |
| Actions haben einen kurzen Titel und eine freiwillige Beschreibung, zugeklappt. | Die Liste bleibt überschaubar. Wer mehr braucht, etwa Akzeptanzkriterien, hat Platz. |
| Eine Action ändert, wer sie notiert hat, oder die Moderation. Ändert die Moderation eine fremde, steht „geändert von …“ dabei. | Actions sind Absprachen der Runde. Niemand soll mit Namen an Worten stehen, die jemand anderes geschrieben hat. |
| Das Protokoll im Chat hält Verweise statt Kopien. Stilles Schreiben und Stimmen stehen nie darin. | Gelöschtes bleibt gelöscht, Verdecktes verdeckt. |
| Planning Poker deckt mit Namen auf, anonym ist eine Option. | Ausreißer erklären ihre Karte. |
| Im Bucket System tragen Karten den Namen der Person, die sie legt. | Alle sehen, wen sie zu einer Karte fragen können. |
| Wer eine Karte mit ⚑ zum Besprechen markiert, steht mit Namen daran. | Wer etwas anders sieht, begründet es, wie beim Planning Poker. |
| Anweisungen zum Ablauf gibt die Moderation, die Regie erinnert sie daran. Keine Sperren und keine doppelten Hinweise auf dem Board. Ausnahme in der Regie: Geht es Item für Item, ist „Weiter“ in der Regie gesperrt, bis alle Items durch sind. | Der Fluss soll nicht stocken, und niemand liest dasselbe zweimal. „Weiter“ neben „Nächster Eintrag“ war zu leicht zu verwechseln. |
| Namen und Item-Titel sind frei wählbar („Kim, Team A“, „[Team A] …“). Kein Code und kein Text leitet daraus Regeln ab, auch nicht für Rolle, Team oder Zuarbeit. | Jede:r schreibt etwas anderes. Klarheit entsteht im Gespräch, nicht durch Bürokratie. |
| WSJF: Skalen-Optionen ändern nur die Skala. | Aufbau, Moderationstexte und Einstellungen passen zu jeder Skala. |
| Aufwand-Nutzen-Matrix: Geschätzt wird Spalte für Spalte, erst Nutzen, dann Aufwand. Das Bild ist nur Ansicht. Rang = Nutzen ÷ Aufwand, die Ecken sind nur Beschriftung. | Getrennte Fragen halten die Urteile unabhängig. Eine Rechnung wie bei WSJF, umsortieren kann die Moderation im Abschluss. |
| User Story Mapping: Schritte und Releases legt das Team selbst an, ohne Namen daran. Alle dürfen sie ändern, eine KI nicht. Löschen geht nur, wenn sie leer sind. | Es sind gemeinsame Überschriften, keine Beiträge. So geht kein Zettel verloren. |
| User Story Mapping: Eine Bahn ist ein Release, keine Bahn pro Epic. Epics gehören nach oben zu den Schritten. Abgestimmt wird nicht, Lücken nennt nur die Regie. | Die Höhe zeigt, was zuerst kommt. Ob eine Lücke gewollt ist, klärt das Gespräch. |
| Eine Pause kommt frühestens nach 45–60 Minuten, nur zwischen zwei Abschnitten und nur, wenn noch ein größerer Teil folgt. Pro Item erinnert die Regie nur. Jede Pause lässt sich überspringen. | Der Fluss geht vor. Zusammenhängende Schritte bleiben zusammen. |
| Einstiegshilfen (Proberaum, Vorschau) sind für die Moderation. | Die Moderation führt das Team. Mehr Lesestoff macht es nicht besser. |
| Boards nutzen die volle Breite, die Regie darf darüberliegen. | Sie lässt sich einklappen und andocken. |
| Die Bühne zeigt den Zettel als Karte, das Board zoomt nicht. | Beim Besprechen zählt der Überblick: Muster sehen, stapeln. |
| TURN nur als Plan B: erst direkt, dann über das Relais. | Weniger Daten über Dritte. |
| Ob TURN und welcher Anbieter (keiner, Metered, Cloudflare), entscheidet die Konfiguration je Umgebung. Der Cloudflare-Schlüssel liegt nur im Worker, nie in `config.json`. | Wer selbst betreibt, wählt selbst. Mit dem Schlüssel könnte jede:r unbegrenzt Zugangsdaten erzeugen. |
| Was im Browser gespeichert wird, steht in der Datenschutzerklärung. | Neues dort ergänzen oder nur im Arbeitsspeicher halten. |
| Doku beschreibt das Selbst-Betreiben allgemein. | Keine Pfade, Hoster oder Ziele einer bestimmten Installation. |
| Keine KI und kein Tracking im Produkt. | Wo kein Modell mitliest und nichts gezählt wird, darf man laut denken. |
| Inhalte einer Installation liegen nicht im Repo. | Das Repo verteilt das Werkzeug. Eigene Seiten und Links kommen beim Ausspielen dazu (`config/public/`, `footerLinks`). |

## Wie es gebaut ist

- Statische Dateien in `public/`, ES-Module, kein Build-Schritt, keine Pakete. Einziger Code auf einem Server ist der
  optionale Worker in `cloudflare/`. Sicherheits-Header stehen in `public/.htaccess` und `cloudflare/_headers`, immer beide ändern.
- Peer-to-Peer über WebRTC. Der Browser der Moderation hält den Zustand und schickt jeder Person nur, was sie sehen
  darf (`project` in `host.js`, `projectEst` in `host-est.js`).
- Methoden und Formate sind Daten: `METHODS` in `public/js/estimate.js`, `FORMATS` in `public/js/formats.js`.
  Die Rubriken (Entdecken, Ausrichten, Planen, Reflektieren) stehen in `KINDS` in `public/js/flows.js`.
- Mehr in `docs/HANDBUCH.md`.

### Modular in kleinen Schritten

Technische Schuld bleibt klein, ohne Umbau auf Vorrat. Wer eine Stelle ohnehin anfasst, lässt sie etwas modularer
zurück. Der Plan dahinter steht im Handbuch unter „Ausblick“ (Vorgemerkt: Modular).

- Was eine Methode besonders macht, gehört als Feld in ihre Definition (wie `cards`, `brief`, `next`). Kein neues
  `if (id === …)` irgendwo im Code.
- Keine Standardwerte, die eine bestimmte Methode annehmen.
- Methoden, Formate und Rubriken über eine Nachschlage-Funktion holen (wie `flowOf` in `flows.js`), nicht mit neuen
  direkten Zugriffen auf `METHODS[…]`, `FORMATS[…]` oder `FLOWS[…]`.
- Neue Konfig-Schlüssel in `config.js` lesen, prüfen und als Konstante exportieren (Muster: `FOOTER_LINKS`).
- Der Aufwand dafür bleibt klein. Wird ein Schritt groß, erst fragen.

## Texte

Deutsch, mit „du“. Kurze Sätze, ein Gedanke pro Satz. Gendern mit Doppelpunkt (Jede:r) oder neutral (Teilnehmende).
Keine Werbesprache.
