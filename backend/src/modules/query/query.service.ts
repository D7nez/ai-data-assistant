import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';
import { GroqService } from './groq.service';
import { AuditService } from '../audit/audit.service';
import { HexAnalytica } from '../../common/guards/hex-analytica.guard';
import { QueryDto } from './query.dto';

@Injectable()
export class QueryService {
  private readonly logger = new Logger(QueryService.name);

  constructor(
    @InjectDataSource() private dataSource: DataSource,
    private groqService: GroqService,
    private auditService: AuditService,
  ) {}

  async processQuery(dto: QueryDto) {
    const startTime = Date.now();
    let generatedSQL = '', explanation = '', confidence = 0;

    try {
      // Step 1: NLQ → SQL via Groq
      const groqResult = await this.groqService.generateSQL(dto.query);
      generatedSQL = groqResult.sql;
      explanation = groqResult.explanation;
      confidence = groqResult.confidence;

      // Step 2: Hex-Analytica security validation
      const sanitizedSQL = HexAnalytica.sanitize(generatedSQL);
      const securityResult = HexAnalytica.validate(sanitizedSQL);

      if (!securityResult.safe) {
        this.logger.warn(`Hex-Analytica blocked: ${securityResult.violations.join(', ')}`);
        await this.auditService.log({
          naturalQuery: dto.query,
          generatedSql: sanitizedSQL,
          status: 'BLOCKED',
          errorMessage: `Hex-Analytica: ${securityResult.violations.join('; ')}`,
          queryFingerprint: this.fingerprint(sanitizedSQL),
          confidence,
          rowsReturned: 0,
          executionTimeMs: Date.now() - startTime,
        });
        throw new BadRequestException({
          message: 'Query blocked by Hex-Analytica security layer',
          violations: securityResult.violations,
          riskLevel: securityResult.riskLevel,
        });
      }

      // Step 3: Execute SQL
      const results = await this.dataSource.query(sanitizedSQL);
      const fingerprint = this.fingerprint(sanitizedSQL);
      const executionTime = Date.now() - startTime;

      // Step 4: Audit log
      await this.auditService.log({
        naturalQuery: dto.query,
        generatedSql: sanitizedSQL,
        status: 'SUCCESS',
        queryFingerprint: fingerprint,
        confidence,
        rowsReturned: results.length,
        executionTimeMs: executionTime,
      });

      return {
        sql: sanitizedSQL,
        results,
        explanation,
        query_fingerprint: fingerprint,
        confidence,
        rows_returned: results.length,
        execution_time_ms: executionTime,
        security_check: { passed: true, component: 'Hex-Analytica' },
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;

      if (generatedSQL) {
        await this.auditService.log({
          naturalQuery: dto.query,
          generatedSql: generatedSQL,
          status: 'ERROR',
          errorMessage: error.message,
          queryFingerprint: this.fingerprint(generatedSQL),
          confidence,
          rowsReturned: 0,
          executionTimeMs: Date.now() - startTime,
        });
      }

      throw new InternalServerErrorException(`Failed to process query: ${error.message}`);
    }
  }

  private fingerprint(sql: string): string {
    const normalized = sql.toLowerCase().replace(/\s+/g, ' ').trim();
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }
}
