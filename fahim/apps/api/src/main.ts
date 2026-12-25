import { buildApp } from './app.ts';
import { readConfig } from './config.ts';
import { connect } from './database.ts';

try {
  const config = readConfig(process.env);
  const database = connect(config.database, (error) => app.log.warn({ reason: error.message }, 'database problem'));
  const app = buildApp(database, { level: config.logLevel });
  await app.listen(config.api);

  const stop = async () => {
    await app.close();
    await database.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
