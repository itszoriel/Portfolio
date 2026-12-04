// Server-only Redis REST adapter. Never substitute process memory in production.
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
export class Store {
  constructor(env = process.env, transport = fetch) { this.env = env; this.transport = transport }
  async command(...args) {
    const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = this.env
    if (!url || !token) throw new HttpError(503, 'Private storage is not configured. No changes were saved.')
    const response = await this.transport(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new HttpError(503, 'Private storage is unavailable. Try again later.')
    const data = await response.json()
    if (data.error) throw new HttpError(503, 'Private storage rejected the operation.')
    return data.result
  }
  key(key) {
    // Preview and Production may separate personal records while sharing one
    // provider-project allowance on the same Redis database.
    const namespace = key.startsWith('usage:') ? this.env.AI_BUDGET_NAMESPACE || 'portfolio-ai-budget-v1' : this.env.WORKSPACE_NAMESPACE || 'portfolio-workspace-v1'
    return `${namespace}:${key}`
  }
  async get(key) { const data = await this.command('GET', this.key(key)); return data ? JSON.parse(data) : null }
  async set(key, value, ttl) { return this.command('SET', this.key(key), JSON.stringify(value), ...(ttl ? ['EX', ttl] : [])) }
  async eval(script, keys, args = []) { return this.command('EVAL', script, keys.length, ...keys.map(k => this.key(k)), ...args.map(String)) }
}

export const RESERVE = `
local r=tonumber(redis.call('HGET',KEYS[1],'requests') or '0')
local t=tonumber(redis.call('HGET',KEYS[1],'reservedTokens') or '0')
if redis.call('EXISTS',KEYS[2])==1 then return -2 end
if redis.call('HEXISTS',KEYS[1],'providerBlocked')==1 then return -3 end
if r>=tonumber(ARGV[1]) or t+tonumber(ARGV[2])>tonumber(ARGV[3]) then return -1 end
redis.call('HINCRBY',KEYS[1],'requests',1)
redis.call('HINCRBY',KEYS[1],'reservedTokens',ARGV[2])
redis.call('EXPIRE',KEYS[1],172800)
redis.call('SET',KEYS[2],ARGV[4],'EX',120)
return 1`

// Keep the full reservation when usage is absent or a function dies. Fail closed.
export const SETTLE = `
redis.call('HINCRBY',KEYS[1],'reportedTokens',ARGV[1])
redis.call('HINCRBY',KEYS[1],'thinkingTokens',ARGV[2])
redis.call('HINCRBY',KEYS[1],'usageReports',1)
return 1`

export const CAS = `
local old=redis.call('GET',KEYS[1])
if old and cjson.decode(old).version~=ARGV[1] then return 0 end
if not old and ARGV[1]~='' then return 0 end
redis.call('SET',KEYS[1],ARGV[2])
redis.call('LPUSH',KEYS[2],ARGV[2])
redis.call('LTRIM',KEYS[2],0,49)
return 1`

export const SAVE_APPLICATION = `
local old=redis.call('GET',KEYS[1])
if old and cjson.decode(old).revision~=tonumber(ARGV[1]) then return 0 end
if not old and tonumber(ARGV[1])~=0 then return 0 end
if not old and redis.call('ZCARD',KEYS[3])>=200 then return -1 end
redis.call('SET',KEYS[1],ARGV[2])
redis.call('LPUSH',KEYS[2],ARGV[2])
redis.call('LTRIM',KEYS[2],0,49)
redis.call('ZADD',KEYS[3],ARGV[3],ARGV[4])
return 1`
