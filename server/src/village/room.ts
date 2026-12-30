import { type Client, Room, validate } from '@colyseus/core';
import { move, VILLAGE_SIZE, voiceSignal, voiceSwitch, type Move, type Nickname, type VoiceSignal } from '@mitti/shared';
import { Village, Villager } from './state';

/** Built by our own API route after it has checked the player, never taken from the phone. */
export interface Seat { region: string; code: string; playerId: string; nickname: Nickname; girl: boolean }

const REPLACED = 4100;

/** Up to eight children in the free-play village. Positions are only for show: nothing can be won here, so the server checks their limits and passes them on. */
export class VillageRoom extends Room<{ state: Village }> {
  override maxClients = VILLAGE_SIZE;
  override maxMessagesPerSecond = 30;
  override patchRate = 100;
  override state = new Village();
  /** True only for a village joined with a code: strangers can never speak to each other. */
  private friends = false;
  private seats = new Map<string, string>();

  override messages = {
    move: validate(move, (client: Client, m: Move) => { const v = this.state.villagers.get(client.sessionId); if (v) Object.assign(v, m); }),
    voice: validate(voiceSwitch, (client: Client, m: { on: boolean }) => { const v = this.state.villagers.get(client.sessionId); if (v && this.friends) v.voice = m.on; }),
    signal: validate(voiceSignal, (client: Client, { to, type, sdp }: VoiceSignal) => {
      if (!this.friends || !this.speaks(client.sessionId) || !this.speaks(to)) return;
      this.clients.getById(to)?.send('signal', { from: client.sessionId, type, sdp });
    }),
  };
  override onCreate(seat: Seat) { this.state.region = seat.region; this.friends = seat.code !== ''; }
  override onJoin(client: Client, seat: Seat) {
    for (const other of this.clients) if (other !== client && this.seats.get(other.sessionId) === seat.playerId) { this.forget(other); other.leave(REPLACED); } // the same child on a second phone
    this.seats.set(client.sessionId, seat.playerId);
    this.state.villagers.set(client.sessionId, new Villager().assign({ word: seat.nickname.word, number: seat.nickname.number, girl: seat.girl, x: .1, y: 0, z: -2.2, ry: 0, speed: 0, pose: 0, voice: false }));
  }
  /** Tunnels and lifts: keep the place for a while so the child does not vanish. */
  override async onDrop(client: Client) {
    const v = this.state.villagers.get(client.sessionId); if (!v) return; v.speed = 0;
    try { await this.allowReconnection(client, 15); } catch { /* did not come back in time, or the village is closing */ }
  }
  override onLeave(client: Client) { this.forget(client); }
  private speaks(id: string) { return this.state.villagers.get(id)?.voice === true; }
  private forget(client: Client) { this.seats.delete(client.sessionId); this.state.villagers.delete(client.sessionId); }
  static override onAuth = async () => true;
}
