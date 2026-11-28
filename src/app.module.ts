import { Module } from '@nestjs/common';
import { SettingsModule } from './configuration/settings.module';
import { DatabaseModule } from './persistence/database.module';
import { HttpApiModule } from './transport/http-api.module';

@Module({ imports: [SettingsModule, DatabaseModule, HttpApiModule] })
export class AppModule {}
