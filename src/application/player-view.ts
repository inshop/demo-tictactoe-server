import type { PlayerEntity } from '../persistence/player.entity';

export function toCreatedPlayer(
  player: PlayerEntity,
  token: string,
): { id: string; name: string; token: string } {
  return { id: player.id, name: player.name, token };
}
