export class RingBuffer<T> {
  private readonly max: number;
  private items: T[] = [];

  constructor(max: number) {
    this.max = Math.max(1, max);
  }

  push(item: T): void {
    this.items.push(item);
    if (this.items.length > this.max) this.items.splice(0, this.items.length - this.max);
  }

  toArray(): T[] {
    return [...this.items];
  }

  clear(): void {
    this.items = [];
  }
}

