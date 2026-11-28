import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { readSettings } from './settings';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [() => readSettings(process.env)],
    }),
  ],
})
export class SettingsModule {}
