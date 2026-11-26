import { redis } from '@/lib/redis/client';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import {
  ScopedUploadTokenPayloadSchema,
  type ScopedUploadTokenPayload,
} from '../domain/upload-token.types';

export interface IUploadTokenStore {
  save(payload: ScopedUploadTokenPayload, ttlSeconds: number): Promise<void>;
  findByHash(tokenHash: string): Promise<ScopedUploadTokenPayload | null>;
  consumeSlot(tokenHash: string): Promise<ScopedUploadTokenPayload | null>;
  revoke(tokenHash: string): Promise<void>;
}

const CONSUME_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return nil end
local data = cjson.decode(raw)
if not data.remainingUploads or tonumber(data.remainingUploads) <= 0 then
  return 'EXHAUSTED'
end
data.remainingUploads = tonumber(data.remainingUploads) - 1
local ttl = redis.call('TTL', KEYS[1])
if ttl < 1 then return nil end
redis.call('SET', KEYS[1], cjson.encode(data), 'EX', ttl)
return cjson.encode(data)
`;

function buildKey(tokenHash: string): string {
  return `${INVESTIGATIONS_CONFIG.uploadTokens.redisKeyPrefix}${tokenHash}`;
}

export class RedisUploadTokenRepository implements IUploadTokenStore {
  async save(payload: ScopedUploadTokenPayload, ttlSeconds: number): Promise<void> {
    const validated = ScopedUploadTokenPayloadSchema.parse(payload);
    await redis.set(buildKey(validated.tokenHash), JSON.stringify(validated), 'EX', ttlSeconds);
  }

  async findByHash(tokenHash: string): Promise<ScopedUploadTokenPayload | null> {
    const raw = await redis.get(buildKey(tokenHash));
    if (!raw) return null;
    return ScopedUploadTokenPayloadSchema.parse(JSON.parse(raw));
  }

  async consumeSlot(tokenHash: string): Promise<ScopedUploadTokenPayload | null> {
    const result = await redis.eval(CONSUME_LUA, 1, buildKey(tokenHash));
    if (!result || result === 'EXHAUSTED') {
      return null;
    }
    return ScopedUploadTokenPayloadSchema.parse(JSON.parse(String(result)));
  }

  async revoke(tokenHash: string): Promise<void> {
    await redis.del(buildKey(tokenHash));
  }
}

export const redisUploadTokenRepository = new RedisUploadTokenRepository();
