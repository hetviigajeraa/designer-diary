import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  WHATSAPP_BUSINESS_NUMBER: z.string().optional(),
  WHATSAPP_BUSINESS_NAME: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('\nBackend configuration is incomplete. Check backend/.env (see .env.example and docs/SETUP.md):');
  for (const issue of parsed.error.issues) console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

export const config = {
  ...parsed.data,
  origins: parsed.data.FRONTEND_URL.split(',').map((o) => o.trim().replace(/\/$/, '')),
};
