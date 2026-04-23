import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Groq from 'groq-sdk';

export interface GroqSQLResult {
  sql: string;
  explanation: string;
  confidence: number;
}

@Injectable()
export class GroqService {
  private readonly logger = new Logger(GroqService.name);
  private groq: Groq;

  private readonly SCHEMA_CONTEXT = `
You are an expert SQL assistant. You work with a PostgreSQL database with these tables:

TABLE: users
  - id (SERIAL PRIMARY KEY)
  - name (VARCHAR)
  - city (VARCHAR)
  - email (VARCHAR UNIQUE)
  - "createdAt" (TIMESTAMP)

TABLE: orders
  - id (SERIAL PRIMARY KEY)
  - "userId" (INTEGER REFERENCES users)
  - amount (DECIMAL)
  - status (VARCHAR: 'pending' or 'completed')
  - "createdAt" (TIMESTAMP)

IMPORTANT RULES:
1. Use double quotes for camelCase columns: "createdAt", "userId"
2. Return ONLY a valid JSON object with exactly two keys: "sql" and "explanation"
3. The "sql" value must be a valid PostgreSQL SELECT query only
4. The "explanation" value must be a clear 1-2 sentence description of what the query does
5. Never use INSERT, UPDATE, DELETE, DROP, CREATE, ALTER, TRUNCATE
6. For date filtering use: EXTRACT(YEAR FROM "createdAt") = 2025
7. Always use JOIN when combining users and orders data
`;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('GROQ_API_KEY');
    this.groq = new Groq({ apiKey });
  }

  async generateSQL(naturalLanguageQuery: string): Promise<GroqSQLResult> {
    try {
      this.logger.log(`Generating SQL using Groq for: "${naturalLanguageQuery}"`);

      const chatCompletion = await this.groq.chat.completions.create({
        messages: [
          { role: 'system', content: this.SCHEMA_CONTEXT },
          {
            role: 'user',
            content: `Convert this to SQL and return JSON with "sql" and "explanation" keys: "${naturalLanguageQuery}"`,
          },
        ],
        model: 'llama-3.3-70b-versatile',
        response_format: { type: 'json_object' },
        temperature: 0.1,
        max_tokens: 1024,
      });

      const responseContent =
        chatCompletion.choices[0]?.message?.content || '{}';

      const cleanJson = responseContent
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();

      const parsedResponse = JSON.parse(cleanJson);

      const cleanSQL = (parsedResponse.sql || '').trim();
      const explanation = (parsedResponse.explanation || '').trim();
      const confidence = this.calculateConfidence(naturalLanguageQuery, cleanSQL);

      this.logger.log(`Generated SQL: ${cleanSQL}`);
      this.logger.log(`Confidence: ${confidence}`);

      return { sql: cleanSQL, explanation, confidence };
    } catch (error) {
      this.logger.error(`Groq Error: ${error.message}`);

      if (error.message?.includes('429')) {
        throw new Error('Rate limit exceeded. Please wait a moment and try again.');
      }

      throw new Error(`AI service error: ${error.message}`);
    }
  }

  private calculateConfidence(query: string, sql: string): number {
    let score = 0.6;
    if (/^SELECT\b/i.test(sql)) score += 0.1;
    if (sql.toLowerCase().includes('from')) score += 0.1;
    const q = query.toLowerCase();
    if (q.includes('total') && sql.toLowerCase().includes('sum')) score += 0.1;
    if (q.includes('count') && sql.toLowerCase().includes('count')) score += 0.1;
    if (q.includes('average') && sql.toLowerCase().includes('avg')) score += 0.05;
    if (q.includes('group') && sql.toLowerCase().includes('group by')) score += 0.05;
    return Math.min(0.98, Math.max(0.4, Math.round(score * 100) / 100));
  }
}
