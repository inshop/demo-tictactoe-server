import { Injectable } from '@nestjs/common';

@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }

  schedule(delayMs: number, task: () => unknown): () => void {
    const timer = setTimeout(() => {
      void task();
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }
}
