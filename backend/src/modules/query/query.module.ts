import { Module } from '@nestjs/common';
import { QueryController } from './query.controller';
import { QueryService } from './query.service';
import { GroqService } from './groq.service';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  controllers: [QueryController],
  providers: [QueryService, GroqService],
})
export class QueryModule {}
