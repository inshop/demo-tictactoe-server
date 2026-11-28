import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Board, Mark } from '../domain/board';
import type { GameResult, GameStatus } from '../domain/game-state';
import { boardColumn } from './board-column';
import { PlayerEntity } from './player.entity';

@Entity('games')
export class GameEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => PlayerEntity, { nullable: false })
  @JoinColumn({ name: 'x_player_id' })
  xPlayer!: PlayerEntity;

  @ManyToOne(() => PlayerEntity, { nullable: true })
  @JoinColumn({ name: 'o_player_id' })
  oPlayer!: PlayerEntity | null;

  @Column({ type: 'varchar' })
  status!: GameStatus;

  @Column({ type: 'varchar', length: 9, transformer: boardColumn })
  board!: Board;

  @Column({ name: 'next_turn', type: 'varchar', length: 1 })
  nextTurn!: Mark;

  @Column({ type: 'varchar', nullable: true })
  result!: GameResult;

  @Column({ type: 'varchar', length: 1, nullable: true })
  winner!: Mark | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @Column({ name: 'finished_at', type: 'datetime', nullable: true })
  finishedAt!: Date | null;
}
