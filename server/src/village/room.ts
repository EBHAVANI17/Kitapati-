import { type Client, Room, validate } from '@colyseus/core';
import { move, VILLAGE_SIZE, villagerBlock, villagerReport, voiceSignal, voiceSwitch, type Move, type Nickname, type ReportReason, type VoiceSignal } from '@mitti/shared';
import { z } from 'zod';
import type { SafetyService } from '../modules/safety';
import { Village, Villager } from './state';

/** Built by our own API route after it has checked the player, never taken from the phone. */
export interface Seat { region: string; code: string; playerId: string; nickname: Nickname; girl: boolean; look: string; /** Reported by several children: may play, may not speak. */ quiet: boolean }

const REPLACED = 4100, pair = (a: string, b: string) => a < b ? `${a}|${b}` : `${b}|${a}`;

/** Up to eight children in the free-play village. Positions are only for show: nothing can be won here, so the server checks their limits and passes them on. */
export class VillageRoom extends Room<{ state: Village }> {
  override maxClients = VILLAGE_SIZE;
  override maxMessagesPerSecond = 30;
  override patchRate = 100;
  override state = new Village();
  /** True only for a village joined with a code: strangers can never speak to each other. */
  private friends = false;
  private seats = new Map<string, string>();
  private silent = new Set<string>();
  /** Pairs of sessions that must not see or hear each other. */
  private apart = new Set<string>();
  /** Given by the server when it defines the room. */
  private safety!: SafetyService;

  override messages = {
    move: validate(move, (client: Client, m: Move) => { const v = this.state.villagers.get(client.sessionId); if (v) Object.assign(v, m); }),
    voice: validate(voiceSwitch, (client: Client, m: { on: boolean }) => { const v = this.state.villagers.get(client.sessionId); if (v && this.friends && !this.silent.has(client.sessionId)) v.voice = m.on; }),
    /** The phone is ready to hear whom it must leave out. */
    hello: validate(z.object({}), (client: Client) => { void this.look(client); }),
    block: validate(villagerBlock, (client: Client, { to }: { to: string }) => { void this.part(client, to, (a, b) => this.safety.block(a, b)); }),
    report: validate(villagerReport, (client: Client, { to, reason }: { to: string; reason: ReportReason }) => { void this.part(client, to, (a, b) => this.safety.report(a, b, reason, this.friends)); }),
    signal: validate(voiceSignal, (client: Client, { to, type, sdp }: VoiceSignal) => {
      if (!this.friends || !this.speaks(client.sessionId) || !this.speaks(to) || this.apart.has(pair(client.sessionId, to))) return;
      this.clients.getById(to)?.send('signal', { from: client.sessionId, type, sdp });
    }),
  };
  override onCreate(made: Partial<Seat> & { safety: SafetyService }) { this.safety = made.safety; this.state.region = made.region ?? ''; this.friends = !!made.code; }
  override onJoin(client: Client, seat: Seat) {
    for (const other of this.clients) if (other !== client && this.seats.get(other.sessionId) === seat.playerId) { this.forget(other); other.leave(REPLACED); } // the same child on a second phone
    this.seats.set(client.sessionId, seat.playerId); if (seat.quiet) this.silent.add(client.sessionId);
    this.state.villagers.set(client.sessionId, new Villager().assign({ word: seat.nickname.word, number: seat.nickname.number, girl: seat.girl, x: .1, y: 0, z: -2.2, ry: 0, speed: 0, pose: 0, voice: false, look: seat.look }));
  }
  /** Tunnels and lifts: keep the place for a while so the child does not vanish. */
  override async onDrop(client: Client) {
    const v = this.state.villagers.get(client.sessionId); if (!v) return; v.speed = 0;
    try { await this.allowReconnection(client, 15); } catch { /* did not come back in time, or the village is closing */ }
  }
  override onLeave(client: Client) { this.forget(client); }
  private hide(a: string, b: string) { this.apart.add(pair(a, b)); this.clients.getById(a)?.send('hide', [b]); this.clients.getById(b)?.send('hide', [a]); }
  private async look(client: Client) {
    const me = this.seats.get(client.sessionId); if (!me) return; const others = [...this.seats].filter(([id]) => id !== client.sessionId);
    try { const apart = await this.safety.apart(me, others.map(([, p]) => p)); for (const [id, p] of others) if (apart.includes(p)) this.hide(client.sessionId, id); } catch { /* without the database nobody can be looked up; the next visit tries again */ }
  }
  private async part(client: Client, to: string, save: (me: string, them: string) => Promise<void>) {
    const me = this.seats.get(client.sessionId), them = this.seats.get(to); if (!me || !them || me === them) return; this.hide(client.sessionId, to); try { await save(me, them); client.send('noted', {}); } catch { client.send('noted', { failed: true }); }
  }
  private speaks(id: string) { return this.state.villagers.get(id)?.voice === true; }
  private forget(client: Client) { this.seats.delete(client.sessionId); this.silent.delete(client.sessionId); this.state.villagers.delete(client.sessionId); }
  static override onAuth = async () => true;
}
