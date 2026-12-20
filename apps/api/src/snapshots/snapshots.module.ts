import { Module } from '@nestjs/common';
import { BaselinesController } from './baselines.controller';
import { SnapshotsController } from './snapshots.controller';
import { SnapshotsService } from './snapshots.service';

@Module({
  controllers: [SnapshotsController, BaselinesController],
  providers: [SnapshotsService],
  exports: [SnapshotsService],
})
export class SnapshotsModule {}
