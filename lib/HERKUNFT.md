# Herkunft der Bibliotheken

Beide Dateien sind unverändert aus dem npm-Register übernommen (`npm pack`, 19.12.2026).
Zur Laufzeit wird nichts nachgeladen.

| Datei | Paket | Version | Lizenz | Quelle | SHA-256 |
|---|---|---|---|---|---|
| `qrcode.js` | qrcode-generator (Kazuhiko Arase) | 2.0.4 | MIT (Kopfzeile der Datei) | https://github.com/kazuhikoarase/qrcode-generator | 79ec86f82856005b1c887905cfccfcfbec3821ca61c7fd5a952faa5f778f791c |
| `jsQR.js` | jsqr (Cosmo Wolfe) | 1.4.0 | Apache-2.0 (`jsQR-LICENSE.txt`) | https://github.com/cozmo/jsQR | bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859 |

`qrcode.js` erzeugt QR-Codes, `jsQR.js` liest sie aus Kamerabildern. Safari auf iOS
hat keinen eingebauten `BarcodeDetector`, deshalb braucht es jsQR.

Übernommen aus `versuch/lib/` (Session VERSUCH) am 19.12.2026, Prüfsummen bei der Übernahme kontrolliert.
