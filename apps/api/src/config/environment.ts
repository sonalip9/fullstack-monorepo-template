import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export const DEFAULT_PORT = 3000;
export const DEFAULT_CORS_ORIGIN = 'http://localhost:3001';

const postgresUrl = {
  protocols: ['postgres', 'postgresql'],
  require_protocol: true,
  require_tld: false,
};

/** Everything the API reads from the environment. Nest's ConfigModule checks it at startup. */
export class EnvironmentVariables {
  @IsUrl(postgresUrl)
  DATABASE_URL!: string;

  @IsOptional()
  @IsUrl(postgresUrl)
  DIRECT_URL?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = DEFAULT_PORT;

  @IsString()
  @IsNotEmpty()
  CORS_ORIGIN: string = DEFAULT_CORS_ORIGIN;
}

/**
 * The `validate` option of `ConfigModule.forRoot`. The rules live in the decorators above.
 * class-validator's default messages name the variable and never print its value.
 */
export function validate(config: Record<string, unknown>): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config);
  const errors = validateSync(env, { stopAtFirstError: true });
  if (errors.length > 0) {
    const problems = errors.flatMap((error) => Object.values(error.constraints ?? {}));
    throw new Error(
      `Invalid environment: ${problems.join('; ')}. See apps/api/.env.example or run through Doppler.`,
    );
  }
  return env;
}
