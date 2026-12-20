import { Module } from '@nestjs/common';
import { DriftEngineModule } from '../drift-engine/drift-engine.module';
import { SnapshotsModule } from '../snapshots/snapshots.module';
import { GatekeeperController } from './gatekeeper.controller';
import { GatekeeperService } from './gatekeeper.service';

@Module({
  imports: [DriftEngineModule, SnapshotsModule],
  controllers: [GatekeeperController],
  providers: [GatekeeperService],
  exports: [GatekeeperService],
})
export class GatekeeperModule {}
