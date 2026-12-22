const Base = require('./base');

// Todos reciben la misma palabra menos el impostor. Se dan pistas por turnos y después se vota.
const WORDS = {
  Animales: ['jaguar', 'pingüino', 'tortuga', 'murciélago', 'caballo', 'delfín', 'hormiga', 'tucán'],
  Comidas: ['empanada', 'asado', 'chipá', 'helado', 'milanesa', 'pizza', 'alfajor', 'locro'],
  Lugares: ['aeropuerto', 'hospital', 'playa', 'cancha', 'biblioteca', 'supermercado', 'escuela', 'cine'],
  Objetos: ['paraguas', 'termo', 'espejo', 'llave', 'mochila', 'reloj', 'escoba', 'almohada']
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const norm = w => String(w || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

module.exports = class Impostor extends Base {
  constructor(o = {}) {
    super();
    this.cat = Object.hasOwn(WORDS, o.cat) ? o.cat : null;
  }
  start(ids) {
    this.ids = [...ids]; this.alive = [...ids];
    this.category = this.cat || pick(Object.keys(WORDS));
    this.word = pick(WORDS[this.category]);
    this.impostor = pick(ids);
    this.round = 0; this.clues = []; this.votes = {}; this.lastVote = null; this.winner = null; this.guess = null;
    this.newRound();
  }
  newRound() {
    this.round++; this.phase = 'clue'; this.votes = {};
    this.turn = Math.floor(Math.random() * this.alive.length);
    this.pending = this.alive.length;
  }
  end(winner) { this.over = true; this.winner = winner; this.phase = 'end'; }
  onMove(id, d) {
    if (this.over) return 'La partida ya terminó.';
    if (this.phase === 'guess') {
      if (id !== this.impostor) return 'Solo el impostor puede adivinar.';
      if (!norm(d.guess)) return 'Escribí una palabra.';
      this.guess = String(d.guess).replace(/[<>]/g, '').trim().slice(0, 30);
      return this.end(norm(this.guess) === norm(this.word) ? 'impostor' : 'group');
    }
    if (!this.alive.includes(id)) return 'Ya quedaste afuera.';
    if (this.phase === 'clue') {
      if (this.alive[this.turn] !== id) return 'No es tu turno.';
      if (typeof d.clue !== 'string') return 'Movimiento inválido.';
      this.clues.push({ by: id, round: this.round, text: d.clue.replace(/[<>]/g, '').trim().slice(0, 30) });
      this.turn = (this.turn + 1) % this.alive.length;
      if (--this.pending === 0) this.phase = 'vote';
      return;
    }
    if (d.vote === id || !this.alive.includes(d.vote)) return 'Votá a otro jugador que siga en juego.';
    this.votes[id] = d.vote;
    this.count();
  }
  count() {
    if (!this.alive.every(i => this.votes[i])) return;
    const n = {};
    for (const i of this.alive) n[this.votes[i]] = (n[this.votes[i]] || 0) + 1;
    const max = Math.max(...Object.values(n)), top = Object.keys(n).filter(i => n[i] === max);
    const out = top.length === 1 ? top[0] : null;
    this.lastVote = { out, wasImpostor: out === this.impostor };
    if (out === this.impostor) { this.phase = 'guess'; return; }
    if (out) this.alive = this.alive.filter(i => i !== out);
    if (this.alive.length <= 2) return this.end('impostor');
    this.newRound();
  }
  onLeave(id) {
    if (this.over) return;
    const i = this.alive.indexOf(id);
    if (id === this.impostor) { this.abandoned = true; return this.end(null); }
    if (i < 0) return;
    const spoke = this.clues.some(c => c.round === this.round && c.by === id);
    this.alive.splice(i, 1);
    if (this.phase === 'guess') return;
    if (this.alive.length < 3) { this.abandoned = true; return this.end(null); }
    if (i < this.turn) this.turn--;
    this.turn %= this.alive.length;
    if (this.phase === 'clue') { if (!spoke && --this.pending === 0) this.phase = 'vote'; return; }
    for (const k in this.votes) if (k === id || this.votes[k] === id) delete this.votes[k];
    this.count();
  }
  getState(id) {
    const imp = id === this.impostor, playing = !!id && this.ids.includes(id);
    return { phase: this.phase, round: this.round, category: this.category, alive: this.alive,
      turn: this.alive[this.turn], clues: this.clues, voted: Object.keys(this.votes), myVote: this.votes[id] || null,
      lastVote: this.lastVote, imImpostor: playing && imp,
      word: this.over || (playing && !imp) ? this.word : null,
      impostor: this.over || this.phase === 'guess' ? this.impostor : null,
      winner: this.winner, guess: this.guess, abandoned: this.abandoned };
  }
};
