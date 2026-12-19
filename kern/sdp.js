/* Ostsee-Segeln · kompakter SDP-Code für QR-Codes (übernommen aus versuch/sdp.js, Session VERSUCH)

   Ein Datenkanal-SDP besteht fast nur aus Schablone. Was sich ändert:
   ICE-Benutzer (ufrag), ICE-Passwort (pwd), DTLS-Fingerabdruck und die
   Host-Kandidaten (IP:Port). Nur das wandert in den Code, der Rest wird
   auf der Gegenseite aus der Schablone neu gebaut.

   Code:  S1~<art>~<sitzung>~<platz>~<ufrag>~<pwd>~<fp base64url>~<kand,kand>
          art = o (Angebot) | a (Antwort) | r (Reserve-Angebot)
          kand = ip_port  (IPv4, oder mDNS-Name <uuid>.local verkürzt als !<uuid base64url>) */
(function (wurzel, fabrik) {
  if (typeof module === 'object' && module.exports) module.exports = fabrik();
  else wurzel.SDP = fabrik();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function zeile(sdp, schluessel) {
    const m = sdp.match(new RegExp('^a=' + schluessel + ':(.*)$', 'm'));
    return m ? m[1].trim() : null;
  }

  /* Kandidaten aus einem SDP: nur UDP-Host, IPv4 oder mDNS. IPv6 und
     Link-Local fallen weg – im iPad-Hotspot gibt es IPv4 (172.20.10.x). */
  function kandidaten(sdp) {
    const aus = [];
    const re = /^a=candidate:\S+ 1 (\S+) \d+ (\S+) (\d+) typ (\S+)/gm;
    let m;
    while ((m = re.exec(sdp))) {
      const [, proto, ip, port, typ] = m;
      if (proto.toLowerCase() !== 'udp') continue;
      if (typ !== 'host') continue;
      const istV4 = /^\d+\.\d+\.\d+\.\d+$/.test(ip);
      const istMdns = /\.local$/.test(ip);
      if (!istV4 && !istMdns) continue;
      if (istV4 && ip.startsWith('169.254.')) continue;
      const k = ip + '_' + port;
      if (!aus.includes(k)) aus.push(k);
    }
    return aus;
  }

  function hexZuB64(hex) {
    const bytes = hex.split(':').map(h => parseInt(h, 16));
    let s = '';
    bytes.forEach(b => { s += String.fromCharCode(b); });
    return b64(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64ZuHex(b) {
    const s = unb64(b.replace(/-/g, '+').replace(/_/g, '/'));
    const aus = [];
    for (let i = 0; i < s.length; i++) aus.push(s.charCodeAt(i).toString(16).padStart(2, '0').toUpperCase());
    return aus.join(':');
  }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function unb64(s) {
    while (s.length % 4) s += '=';
    return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
  }

  /* mDNS-Namen sind UUIDs: 36 Zeichen + .local → 16 Byte → 22 Zeichen */
  const UUID = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local_/;
  function kurz(k) {
    const m = k.match(UUID);
    if (!m) return k;
    const hex = m.slice(1).join('');
    return '!' + hexZuB64(hex.match(/../g).join(':')) + k.slice(m[0].length - 1);
  }
  function lang(k) {
    if (k[0] !== '!') return k;
    const i = k.lastIndexOf('_');
    const h = b64ZuHex(k.slice(1, i)).replace(/:/g, '').toLowerCase();
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20) + '.local' + k.slice(i);
  }

  /* SDP → Code */
  function packen(sdp, art, sitzung, platz) {
    const fp = zeile(sdp, 'fingerprint');
    if (!fp || !/^sha-256 /i.test(fp)) throw new Error('kein sha-256-Fingerabdruck im SDP');
    const teile = ['S1', art, sitzung, String(platz), zeile(sdp, 'ice-ufrag'), zeile(sdp, 'ice-pwd'),
      hexZuB64(fp.split(' ')[1]), kandidaten(sdp).map(kurz).join(',')];
    return teile.join('~');
  }

  /* Code → Felder */
  function lesen(code) {
    const t = String(code).trim().split('~');
    if (t[0] !== 'S1' || t.length !== 8) throw new Error('kein gültiger Kopplungs-Code');
    return {
      art: t[1], sitzung: t[2], platz: Number(t[3]), ufrag: t[4], pwd: t[5],
      fp: b64ZuHex(t[6]),
      kand: t[7] ? t[7].split(',').map(lang).map(k => { const i = k.lastIndexOf('_'); return { ip: k.slice(0, i), port: Number(k.slice(i + 1)) }; }) : []
    };
  }

  /* Felder → vollständiges SDP (für setRemoteDescription) */
  function bauen(f, setup) {
    const nl = '\r\n';
    let kz = '';
    f.kand.forEach((k, i) => {
      kz += 'a=candidate:' + (i + 1) + ' 1 udp ' + (2122260223 - i) + ' ' + k.ip + ' ' + k.port + ' typ host generation 0' + nl;
    });
    return 'v=0' + nl +
      'o=- ' + (1000000 + Math.floor(Math.random() * 9e6)) + ' 2 IN IP4 127.0.0.1' + nl +
      's=-' + nl + 't=0 0' + nl +
      'a=group:BUNDLE 0' + nl +
      'a=msid-semantic: WMS' + nl +
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel' + nl +
      'c=IN IP4 0.0.0.0' + nl +
      kz +
      'a=ice-ufrag:' + f.ufrag + nl +
      'a=ice-pwd:' + f.pwd + nl +
      'a=ice-options:trickle' + nl +
      'a=fingerprint:sha-256 ' + f.fp + nl +
      'a=setup:' + setup + nl +
      'a=mid:0' + nl +
      'a=sctp-port:5000' + nl +
      'a=max-message-size:262144' + nl;
  }

  /* ICE-Zugangsdaten im eigenen SDP ersetzen (für die Reserve-Verbindung). */
  function zugangErsetzen(sdp, ufrag, pwd) {
    return sdp.replace(/^a=ice-ufrag:.*$/gm, 'a=ice-ufrag:' + ufrag)
              .replace(/^a=ice-pwd:.*$/gm, 'a=ice-pwd:' + pwd);
  }

  const ZEICHEN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  function zufall(n) {
    const a = new Uint8Array(n);
    (typeof crypto !== 'undefined' ? crypto : require('crypto').webcrypto).getRandomValues(a);
    return Array.from(a, b => ZEICHEN[b % ZEICHEN.length]).join('');
  }

  return { packen, lesen, bauen, zugangErsetzen, kandidaten, zufall, zeile };
});
