import { Module } from '@nestjs/common';
import { HealthController } from './app.controller';
import { CardDataModule } from './card-data/card-data.module';

@Module({
  imports: [CardDataModule],
  controllers: [HealthController],
})
export class AppModule {}
