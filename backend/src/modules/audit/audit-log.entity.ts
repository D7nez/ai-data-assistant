import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'natural_query', type: 'text' })
  naturalQuery: string;

  @Column({ name: 'generated_sql', type: 'text' })
  generatedSql: string;

  @Column({ type: 'varchar', length: 20, default: 'SUCCESS' })
  status: 'SUCCESS' | 'ERROR' | 'BLOCKED';

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string;

  @Column({ name: 'query_fingerprint', type: 'varchar', length: 64 })
  queryFingerprint: string;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  confidence: number;

  @Column({ name: 'rows_returned', type: 'integer', default: 0 })
  rowsReturned: number;

  @Column({ name: 'execution_time_ms', type: 'integer', default: 0 })
  executionTimeMs: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
