// Potápěčské signály jako obrázky: list signaly.webp (5 × 3) je vykreslený z téže ruky, jakou má instruktor (ruka.js).
const K = [['ok', 'OK'], ['nahoru', 'Nahoru'], ['dolu', 'Dolů'], ['stop', 'Zůstat v této hloubce'], ['pomalu', 'Pomaleji'], ['neok', 'Něco není v pořádku'], ['tlak', 'Kolik máš vzduchu?'], ['t100', '100 bar'], ['t50', '50 bar, rezerva'], ['p1', '10 bar'], ['p2', '20 bar'], ['p3', '30 bar'], ['p4', '40 bar'], ['krec', 'Křeč'], ['vzduch', 'Nemám vzduch']];
export const PREHLED = ['ok', 'nahoru', 'dolu', 'stop', 'pomalu', 'neok', 'tlak', 't100', 't50', 'p1', 'krec', 'vzduch'];
export const jmeno = k => K.find(x => x[0] === k)?.[1] ?? '';
export const signal = (k, popis = true) => { const i = K.findIndex(x => x[0] === k); return i < 0 ? '' : `<span class="sg" style="background-position:${i % 5 * 25}% ${(i / 5 | 0) * 50}%" ${popis ? `role="img" aria-label="${K[i][1]}"` : 'aria-hidden="true"'}></span>`; };
