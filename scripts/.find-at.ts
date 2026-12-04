import { loadConfig } from '../src/config';
import { Database } from '../src/db';
import { Logger } from '../src/logger';
(async () => {
  const config = loadConfig();
  const db: any = new Database(config, new Logger('error'));
  await db.init();
  const t = (n: string) => `\`${db.dbName}\`.\`${db.prefix}${n}\``;
  const hex = '[0-9A-F]{32}';
  const msgs = await db.q(`SELECT id, scene, author_name AS a, LEFT(content,160) AS c FROM ${t('messages')} WHERE content REGEXP ? ORDER BY id DESC LIMIT 10`, ['@[0-9A-F]{32}']);
  console.log('messages with @openid:', msgs.length);
  console.log(msgs);
  const any = await db.q(`SELECT id, author_name AS a, LEFT(content,160) AS c FROM ${t('messages')} WHERE content REGEXP ? ORDER BY id DESC LIMIT 10`, [hex]);
  console.log('messages with any 32-hex:', any.length);
  console.log(any);
  const evs = await db.q(`SELECT id, event_type AS t, LEFT(summary,160) AS s FROM ${t('events')} WHERE summary REGEXP ? ORDER BY id DESC LIMIT 10`, ['@[0-9A-F]{32}']);
  console.log('events with @openid:', evs.length, evs);
  await db.close();
})();
