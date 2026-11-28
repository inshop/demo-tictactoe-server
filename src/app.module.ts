import { Module } from '@nestjs/common';
import { SettingsModule } from './configuration/settings.module';
import { HttpApiModule } from './transport/http-api.module';

@Module({ imports: [SettingsModule, HttpApiModule] })
export class AppModule {}
