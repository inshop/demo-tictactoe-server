import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../../application/clock';
import type { Settings } from '../../configuration/settings';

@Injectable()
export class LeaveTimers implements OnModuleDestroy {
  private readonly sockets = new Map<string, Set<string>>();
  private readonly pending = new Map<string, () => void>();
  private destroyed = false;

  constructor(
    private readonly clock: Clock,
    private readonly config: ConfigService<Settings, true>,
  ) {}

  onModuleDestroy(): void {
    this.destroyed = true;
    this.pending.forEach((cancel) => {
      cancel();
    });
    this.pending.clear();
  }

  joined(gameId: string, playerId: string, socketId: string): void {
    const key = `${gameId}:${playerId}`;
    this.pending.get(key)?.();
    this.pending.delete(key);
    this.sockets.set(key, (this.sockets.get(key) ?? new Set()).add(socketId));
  }

  left(
    gameId: string,
    playerId: string,
    socketId: string,
    onExpire: () => unknown,
  ): void {
    const key = `${gameId}:${playerId}`;
    const sockets = this.sockets.get(key);
    if (this.destroyed || !sockets?.delete(socketId) || sockets.size > 0) {
      return;
    }
    this.sockets.delete(key);
    this.pending.set(
      key,
      this.clock.schedule(
        this.config.get('leaveGraceMs', { infer: true }),
        () => {
          this.pending.delete(key);
          return onExpire();
        },
      ),
    );
  }
}
