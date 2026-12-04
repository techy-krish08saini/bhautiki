/**
 * Fixed-size ring buffer of (x, y) samples for <LiveGraph>.
 * Pushed from the sim loop every frame, read by the graph's own draw loop,
 * so neither side triggers React re-renders.
 */
export class Series {
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  private head = 0;
  length = 0;
  /** Increments on every change so the graph knows when to redraw. */
  version = 0;

  constructor(readonly capacity = 600) {
    this.xs = new Float64Array(capacity);
    this.ys = new Float64Array(capacity);
  }

  push(x: number, y: number) {
    this.xs[this.head] = x;
    this.ys[this.head] = y;
    this.head = (this.head + 1) % this.capacity;
    if (this.length < this.capacity) this.length++;
    this.version++;
  }

  clear() {
    this.head = 0;
    this.length = 0;
    this.version++;
  }

  /** Iterate oldest to newest. */
  forEach(cb: (x: number, y: number, i: number) => void) {
    const start = (this.head - this.length + this.capacity) % this.capacity;
    for (let i = 0; i < this.length; i++) {
      const j = (start + i) % this.capacity;
      cb(this.xs[j], this.ys[j], i);
    }
  }

  last(): [number, number] | null {
    if (!this.length) return null;
    const j = (this.head - 1 + this.capacity) % this.capacity;
    return [this.xs[j], this.ys[j]];
  }
}
