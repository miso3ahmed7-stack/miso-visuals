import { useCallback, useEffect, useState } from 'react';
import { HealthResponse } from '@fahim/contracts';

type Check = { state: 'loading' } | { state: 'offline' } | { state: 'ready'; health: HealthResponse };

async function checkHealth(): Promise<Check> {
  try {
    const response = await fetch('/api/v1/health');
    const health = HealthResponse.safeParse(await response.json()); // 503 also carries a health report
    return health.success ? { state: 'ready', health: health.data } : { state: 'offline' };
  } catch {
    return { state: 'offline' };
  }
}

/** Phase 1 only: shows that the three parts of the project can talk to each other. */
export function StatusPage() {
  const [check, setCheck] = useState<Check>({ state: 'loading' });
  const refresh = useCallback(async () => setCheck(await checkHealth()), []);
  useEffect(() => void refresh(), [refresh]);

  const api = check.state === 'loading' ? 'wait' : check.state === 'ready' ? 'ok' : 'bad';
  const database = check.state === 'ready' ? (check.health.database === 'up' ? 'ok' : 'bad') : api;
  const allGood = api === 'ok' && database === 'ok';
  const title = api === 'wait' ? 'بنتأكد إن كل حاجة شغالة' : allGood ? 'كل حاجة شغالة' : 'فيه جزء مش شغال';

  return (
    <main>
      <h1>فاهم</h1>
      <p role="status">{title}</p>
      <ul>
        <Row name="الواجهة" status="ok" />
        <Row name="السيرفر" status={api} help="ارجع للـTerminal وشوف آخر رسالة حمرا." />
        <Row name="الداتابيز" status={database} help="اتأكد إن Docker Desktop مفتوح." />
      </ul>
      {!allGood && api !== 'wait' && <button onClick={() => void refresh()}>افحص تاني</button>}
    </main>
  );
}

const LABEL = { ok: 'شغال', bad: 'مش شغال', wait: 'بنفحص…' };

function Row({ name, status, help }: { name: string; status: keyof typeof LABEL; help?: string }) {
  return (
    <li className={status}>
      <strong>{name}</strong>
      <span>{LABEL[status]}</span>
      {status === 'bad' && help && <small>{help}</small>}
    </li>
  );
}
