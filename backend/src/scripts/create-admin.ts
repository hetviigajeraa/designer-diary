/** Creates a dedicated administrator account. Usage: set ADMIN_EMAIL and ADMIN_PASSWORD, then npm run create-admin */
import { db } from '../lib/supabase.js';

const email = process.env.ADMIN_EMAIL?.trim();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  console.error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in backend/.env');
  process.exit(1);
}
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (error || !data.user) {
  console.error(`Could not create the account: ${error?.message}. Use an email that is not already a customer.`);
  process.exit(1);
}
await db.from('user_roles').delete().eq('user_id', data.user.id);
const role = await db.from('user_roles').insert({ user_id: data.user.id, role: 'admin' });
if (role.error) { console.error(role.error.message); process.exit(1); }
console.log(`Administrator created: ${email}. Sign in at /admin/login, then remove ADMIN_PASSWORD from .env.`);
