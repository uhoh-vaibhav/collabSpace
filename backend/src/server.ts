import { app } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDB();
  app.listen(env.PORT, () => console.log(`API running on port ${env.PORT}`));
} catch (error) {
  console.error('Startup failed:', error);
  process.exit(1);
}
