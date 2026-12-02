const Base = require('./base');

// Puntos y cajas ("tateti chino"): se unen puntos vecinos; quien cierra un cuadrado suma 1 y repite turno.
// Las líneas horizontales (h) y verticales (v) guardan el índice del jugador que las dibujó (o null).
module.exports = class Puntos extends Base {
  constructor(o = {}) {
    super();
    const n = parseInt(o.size, 10);
    this.size = n >= 3 && n <= 6 ? n : 4;
    this.turn = 0; this.winners = []; this.last = null;
  }
  start(ids, round = 0) {
    const N = this.size, grid = (a, b) => Array.from({ length: a }, () => Array(b).fill(null));
    this.ids = ids;
    this.h = grid(N + 1, N); this.v = grid(N, N + 1); this.boxes = grid(N, N);
    this.scores = ids.map(() => 0);
    this.turn = round % ids.length; // en cada revancha empieza otro
  }
  sides(r, c) { return [this.h[r][c], this.h[r + 1][c], this.v[r][c], this.v[r][c + 1]].filter(x => x !== null).length; }
  onMove(id, d) {
    if (this.over) return 'La partida ya terminó.';
    const p = this.ids.indexOf(id);
    if (p < 0 || p !== this.turn) return 'No es tu turno.';
    const { t, r, c } = d;
    if ((t !== 'h' && t !== 'v') || !Number.isInteger(r) || !Number.isInteger(c)) return 'Esa línea no es válida.';
    const g = t === 'h' ? this.h : this.v;
    if (!g[r] || g[r][c] === undefined) return 'Esa línea no es válida.';
    if (g[r][c] !== null) return 'Esa línea ya está dibujada.';
    g[r][c] = p; this.last = { t, r, c };
    const adj = t === 'h' ? [[r - 1, c], [r, c]] : [[r, c - 1], [r, c]];
    let closed = 0;
    for (const [i, j] of adj) {
      if (i < 0 || j < 0 || i >= this.size || j >= this.size || this.boxes[i][j] !== null) continue;
      if (this.sides(i, j) === 4) { this.boxes[i][j] = p; this.scores[p]++; closed++; }
    }
    if (this.scores.reduce((a, b) => a + b, 0) === this.size * this.size) {
      const max = Math.max(...this.scores);
      this.winners = this.ids.filter((_, i) => this.scores[i] === max);
      this.over = true;
    } else if (!closed) this.turn = (this.turn + 1) % this.ids.length; // si cerró un cuadrado, repite
  }
  // No hay información privada: el tablero y los celulares reciben lo mismo.
  getState() {
    return { size: this.size, order: this.ids, h: this.h, v: this.v, boxes: this.boxes, scores: this.scores,
      turn: this.ids[this.turn], winners: this.winners, last: this.last, over: this.over, abandoned: this.abandoned };
  }
};
