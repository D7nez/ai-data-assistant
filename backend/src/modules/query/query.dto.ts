import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

export class QueryDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3, { message: 'Query must be at least 3 characters long' })
  @MaxLength(500, { message: 'Query must not exceed 500 characters' })
  query: string;
}
