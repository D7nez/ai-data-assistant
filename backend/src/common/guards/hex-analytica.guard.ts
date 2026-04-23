/**
 * Hex-Analytica — Read-Only SQL Validation Layer
 *
 * This component is the security backbone of the AI Data Assistant.
 * It ensures that only SELECT queries are ever executed against the database,
 * blocking any DDL, DML, or other potentially destructive SQL operations.
 */
export class HexAnalytica {
  // Blocked SQL keywords that could modify or damage the database
  private static readonly BLOCKED_PATTERNS: RegExp[] = [
    /\bINSERT\b/i,
    /\bUPDATE\b/i,
    /\bDELETE\b/i,
    /\bDROP\b/i,
    /\bCREATE\b/i,
    /\bALTER\b/i,
    /\bTRUNCATE\b/i,
    /\bREPLACE\b/i,
    /\bMERGE\b/i,
    /\bUPSERT\b/i,
    /\bEXECUTE\b/i,
    /\bEXEC\b/i,
    /\bCALL\b/i,
    /\bGRANT\b/i,
    /\bREVOKE\b/i,
    /\bCOMMIT\b/i,
    /\bROLLBACK\b/i,
    /\bSAVEPOINT\b/i,
    /\bLOCK\b/i,
    /\bUNLOCK\b/i,
    /--/,                        // SQL comment injection
    /\/\*/,                      // Block comment injection
    /;\s*\w/,                    // Statement chaining
    /\bxp_\w+/i,                 // Extended stored procedures (MSSQL)
    /\bINFORMATION_SCHEMA\b/i,   // Schema enumeration
    /\bpg_\w+/i,                 // PostgreSQL system functions
    /\bINTO\s+OUTFILE\b/i,       // MySQL file export
    /\bINTO\s+DUMPFILE\b/i,      // MySQL dump
    /\bLOAD\s+DATA\b/i,          // MySQL file load
  ];

  /**
   * Validates that a SQL query is safe to execute (SELECT only).
   * Returns a validation result with details on any violations found.
   */
  static validate(sql: string): HexAnalyticaResult {
    const trimmed = sql.trim();

    // Must start with SELECT
    if (!/^SELECT\b/i.test(trimmed)) {
      return {
        safe: false,
        violations: ['Query must begin with SELECT. Non-SELECT operations are forbidden.'],
        riskLevel: 'CRITICAL',
      };
    }

    const violations: string[] = [];

    // Check against all blocked patterns
    for (const pattern of this.BLOCKED_PATTERNS) {
      if (pattern.test(trimmed)) {
        violations.push(`Blocked pattern detected: ${pattern.toString()}`);
      }
    }

    if (violations.length > 0) {
      return {
        safe: false,
        violations,
        riskLevel: 'HIGH',
      };
    }

    // Check for suspiciously long queries (possible injection)
    if (trimmed.length > 2000) {
      return {
        safe: false,
        violations: ['Query exceeds maximum allowed length (2000 chars).'],
        riskLevel: 'MEDIUM',
      };
    }

    return {
      safe: true,
      violations: [],
      riskLevel: 'NONE',
    };
  }

  /**
   * Sanitizes SQL by stripping any trailing semicolons and extra whitespace
   */
  static sanitize(sql: string): string {
    return sql.trim().replace(/;+$/, '').trim();
  }
}

export interface HexAnalyticaResult {
  safe: boolean;
  violations: string[];
  riskLevel: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}
