import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { QueryService } from './query.service';
import { QueryDto } from './query.dto';
import { AuditService } from '../audit/audit.service';

@Controller()
export class QueryController {
  private readonly logger = new Logger(QueryController.name);

  constructor(
    private readonly queryService: QueryService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * POST /api/query
   * Accepts a natural language query and returns SQL results
   */
  @Post('query')
  @HttpCode(HttpStatus.OK)
  async processQuery(@Body() dto: QueryDto) {
    this.logger.log(`Received query: "${dto.query}"`);
    return this.queryService.processQuery(dto);
  }

  /**
   * GET /api/audit
   * Returns the audit log of all queries
   */
  @Get('audit')
  async getAuditLog() {
    return this.auditService.getAll();
  }

  /**
   * GET /api/health
   * Health check endpoint
   */
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'AI Data Assistant',
      security: 'Hex-Analytica ACTIVE',
      timestamp: new Date().toISOString(),
    };
  }
}
