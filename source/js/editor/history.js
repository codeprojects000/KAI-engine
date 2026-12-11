// Cofnij / Ponów oparte na migawkach projektu (JSON).
export class History {
  constructor(limit = 120) {
    this.limit = limit;
    this.past = [];
    this.future = [];
  }

  // Zapisuje stan PRZED zmianą.
  push(snapshot) {
    this.past.push(snapshot);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  undo(current) {
    if (!this.past.length) return null;
    this.future.push(current);
    return this.past.pop();
  }

  redo(current) {
    if (!this.future.length) return null;
    this.past.push(current);
    return this.future.pop();
  }

  clear() {
    this.past = [];
    this.future = [];
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
}
