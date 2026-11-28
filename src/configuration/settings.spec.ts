import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { readSettings, type Settings } from './settings';
import { SettingsModule } from './settings.module';

describe('readSettings', () => {
  it('uses the defaults when nothing is set', () => {
    expect(readSettings({})).toEqual({
      port: 3001,
      webOrigin: 'http://localhost:3000',
      databasePath: './data/tictactoe.sqlite',
      leaveGraceMs: 5000,
    });
  });

  it('takes every value from the environment', () => {
    expect(
      readSettings({
        PORT: '4000',
        WEB_ORIGIN: 'https://play.example',
        DATABASE_PATH: '/tmp/game.sqlite',
        LEAVE_GRACE_MS: '250',
      }),
    ).toEqual({
      port: 4000,
      webOrigin: 'https://play.example',
      databasePath: '/tmp/game.sqlite',
      leaveGraceMs: 250,
    });
  });

  it.each(['abc', '-1', '1.5', ''])('rejects PORT "%s"', (port) => {
    expect(() => readSettings({ PORT: port })).toThrow(/PORT/);
  });

  it('rejects an invalid LEAVE_GRACE_MS', () => {
    expect(() => readSettings({ LEAVE_GRACE_MS: 'soon' })).toThrow(
      /LEAVE_GRACE_MS/,
    );
  });
});

describe('SettingsModule', () => {
  const saved = { ...process.env };

  afterEach(() => {
    process.env = { ...saved };
  });

  it('serves the environment overrides through ConfigService', async () => {
    process.env.PORT = '4010';
    process.env.WEB_ORIGIN = 'https://play.example';
    const moduleRef = await Test.createTestingModule({
      imports: [SettingsModule],
    }).compile();
    const config = moduleRef.get<ConfigService, ConfigService<Settings, true>>(
      ConfigService,
    );

    expect(config.get('port', { infer: true })).toBe(4010);
    expect(config.get('webOrigin', { infer: true })).toBe(
      'https://play.example',
    );
    expect(config.get('leaveGraceMs', { infer: true })).toBe(5000);
  });
});
