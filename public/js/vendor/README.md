# Mitgelieferte Bibliotheken

| Datei | Herkunft | Version | Lizenz |
|---|---|---|---|
| `peerjs.min.js` | [PeerJS](https://github.com/peers/peerjs), `dist/peerjs.min.js` aus dem npm-Paket (über unpkg.com, identisch mit jsDelivr) | 1.5.4 | MIT, © 2015 Michelle Bu and Eric Zhang |

Im Bündel stecken außerdem die Abhängigkeiten von PeerJS: peerjs-js-binarypack (MIT), eventemitter3 (MIT),
webrtc-adapter (BSD-3-Clause) und dessen Abhängigkeit sdp (MIT). Die Lizenztexte liegen in `LICENSES.txt`
hier im Ordner – sie gehen mit auf den Server, wie es MIT und BSD verlangen.

SHA-256 von `peerjs.min.js`:
`ad5d8870d1e389914f9cba8d35be313c4327c69ee0a221e482e9bf7621136fe5`

Liegt hier, damit Pinnwandel auch dort läuft, wo ein Firmen-Proxy die CDNs sperrt.
Die CDN-Adressen in `js/config.js` bleiben als Ersatz eingetragen.

Aktualisieren: neue Version von `https://unpkg.com/peerjs@<version>/dist/peerjs.min.js` holen,
mit jsDelivr vergleichen (gleiche Prüfsumme), hier ablegen, Version in `js/config.js` und hier anpassen.
