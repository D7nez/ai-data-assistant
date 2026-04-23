import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from './audit-log.entity';

export interface AuditLogDto {
  naturalQuery: string;
  generatedSql: string;
  status: 'SUCCESS' | 'ERROR' | 'BLOCKED';
  errorMessage?: string;
  queryFingerprint: string;
  confidence: number;
  rowsReturned: number;
  executionTimeMs: number;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private auditRepo: Repository<AuditLog>,
  ) {}

  async log(dto: AuditLogDto): Promise<void> {
    try {
      const entry = this.auditRepo.create({
        naturalQuery: dto.naturalQuery,
        generatedSql: dto.generatedSql,
        status: dto.status,
        errorMessage: dto.errorMessage,
        queryFingerprint: dto.queryFingerprint,
        confidence: dto.confidence,
        rowsReturned: dto.rowsReturned,
        executionTimeMs: dto.executionTimeMs,
      });
      await this.auditRepo.save(entry);
      this.logger.log(`Audit logged: [${dto.status}] ${dto.naturalQuery}`);
    } catch (err) {
      this.logger.error(`Failed to write audit log: ${err.message}`);
    }
  }

  async getAll(): Promise<AuditLog[]> {
    return this.auditRepo.find({
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }
}
