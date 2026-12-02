import { z } from 'zod';

// Load .env for local runs. Variables already present in the environment (CI, Docker, a shell)
// are never overridden by the file.
try {
  process.loadEnvFile();
} catch {
  // no .env file: rely on the real environment
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1, 'is required, e.g. postgresql://user:password@localhost:5433/core_db'),
  TEST_DATABASE_URL: z.string().min(1).optional(),

  // RSA private key (PEM) that signs access tokens. "\n" escapes are accepted. Optional outside
  // production: a throwaway key is generated at startup (sessions then survive restarts through the
  // refresh cookie). Required in production, where the public half is published at /.well-known/jwks.json.
  JWT_PRIVATE_KEY: z.string().min(1).optional(),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  // Send the refresh cookie over HTTPS only. Defaults to true in production, false otherwise.
  COOKIE_SECURE: z.stringbool().optional(),
  // Brute-force protection: attempts per IP per 15 minutes on login, sign-up and password reset.
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  // How many reverse proxies (nginx, a load balancer) sit in front of the API. Needed for correct client IPs.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  // Where the web app lives. Password reset emails link to APP_URL/reset-password.
  APP_URL: z.url({ message: 'must be a URL, e.g. https://chronicare.example' }).default('http://localhost:5173'),
  // Outgoing email, e.g. smtps://user:password@smtp.example.com:465. Without it, emails are not sent:
  // in development they are printed to the log instead, so the reset flow can still be tried.
  SMTP_URL: z.url({ message: 'must be a URL, e.g. smtps://user:password@smtp.example.com:465' }).optional(),
  MAIL_FROM: z.string().min(1).default('ChroniCare <no-reply@chronicare.example>'),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  const env = parsed.data;

  if (env.NODE_ENV === 'production' && !env.JWT_PRIVATE_KEY) {
    throw new Error('Invalid environment configuration:\n  - JWT_PRIVATE_KEY: is required in production');
  }

  if (env.NODE_ENV === 'test') {
    // Tests wipe tables, so they must never run against the development database.
    if (env.TEST_DATABASE_URL) {
      return { ...env, DATABASE_URL: env.TEST_DATABASE_URL };
    }
    if (source.CI !== 'true') {
      throw new Error(
        'Refusing to run tests against DATABASE_URL. Set TEST_DATABASE_URL to a separate test database ' +
          '(see .env.example).',
      );
    }
  }
  return env;
}

// The runtime settings the app needs, separated from raw environment variables.
export interface AppConfig {
  accessTokenTtlSeconds: number;
  refreshTokenTtlDays: number;
  cookieSecure: boolean;
  authRateLimitMax: number;
  trustProxy: number;
  /** The web app's origin, without a trailing slash. */
  appUrl: string;
}

export function buildConfig(env: Env): AppConfig {
  return {
    accessTokenTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
    refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
    cookieSecure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    authRateLimitMax: env.AUTH_RATE_LIMIT_MAX,
    trustProxy: env.TRUST_PROXY,
    appUrl: env.APP_URL.replace(/\/+$/, ''),
  };
}
