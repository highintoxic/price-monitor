import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  ADMIN_USERNAME: z.string().min(1),
  ADMIN_PASSWORD: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  DEFAULT_PINCODE: z.string().regex(/^\d{6}$/).default('395007'),
});

export type AppConfig = {
  nodeEnv: 'development' | 'test' | 'production';
  adminUsername: string;
  adminPassword: string;
  sessionSecret: string;
  databaseUrl: string;
  redisUrl: string;
  defaultPincode: string;
};

export function loadConfig(env: NodeJS.ProcessEnv): AppConfig {
  const parsed = envSchema.parse(env);
  return {
    nodeEnv: parsed.NODE_ENV,
    adminUsername: parsed.ADMIN_USERNAME,
    adminPassword: parsed.ADMIN_PASSWORD,
    sessionSecret: parsed.SESSION_SECRET,
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    defaultPincode: parsed.DEFAULT_PINCODE,
  };
}
