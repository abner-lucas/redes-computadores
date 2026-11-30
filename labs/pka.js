/*
 * pka.js · lê e grava arquivos do Cisco Packet Tracer (.pkt/.pka) no navegador ou no Node.
 * Formato (engenharia reversa pública, projeto pka2xml):
 *   gravar: XML → qCompress (4 bytes BE + zlib) → XOR (n - i) → Twofish-EAX(chave 0x89×16, nonce 0x10×16)
 *           → inverte a ordem dos bytes com XOR (n - i·n)
 * A compactação zlib é feita por quem chama (CompressionStream no navegador, zlib no Node).
 */
(function (raiz, fabrica) {
    if (typeof module === 'object' && module.exports) module.exports = fabrica();
    else raiz.PKA = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* ---------------- Twofish (bloco de 128 bits, chave de 128 bits) ---------------- */
    var T = [
        [[8, 1, 7, 13, 6, 15, 3, 2, 0, 11, 5, 9, 14, 12, 10, 4], [14, 12, 11, 8, 1, 2, 3, 5, 15, 4, 10, 6, 7, 0, 9, 13],
         [11, 10, 5, 14, 6, 13, 9, 0, 12, 8, 15, 3, 2, 4, 7, 1], [13, 7, 15, 4, 1, 2, 6, 14, 9, 11, 3, 0, 8, 5, 12, 10]],
        [[2, 8, 11, 13, 15, 7, 6, 14, 3, 1, 9, 4, 0, 10, 12, 5], [1, 14, 2, 11, 4, 12, 3, 7, 6, 13, 10, 5, 15, 9, 0, 8],
         [4, 12, 7, 5, 1, 6, 9, 10, 0, 14, 13, 8, 2, 11, 3, 15], [11, 9, 5, 1, 12, 3, 13, 14, 6, 4, 7, 15, 2, 0, 8, 10]]
    ];
    function ror4(x, n) { return ((x >>> n) | (x << (4 - n))) & 15; }
    var Q = [new Uint8Array(256), new Uint8Array(256)];
    (function () {
        for (var q = 0; q < 2; q++) for (var x = 0; x < 256; x++) {
            var t = T[q], a0 = x >>> 4, b0 = x & 15;
            var a1 = a0 ^ b0, b1 = (a0 ^ ror4(b0, 1) ^ (8 * a0)) & 15;
            var a2 = t[0][a1], b2 = t[1][b1];
            var a3 = a2 ^ b2, b3 = (a2 ^ ror4(b2, 1) ^ (8 * a2)) & 15;
            Q[q][x] = (t[3][b3] << 4) | t[2][a3];
        }
    })();
    // multiplicação em GF(2^8) com o polinômio dado
    function gmul(a, b, p) {
        var r = 0;
        while (b) { if (b & 1) r ^= a; a <<= 1; if (a & 0x100) a ^= p; b >>>= 1; }
        return r & 0xff;
    }
    var MDS = [[0x01, 0xEF, 0x5B, 0x5B], [0x5B, 0xEF, 0xEF, 0x01], [0xEF, 0x5B, 0x01, 0xEF], [0xEF, 0x01, 0xEF, 0x5B]];
    var RS = [[0x01, 0xA4, 0x55, 0x87, 0x5A, 0x58, 0xDB, 0x9E], [0xA4, 0x56, 0x82, 0xF3, 0x1E, 0xC6, 0x68, 0xE5],
              [0x02, 0xA1, 0xFC, 0xC1, 0x47, 0xAE, 0x3D, 0x19], [0xA4, 0x55, 0x87, 0x5A, 0x58, 0xDB, 0x9E, 0x03]];
    function mdsMul(y) { // y: 4 bytes → palavra de 32 bits (little-endian)
        var z = 0;
        for (var i = 0; i < 4; i++) {
            var v = 0;
            for (var j = 0; j < 4; j++) v ^= gmul(MDS[i][j], y[j], 0x169);
            z |= v << (8 * i);
        }
        return z >>> 0;
    }
    function bytesDe(w) { return [w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, (w >>> 24) & 0xff]; }
    // função h para chave de 128 bits (k = 2): L = [L0, L1] como palavras
    function h(x, L) {
        var y = bytesDe(x), l0 = bytesDe(L[0]), l1 = bytesDe(L[1]);
        y = [Q[0][y[0]], Q[1][y[1]], Q[0][y[2]], Q[1][y[3]]];
        y = [y[0] ^ l1[0], y[1] ^ l1[1], y[2] ^ l1[2], y[3] ^ l1[3]];
        y = [Q[0][y[0]], Q[0][y[1]], Q[1][y[2]], Q[1][y[3]]];
        y = [y[0] ^ l0[0], y[1] ^ l0[1], y[2] ^ l0[2], y[3] ^ l0[3]];
        y = [Q[1][y[0]], Q[0][y[1]], Q[1][y[2]], Q[0][y[3]]];
        return mdsMul(y);
    }
    function rol(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }
    function ror(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
    function palavra(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

    function twofish(chave) {
        var Me = [palavra(chave, 0), palavra(chave, 8)], Mo = [palavra(chave, 4), palavra(chave, 12)];
        // S = RS · m (dois vetores de 8 bytes), em ordem inversa
        var S = [];
        for (var i = 0; i < 2; i++) {
            var s = 0;
            for (var r = 0; r < 4; r++) {
                var v = 0;
                for (var c = 0; c < 8; c++) v ^= gmul(RS[r][c], chave[8 * i + c], 0x14D);
                s |= v << (8 * r);
            }
            S.unshift(s >>> 0);
        }
        var K = [];
        var rho = 0x01010101;
        for (i = 0; i < 20; i++) {
            var A = h(Math.imul(2 * i, rho) >>> 0, Me);
            var B = rol(h(Math.imul(2 * i + 1, rho) >>> 0, Mo), 8);
            K[2 * i] = (A + B) >>> 0;
            K[2 * i + 1] = rol((A + 2 * B) >>> 0, 9);
        }
        // tabelas da função g (S fixo)
        var g0 = new Uint32Array(256), g1 = new Uint32Array(256), g2 = new Uint32Array(256), g3 = new Uint32Array(256);
        var s0 = bytesDe(S[0]), s1 = bytesDe(S[1]);
        for (var x = 0; x < 256; x++) {
            var col = function (pos, a) {
                var y = [0, 0, 0, 0];
                // reproduz h por byte: posição pos recebe o valor, as outras não importam (MDS é linear por coluna)
                var b = a;
                var q1 = [0, 1, 0, 1][pos], q2 = [0, 0, 1, 1][pos], q3 = [1, 0, 1, 0][pos];
                b = Q[q1][b] ^ s1[pos]; b = Q[q2][b] ^ s0[pos]; b = Q[q3][b];
                y[pos] = b;
                return mdsMul(y);
            };
            g0[x] = col(0, x); g1[x] = col(1, x); g2[x] = col(2, x); g3[x] = col(3, x);
        }
        function g(X) { return (g0[X & 0xff] ^ g1[(X >>> 8) & 0xff] ^ g2[(X >>> 16) & 0xff] ^ g3[X >>> 24]) >>> 0; }

        return function cifrar(bloco) { // bloco: 16 bytes → 16 bytes
            var R0 = palavra(bloco, 0) ^ K[0], R1 = palavra(bloco, 4) ^ K[1], R2 = palavra(bloco, 8) ^ K[2], R3 = palavra(bloco, 12) ^ K[3];
            for (var r = 0; r < 16; r++) {
                var T0 = g(R0), T1 = g(rol(R1, 8));
                var F0 = (T0 + T1 + K[2 * r + 8]) >>> 0, F1 = (T0 + 2 * T1 + K[2 * r + 9]) >>> 0;
                var n2 = ror((R2 ^ F0) >>> 0, 1), n3 = (rol(R3, 1) ^ F1) >>> 0;
                R2 = R0; R3 = R1; R0 = n2; R1 = n3;
            }
            var out = [R2 ^ K[4], R3 ^ K[5], R0 ^ K[6], R1 ^ K[7]];
            var res = new Uint8Array(16);
            for (var i = 0; i < 4; i++) { var w = out[i] >>> 0; res[4 * i] = w & 255; res[4 * i + 1] = (w >>> 8) & 255; res[4 * i + 2] = (w >>> 16) & 255; res[4 * i + 3] = w >>> 24; }
            return res;
        };
    }

    /* ---------------- EAX (CTR + OMAC/CMAC) ---------------- */
    function dobrar(b) {
        var r = new Uint8Array(16), c = 0;
        for (var i = 15; i >= 0; i--) { var v = (b[i] << 1) | c; r[i] = v & 255; c = b[i] >>> 7; }
        if (b[0] & 0x80) r[15] ^= 0x87;
        return r;
    }
    function omac(E, t, dados) {
        var L = E(new Uint8Array(16)), K1 = dobrar(L), K2 = dobrar(K1);
        var msg = new Uint8Array(16 + dados.length);
        msg[15] = t; msg.set(dados, 16);
        var n = msg.length, blocos = Math.ceil(n / 16), completo = n % 16 === 0;
        var X = new Uint8Array(16);
        for (var b = 0; b < blocos; b++) {
            var bl = new Uint8Array(16);
            var ini = 16 * b, fim = Math.min(n, ini + 16);
            bl.set(msg.subarray(ini, fim));
            if (b === blocos - 1) {
                if (completo) for (var i = 0; i < 16; i++) bl[i] ^= K1[i];
                else { bl[fim - ini] = 0x80; for (i = 0; i < 16; i++) bl[i] ^= K2[i]; }
            }
            for (i = 0; i < 16; i++) bl[i] ^= X[i];
            X = E(bl);
        }
        return X;
    }
    function ctr(E, nonceMac, dados) {
        var cont = new Uint8Array(nonceMac), out = new Uint8Array(dados.length);
        for (var o = 0; o < dados.length; o += 16) {
            var ks = E(cont);
            for (var i = 0; i < 16 && o + i < dados.length; i++) out[o + i] = dados[o + i] ^ ks[i];
            for (var j = 15; j >= 0; j--) { cont[j] = (cont[j] + 1) & 255; if (cont[j]) break; }
        }
        return out;
    }
    var CHAVE = new Uint8Array(16).fill(137), NONCE = new Uint8Array(16).fill(16);
    function eaxCifrar(texto) {
        var E = twofish(CHAVE), N = omac(E, 0, NONCE), H = omac(E, 1, new Uint8Array(0));
        var C = ctr(E, N, texto), Cm = omac(E, 2, C);
        var tag = new Uint8Array(16);
        for (var i = 0; i < 16; i++) tag[i] = N[i] ^ H[i] ^ Cm[i];
        var out = new Uint8Array(C.length + 16); out.set(C); out.set(tag, C.length);
        return out;
    }
    function eaxDecifrar(dados) {
        var E = twofish(CHAVE), C = dados.subarray(0, dados.length - 16), tag = dados.subarray(dados.length - 16);
        var N = omac(E, 0, NONCE), H = omac(E, 1, new Uint8Array(0)), Cm = omac(E, 2, C);
        for (var i = 0; i < 16; i++) if ((N[i] ^ H[i] ^ Cm[i]) !== tag[i]) throw new Error('arquivo inválido ou corrompido (assinatura EAX não confere)');
        return ctr(E, N, C);
    }

    /* ---------------- camadas de embaralhamento do Packet Tracer ---------------- */
    function desembaralhar1(b) { // arquivo → entrada do Twofish
        var n = b.length, o = new Uint8Array(n);
        for (var i = 0; i < n; i++) o[i] = b[n - 1 - i] ^ ((n - Math.imul(i, n)) & 255);
        return o;
    }
    function embaralhar1(b) {
        var n = b.length, o = new Uint8Array(n);
        for (var i = 0; i < n; i++) o[n - 1 - i] = b[i] ^ ((n - Math.imul(i, n)) & 255);
        return o;
    }
    function xor2(b) { var n = b.length, o = new Uint8Array(n); for (var i = 0; i < n; i++) o[i] = b[i] ^ ((n - i) & 255); return o; }

    /* abrir: bytes do arquivo → bytes compactados (4 bytes de tamanho + zlib) */
    function abrir(arquivo) { return xor2(eaxDecifrar(desembaralhar1(new Uint8Array(arquivo)))); }
    /* fechar: bytes compactados → bytes do arquivo */
    function fechar(compactado) { return embaralhar1(eaxCifrar(xor2(new Uint8Array(compactado)))); }
    /* cabeçalho do qCompress */
    function comTamanho(zlib, tamanho) {
        var o = new Uint8Array(zlib.length + 4);
        o[0] = tamanho >>> 24; o[1] = (tamanho >>> 16) & 255; o[2] = (tamanho >>> 8) & 255; o[3] = tamanho & 255;
        o.set(zlib, 4); return o;
    }

    return { twofish: twofish, eaxCifrar: eaxCifrar, eaxDecifrar: eaxDecifrar, abrir: abrir, fechar: fechar, comTamanho: comTamanho };
});
