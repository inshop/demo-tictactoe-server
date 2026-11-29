import { Module } from '@nestjs/common';
import { ServicesModule } from '../../application/services.module';
import { GameGateway } from './game.gateway';
import { LeaveTimers } from './leave-timers';

@Module({
  imports: [ServicesModule],
  providers: [GameGateway, LeaveTimers],
})
export class RealtimeModule {}
