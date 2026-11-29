import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { databaseOptions } from './database-options';

interface Named {
  name: string;
}

describe('databaseOptions migrations', () => {
  let dataSource: DataSource | undefined;
  let databasePath: string;

  beforeEach(() => {
    databasePath = join(
      mkdtempSync(join(tmpdir(), 'tictactoe-migration-')),
      'missing',
      'test.sqlite',
    );
  });

  afterEach(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
    dataSource = undefined;
  });

  async function open(): Promise<DataSource> {
    dataSource = await new DataSource(
      databaseOptions(databasePath),
    ).initialize();
    return dataSource;
  }

  async function columns(source: DataSource, table: string): Promise<string[]> {
    const rows: Named[] = await source.query(`PRAGMA table_info(${table})`);
    return rows.map((row) => row.name);
  }

  it('creates the players and games tables on a fresh database', async () => {
    const source = await open();

    expect(await columns(source, 'players')).toEqual([
      'id',
      'name',
      'token_hash',
      'created_at',
    ]);
    expect(await columns(source, 'games')).toEqual([
      'id',
      'x_player_id',
      'o_player_id',
      'status',
      'board',
      'next_turn',
      'result',
      'winner',
      'created_at',
      'finished_at',
    ]);
  });

  it('records one migration and runs none on a second initialize', async () => {
    const first = await open();
    const ran: Named[] = await first.query('SELECT name FROM migrations');
    await first.destroy();

    const second = await open();
    const again: Named[] = await second.query('SELECT name FROM migrations');

    expect(ran).toEqual([{ name: 'CreatePlayersAndGames1764288000000' }]);
    expect(again).toEqual(ran);
  });
});
