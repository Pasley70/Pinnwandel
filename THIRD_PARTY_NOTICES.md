# Fremde Bestandteile

Pinnwandel selbst steht unter der [MIT-Lizenz](LICENSE). Mitgeliefert wird genau eine fremde Bibliothek.

## Software

| Bestandteil | Version | Lizenz | Wo |
|---|---|---|---|
| [PeerJS](https://github.com/peers/peerjs) | 1.5.4 | MIT | `public/js/vendor/peerjs.min.js` |
| ↳ [peerjs-js-binarypack](https://github.com/peers/js-binarypack) | gebündelt | MIT | in `peerjs.min.js` |
| ↳ [eventemitter3](https://github.com/primus/eventemitter3) | gebündelt | MIT | in `peerjs.min.js` |
| ↳ [webrtc-adapter](https://github.com/webrtcHacks/adapter) | gebündelt | BSD-3-Clause | in `peerjs.min.js` |
| ↳ [sdp](https://github.com/fippo/sdp) | gebündelt | MIT | in `peerjs.min.js` |

Die vollständigen Lizenztexte liegen in [`public/js/vendor/LICENSES.txt`](public/js/vendor/LICENSES.txt).
Sie werden mit der App ausgeliefert, wie es MIT und BSD verlangen.
Herkunft und Prüfsumme: [`public/js/vendor/README.md`](public/js/vendor/README.md).

Sonst keine fremden Bestandteile: keine Schriften (Systemschriften), Icons und Illustrationen sind eigene SVGs.

## Dienste zur Laufzeit (nicht mitgeliefert)

Diese Dienste werden nur über das Netz angesprochen. Welche Daten sie sehen: [Betrieb → Datenschutz](docs/BETRIEB.md#datenschutz).

| Dienst | Wofür | Ersetzbar durch |
|---|---|---|
| PeerJS Cloud (`0.peerjs.com`) | Vermittlung beim Verbindungsaufbau | eigener PeerJS-Server (`peerServer`) |
| STUN von Google und Cloudflare | öffentliche Adresse ermitteln | eigene `stunServers` |
| TURN, z. B. Metered (optional) | Umweg für blockierte Netze | eigener coturn, andere Anbieter |
| unpkg.com, jsDelivr | Ersatzquelle für PeerJS, falls die mitgelieferte Datei fehlt | – |

## Methoden und Inspiration

Die Retro-Formate und Schätz-Methoden sind verbreitete Praxis. Die Texte in der App sind eigene Formulierungen.

- *Start, Stop, Continue*: verbreitetes Retro-Format.
- *Was, warum, und jetzt?* (What, So What, Now What) und *TRIZ*: nach den [Liberating Structures](https://www.liberatingstructures.com/)
  von Henri Lipmanowicz und Keith McCandless; *What? So What? Now What?* geht auf Terry Borton zurück.
- Abläufe angelehnt an [Meine 5 Lieblings-Retrospektiven](https://www.scrum.org/resources/blog/meine-5-lieblings-retrospektiven-und-wie-du-dich-als-scrum-master-verbesserst) (Scrum.org).
- *WSJF* (Weighted Shortest Job First) nach Don Reinertsen, in der Form des Scaled Agile Framework (SAFe®).
  SAFe ist eine Marke von Scaled Agile, Inc.; Pinnwandel ist damit nicht verbunden.
- *Planning Poker*, *Bucket System*, *Magic Estimation*: verbreitete Schätz-Techniken.
