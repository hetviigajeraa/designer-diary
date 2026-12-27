import { app } from './app.js';
import { config } from './config.js';
import { db } from './lib/supabase.js';

app.listen(config.PORT, () => console.log(`Designer Diary API listening on port ${config.PORT}`));

// Return stock from expired, unpaid reservations
const release = async () => {
  const { error } = await db.rpc('release_expired_orders');
  if (error) console.error('Reservation release failed:', error.message);
};
void release();
setInterval(release, 15 * 60_000).unref();
