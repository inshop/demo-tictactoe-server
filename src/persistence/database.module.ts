import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Settings } from '../configuration/settings';
import { databaseOptions } from './database-options';
import { GameEntity } from './game.entity';
import { PlayerEntity } from './player.entity';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Settings, true>) =>
        databaseOptions(config.get('databasePath', { infer: true })),
    }),
    TypeOrmModule.forFeature([PlayerEntity, GameEntity]),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
