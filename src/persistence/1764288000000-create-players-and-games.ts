import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePlayersAndGames1764288000000 implements MigrationInterface {
  name = 'CreatePlayersAndGames1764288000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE players (
        id varchar PRIMARY KEY NOT NULL,
        name varchar(20) NOT NULL,
        token_hash varchar(64) NOT NULL UNIQUE,
        created_at datetime NOT NULL DEFAULT (datetime('now'))
      )
    `);
    await queryRunner.query(`
      CREATE TABLE games (
        id varchar PRIMARY KEY NOT NULL,
        x_player_id varchar NOT NULL REFERENCES players (id),
        o_player_id varchar NULL REFERENCES players (id),
        status varchar NOT NULL
          CHECK (status IN ('waiting', 'active', 'finished', 'abandoned')),
        board varchar(9) NOT NULL,
        next_turn varchar(1) NOT NULL CHECK (next_turn IN ('X', 'O')),
        result varchar NULL CHECK (result IN ('win', 'draw')),
        winner varchar(1) NULL CHECK (winner IN ('X', 'O')),
        created_at datetime NOT NULL DEFAULT (datetime('now')),
        finished_at datetime NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_games_status_finished_at ON games (status, finished_at)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX idx_games_status_finished_at');
    await queryRunner.query('DROP TABLE games');
    await queryRunner.query('DROP TABLE players');
  }
}
