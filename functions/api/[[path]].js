const MAX_TEXT_LENGTH = 500;
const MAX_EMAIL_LENGTH = 320;
const MAX_ACCOUNTS_IMPORT = 10000;
const MAX_RECORDS_IMPORT = 50000;
const CHUNK_SIZE = 80;

const ID_RE = /^[a-zA-Z0-9_-]{1,200}$/;
const RESULT_OK = new Set(['FCO', '碎', 'PCO']);

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function sanitizeRecordId(val) {
  if (typeof val !== 'string' || val.length === 0 || val.length > 200) return 'id is required and must be <= 200 chars';
  if (!ID_RE.test(val)) return 'id contains invalid characters';
  return null;
}

function textField(value, max) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return undefined;
  return value.slice(0, max);
}

function intField(value, min, max, fallback, nullable = false) {
  if (value === undefined || value === null || value === '') {
    return nullable ? null : fallback;
  }
  let n = value;
  if (typeof n === 'string' && /^-?\d+$/.test(n.trim())) n = Number(n.trim());
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) return undefined;
  return n;
}

function boolField(value) {
  if (value === undefined || value === null || value === '') return false;
  if (typeof value === 'boolean') return value;
  if (value === 0 || value === 1) return value === 1;
  if (value === '0' || value === 'false') return false;
  if (value === '1' || value === 'true') return true;
  return null;
}

function timerEndField(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 64 || Number.isNaN(Date.parse(value))) return undefined;
  return value;
}

function normalizeAccount(raw, requireId) {
  if (!isPlainObject(raw)) return { error: 'Invalid account data' };
  if (requireId) {
    const idErr = sanitizeRecordId(raw.id);
    if (idErr) return { error: idErr };
  }
  const email = textField(raw.email, MAX_EMAIL_LENGTH);
  const accountId = textField(raw.accountId, MAX_TEXT_LENGTH);
  const nickname = textField(raw.nickname, MAX_TEXT_LENGTH);
  const device = textField(raw.device, MAX_TEXT_LENGTH);
  if (email === undefined || accountId === undefined || nickname === undefined || device === undefined) {
    return { error: 'Invalid account data' };
  }
  if (!raw.id || !email || !accountId) {
    return { error: 'id, email, and accountId are required' };
  }
  const objektCount = intField(raw.objektCount, 0, 1e9, 0);
  if (objektCount === undefined) return { error: 'objektCount must be a non-negative integer' };
  const spinCount = intField(raw.spinCount, 0, 1e6, 0);
  if (spinCount === undefined) return { error: 'spinCount must be a non-negative integer' };
  const timerEnd = timerEndField(raw.timerEnd);
  if (timerEnd === undefined) return { error: 'timerEnd must be a valid date' };
  const timerDuration = intField(raw.timerDuration, 0, 1e12, null, true);
  if (timerDuration === undefined) return { error: 'timerDuration must be a non-negative integer' };
  const disabled = boolField(raw.disabled);
  if (disabled === null) return { error: 'disabled must be a boolean' };

  return {
    value: {
      id: raw.id,
      email: email.slice(0, MAX_EMAIL_LENGTH),
      accountId: accountId.slice(0, MAX_TEXT_LENGTH),
      nickname,
      objektCount,
      device,
      spinCount,
      timerEnd,
      timerDuration,
      disabled: disabled ? 1 : 0,
    },
  };
}

function normalizeRecord(raw, requireId) {
  if (!isPlainObject(raw)) return { error: 'Invalid record data' };
  if (requireId) {
    const idErr = sanitizeRecordId(raw.id);
    if (idErr) return { error: idErr };
  }
  const { accountId, time, result } = raw;
  if (!raw.id || !accountId || !time || !result) {
    return { error: 'id, accountId, time, and result are required' };
  }
  if (typeof accountId !== 'string' || accountId.length > 200 || !ID_RE.test(accountId)) {
    return { error: 'accountId contains invalid characters' };
  }
  if (typeof time !== 'string' || time.length > 64 || Number.isNaN(Date.parse(time))) {
    return { error: 'time must be a valid date' };
  }
  if (!RESULT_OK.has(result)) {
    return { error: 'result must be one of FCO, 碎, PCO' };
  }
  const hasPCO = boolField(raw.hasPCO);
  if (hasPCO === null) return { error: 'hasPCO must be a boolean' };
  const pcoPosition = intField(raw.pcoPosition, 1, 16, null, true);
  if (pcoPosition === undefined) {
    return { error: 'pcoPosition must be an integer between 1 and 16' };
  }
  return {
    value: {
      id: raw.id,
      accountId,
      time,
      result,
      hasPCO: hasPCO ? 1 : 0,
      pcoPosition,
    },
  };
}

function accountInsertStmt(db, acc) {
  return db.prepare(
    'INSERT INTO accounts (id, email, accountId, nickname, objektCount, device, spinCount, timerEnd, timerDuration, disabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(
    acc.id,
    acc.email,
    acc.accountId,
    acc.nickname,
    acc.objektCount,
    acc.device,
    acc.spinCount,
    acc.timerEnd,
    acc.timerDuration,
    acc.disabled ? 1 : 0
  );
}

function recordInsertStmt(db, rec) {
  return db.prepare(
    'INSERT INTO records (id, accountId, time, result, hasPCO, pcoPosition) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(rec.id, rec.accountId, rec.time, rec.result, rec.hasPCO ? 1 : 0, rec.pcoPosition ?? null);
}

async function runChunks(db, stmts) {
  for (let i = 0; i < stmts.length; i += CHUNK_SIZE) {
    await db.batch(stmts.slice(i, i + CHUNK_SIZE));
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const method = request.method;
  const path = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');

  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
  const parseBody = async () => {
    try {
      const parsed = await request.json();
      return { body: parsed };
    } catch {
      return { error: json({ error: 'Invalid JSON' }, 400) };
    }
  };

  try {
    const parts = path.split('/');
    const resource = parts[0];
    const id = parts[1];

    // GET /api/data
    if (method === 'GET' && resource === 'data') {
      const [accountsRes, recordsRes] = await Promise.all([
        env.DB.prepare('SELECT * FROM accounts ORDER BY id').all(),
        env.DB.prepare('SELECT * FROM records ORDER BY time').all(),
      ]);
      return json({
        accounts: accountsRes.results || [],
        records: recordsRes.results || [],
      });
    }

    // POST /api/data — full data sync (backup import)
    if (method === 'POST' && resource === 'data') {
      const parsed = await parseBody();
      if (parsed.error) return parsed.error;
      const body = parsed.body;

      if (!isPlainObject(body) || !Array.isArray(body.accounts) || !Array.isArray(body.records)) {
        return json({ error: 'Invalid format: accounts and records arrays required' }, 400);
      }
      if (body.accounts.length > MAX_ACCOUNTS_IMPORT || body.records.length > MAX_RECORDS_IMPORT) {
        return json({ error: 'Too many items in import payload' }, 400);
      }

      // Import path uses the same validation rules as incremental CRUD:
      // invalid accounts/records are dropped, duplicates are ignored, and
      // records must reference an account present in the payload.
      const accounts = [];
      const accountIds = new Set();
      for (const raw of body.accounts) {
        const norm = normalizeAccount(raw, true);
        if (norm.error) continue;
        if (accountIds.has(norm.value.id)) continue;
        accountIds.add(norm.value.id);
        accounts.push(norm.value);
      }
      const records = [];
      const recordIds = new Set();
      for (const raw of body.records) {
        const norm = normalizeRecord(raw, true);
        if (norm.error) continue;
        if (!accountIds.has(norm.value.accountId)) continue;
        if (recordIds.has(norm.value.id)) continue;
        recordIds.add(norm.value.id);
        records.push(norm.value);
      }

      // Snapshot current data so a mid-import failure can roll back.
      const [oldAccountsRes, oldRecordsRes] = await Promise.all([
        env.DB.prepare('SELECT * FROM accounts').all(),
        env.DB.prepare('SELECT * FROM records').all(),
      ]);
      const oldAccounts = oldAccountsRes.results || [];
      const oldRecords = oldRecordsRes.results || [];

      try {
        await env.DB.batch([
          env.DB.prepare('DELETE FROM records'),
          env.DB.prepare('DELETE FROM accounts'),
        ]);
        const stmts = [
          ...accounts.map((a) => accountInsertStmt(env.DB, a)),
          ...records.map((r) => recordInsertStmt(env.DB, r)),
        ];
        await runChunks(env.DB, stmts);
        return json({ success: true });
      } catch (importErr) {
        console.error('Import failed, attempting rollback:', importErr.message);
        try {
          await env.DB.batch([
            env.DB.prepare('DELETE FROM records'),
            env.DB.prepare('DELETE FROM accounts'),
          ]);
          const restore = [
            ...oldAccounts.map((a) => accountInsertStmt(env.DB, {
              id: a.id,
              email: a.email || '',
              accountId: a.accountId || '',
              nickname: a.nickname || '',
              objektCount: a.objektCount || 0,
              device: a.device || '',
              spinCount: a.spinCount || 0,
              timerEnd: a.timerEnd || null,
              timerDuration: a.timerDuration ?? null,
              disabled: a.disabled ? 1 : 0,
            })),
            ...oldRecords.map((r) => recordInsertStmt(env.DB, {
              id: r.id,
              accountId: r.accountId,
              time: r.time,
              result: r.result,
              hasPCO: r.hasPCO,
              pcoPosition: r.pcoPosition ?? null,
            })),
          ];
          await runChunks(env.DB, restore);
        } catch (rollbackErr) {
          console.error('Rollback failed:', rollbackErr.message);
        }
        return json({ error: 'Import failed; previous data restored' }, 500);
      }
    }

    // POST /api/accounts
    if (method === 'POST' && resource === 'accounts' && !id) {
      const parsed = await parseBody();
      if (parsed.error) return parsed.error;
      const norm = normalizeAccount(parsed.body, true);
      if (norm.error) return json({ error: norm.error }, 400);
      const acc = norm.value;
      const exists = await env.DB.prepare('SELECT id FROM accounts WHERE id=?').bind(acc.id).first();
      if (exists) return json({ error: 'Account already exists' }, 409);

      await accountInsertStmt(env.DB, acc).run();
      return json({ success: true });
    }

    // PUT /api/accounts/:id
    if (method === 'PUT' && resource === 'accounts' && id) {
      const idErr = sanitizeRecordId(id);
      if (idErr) return json({ error: idErr }, 400);
      const parsed = await parseBody();
      if (parsed.error) return parsed.error;
      const body = { ...parsed.body, id: parsed.body && parsed.body.id !== undefined ? parsed.body.id : id };
      const norm = normalizeAccount({ ...body, id }, false);
      if (norm.error) return json({ error: norm.error }, 400);
      const acc = norm.value;
      await env.DB.prepare(
        'UPDATE accounts SET email=?, accountId=?, nickname=?, objektCount=?, device=?, spinCount=?, timerEnd=?, timerDuration=?, disabled=? WHERE id=?'
      ).bind(
        acc.email, acc.accountId, acc.nickname, acc.objektCount, acc.device,
        acc.spinCount, acc.timerEnd, acc.timerDuration, acc.disabled, id
      ).run();
      return json({ success: true });
    }

    // DELETE /api/accounts/:id
    if (method === 'DELETE' && resource === 'accounts' && id) {
      const idErr = sanitizeRecordId(id);
      if (idErr) return json({ error: idErr }, 400);

      await env.DB.batch([
        env.DB.prepare('DELETE FROM records WHERE accountId=?').bind(id),
        env.DB.prepare('DELETE FROM accounts WHERE id=?').bind(id),
      ]);
      return json({ success: true });
    }

    // POST /api/records
    if (method === 'POST' && resource === 'records' && !id) {
      const parsed = await parseBody();
      if (parsed.error) return parsed.error;
      const norm = normalizeRecord(parsed.body, true);
      if (norm.error) return json({ error: norm.error }, 400);
      const rec = norm.value;

      const account = await env.DB.prepare('SELECT id FROM accounts WHERE id=?').bind(rec.accountId).first();
      if (!account) return json({ error: 'accountId does not reference an existing account' }, 400);
      const exists = await env.DB.prepare('SELECT id FROM records WHERE id=?').bind(rec.id).first();
      if (exists) return json({ error: 'Record already exists' }, 409);

      await recordInsertStmt(env.DB, rec).run();
      return json({ success: true });
    }

    // PUT /api/records/:id
    if (method === 'PUT' && resource === 'records' && id) {
      const idErr = sanitizeRecordId(id);
      if (idErr) return json({ error: idErr }, 400);
      const parsed = await parseBody();
      if (parsed.error) return parsed.error;
      const body = isPlainObject(parsed.body) ? parsed.body : {};
      const norm = normalizeRecord({ ...body, id, accountId: body.accountId ?? id }, false);
      if (norm.error) return json({ error: norm.error }, 400);
      const rec = norm.value;

      await env.DB.prepare(
        'UPDATE records SET time=?, result=?, hasPCO=?, pcoPosition=? WHERE id=?'
      ).bind(rec.time, rec.result, rec.hasPCO, rec.pcoPosition, id).run();
      return json({ success: true });
    }

    // DELETE /api/records/:id
    if (method === 'DELETE' && resource === 'records' && id) {
      const idErr = sanitizeRecordId(id);
      if (idErr) return json({ error: idErr }, 400);

      await env.DB.prepare('DELETE FROM records WHERE id=?').bind(id).run();
      return json({ success: true });
    }

    return json({ error: 'Not found' }, 404);

  } catch (e) {
    console.error('API error:', e.message);
    return json({ error: 'Internal server error' }, 500);
  }
}
