import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { CreatePlayersAndGames1764288000000 } from './1764288000000-create-players-and-games';
import { GameEntity } from './game.entity';
import { PlayerEntity } from './player.entity';

export function databaseOptions(databasePath: string): DataSourceOptions {
  mkdirSync(dirname(databasePath), { recursive: true });
  return {
    type: 'better-sqlite3',
    database: databasePath,
    entities: [PlayerEntity, GameEntity],
    migrations: [CreatePlayersAndGames1764288000000],
    migrationsRun: true,
    synchronize: false,
  };
}
