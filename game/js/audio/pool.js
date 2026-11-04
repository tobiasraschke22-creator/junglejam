// Reusable WebAudio helper nodes (gain, biquad filter, stereo panner).
// Sources (oscillators / buffer sources) are one-shot by spec and cannot be reused, but the nodes
// behind them can: every sound would otherwise create and drop 2-3 helper nodes per layer, which
// causes garbage-collection stalls during long firefights.
const MAX_KEEP = 96;

export class NodePool {
  constructor(ac) {
    this.ac = ac;
    this.free = { g: [], f: [], p: [] };
    this.made = 0;
    this.reused = 0;
    this.hasPan = typeof ac.createStereoPanner === 'function';
  }

  gain() { return this._get('g') || this._make('g', () => this.ac.createGain()); }
  filter() { return this._get('f') || this._make('f', () => this.ac.createBiquadFilter()); }
  panner() { return this.hasPan ? (this._get('p') || this._make('p', () => this.ac.createStereoPanner())) : null; }

  /** Disconnect `node` and put it back. kind: 'g' | 'f' | 'p'. Safe to call with null. */
  release(kind, node) {
    if (!node) return;
    try {
      node.disconnect();
      if (kind === 'g') { node.gain.cancelScheduledValues(0); node.gain.value = 1; }
      else if (kind === 'f') { node.frequency.cancelScheduledValues(0); node.Q.cancelScheduledValues(0); }
      else node.pan.cancelScheduledValues(0);
    } catch (e) { return; }            // a node that misbehaves is simply not reused
    const list = this.free[kind];
    if (list.length < MAX_KEEP) list.push(node);
  }

  get pooled() { return this.free.g.length + this.free.f.length + this.free.p.length; }

  _get(kind) {
    const n = this.free[kind].pop();
    if (n) this.reused++;
    return n || null;
  }
  _make(kind, fn) { this.made++; return fn(); }
}
