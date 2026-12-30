import { createHmac } from 'node:crypto';
import type { IceConfig } from '@mitti/shared';
import type { Config } from '../config';

const HOURS = 3;
/** Connection helpers for voice. Relay passwords are made for each child and stop working after a few hours. */
export function iceFor(config: Pick<Config, 'STUN_URLS' | 'TURN_URLS' | 'TURN_SECRET'>, now = Date.now()): IceConfig {
  if (!config.TURN_URLS.length) return { iceServers: config.STUN_URLS.length ? [{ urls: config.STUN_URLS }] : [], iceTransportPolicy: 'all' };
  const username = `${Math.floor(now / 1000) + HOURS * 3600}:mitti`, credential = createHmac('sha1', config.TURN_SECRET).update(username).digest('base64');
  return { iceServers: [{ urls: config.TURN_URLS, username, credential }], iceTransportPolicy: 'relay' };
}
