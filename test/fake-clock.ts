import { Clock } from '../src/application/clock';

interface Scheduled {
  due: number;
  task: () => unknown;
}

export class FakeClock extends Clock {
  private current = new Date('2026-01-01T00:00:00.000Z').getTime();
  private pending: Scheduled[] = [];
  private waiting: (() => void)[] = [];

  override now(): Date {
    return new Date(this.current);
  }

  override schedule(delayMs: number, task: () => unknown): () => void {
    const entry = { due: this.current + delayMs, task };
    this.pending.push(entry);
    this.waiting.splice(0).forEach((resolve) => {
      resolve();
    });
    return () => {
      this.pending = this.pending.filter((other) => other !== entry);
    };
  }

  // Call before the action that schedules, then await it, so the test does not race the server.
  whenScheduled(): Promise<void> {
    return new Promise((resolve) => {
      this.waiting.push(resolve);
    });
  }

  async advance(ms: number): Promise<void> {
    this.current += ms;
    const due = this.pending.filter((entry) => entry.due <= this.current);
    this.pending = this.pending.filter((entry) => !due.includes(entry));
    for (const entry of due) {
      await entry.task();
    }
  }
}
