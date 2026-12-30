// Compare both sides of a registration or the ride and its score, then write
// in one Redis operation. Missing keys compare to '' (never a JSON value).
const commit = `
  for i, key in ipairs(KEYS) do
    if (redis.call('GET', key) or '') ~= ARGV[i] then return 0 end
  end
  local n = #KEYS
  for i, key in ipairs(KEYS) do
    local ttl = tonumber(ARGV[2*n+i])
    if ttl > 0 then
      redis.call('SET', key, ARGV[n+i], 'EX', ttl)
    else
      redis.call('SET', key, ARGV[n+i])
    end
  end
  return 1
`;

const locks = new Map();
async function serial(keys, task) {
  const prior = keys.map(key => locks.get(key)).filter(Boolean);
  const next = Promise.allSettled(prior).then(task);
  for (const key of keys) locks.set(key, next);
  try { return await next; }
  finally {
    for (const key of keys) if (locks.get(key) === next) locks.delete(key);
  }
}

module.exports = function store(getCache, env, request) {
  const upstash = env.UPSTASH_REDIS_REST_URL || env.UPSTASH_REDIS_REST_TOKEN;
  const url = upstash ? env.UPSTASH_REDIS_REST_URL : env.KV_REST_API_URL;
  const token = upstash ? env.UPSTASH_REDIS_REST_TOKEN : env.KV_REST_API_TOKEN;
  if (url || token) {
    // Never create a second namespace by falling back during an outage.
    if (!url?.startsWith('https://') || !token) throw new Error('Redis configuration incomplete.');
    async function redis(command) {
      const res = await request(url, {
        method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(2200),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(command)
      });
      if (!res.ok) throw new Error('Redis unavailable.');
      const data = await res.json();
      if (data.error || data.result === undefined) throw new Error('Redis command failed.');
      return data.result;
    }
    const decode = rows => rows.map(row => row === null ? null : JSON.parse(row));
    return {
      durable: true,
      read: async keys => decode(await redis(['MGET', ...keys])),
      set: (key, value, ttl) => redis(['SET', key, JSON.stringify(value), 'EX', ttl]),
      async change(keys, ttls, update) {
        for (let attempt = 0; attempt < 5; attempt++) {
          const before = await redis(['MGET', ...keys]);
          const values = update(decode(before));
          if (!values) return;
          const ok = await redis(['EVAL', commit, keys.length, ...keys,
            ...before.map(v => v ?? ''), ...values.map(v => JSON.stringify(v)), ...ttls]);
          if (ok === 1) return;
        }
        throw new Error('Concurrent update.');
      }
    };
  }

  // Vercel Runtime Cache is regional and evictable. Serialise within one
  // instance and verify writes. Only Redis guarantees cross-instance claims.
  const cache = getCache();
  const read = keys => Promise.all(keys.map(key => cache.get(key)));
  const write = (key, value, ttl) => cache.set(key, value, ttl ? { ttl } : {});
  return {
    durable: false, read,
    set: (key, value, ttl) => serial([key], () => write(key, value, ttl)),
    change(keys, ttls, update) {
      return serial(keys, async () => {
        const before = await read(keys);
        const values = update(before);
        if (!values) return;
        const current = await read(keys);
        if (JSON.stringify(current) !== JSON.stringify(before)) {
          update(current); // Return a specific conflict if a name was taken.
          throw new Error('Concurrent update.');
        }
        await Promise.all(keys.map((key, i) => write(key, values[i], ttls[i])));
        const after = await read(keys);
        if (JSON.stringify(after) !== JSON.stringify(values)) {
          update(after);
          throw new Error('Write not confirmed.');
        }
      });
    }
  };
};
