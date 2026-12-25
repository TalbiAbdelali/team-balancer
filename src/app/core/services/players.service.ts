import { Injectable, signal } from '@angular/core';
import { Player } from '../models/player.model';

@Injectable({ providedIn: 'root' })
export class PlayersService {
  readonly players = signal<Player[]>([]);

  setPlayers(players: Player[]): void {
    this.players.set([...players]);
  }

  add(name: string, level: number): Player | null {
    const cleanName = name.trim();
    if (!cleanName || ![5, 7, 10].includes(level)) return null;
    if (this.isDuplicate(cleanName)) return null;
    const player: Player = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: cleanName,
      level,
      createdAt: new Date().toISOString(),
    };
    this.players.update((players) => [...players, player]);
    return player;
  }

  update(id: string, name: string, level: number): boolean {
    const cleanName = name.trim();
    if (!cleanName || ![5, 7, 10].includes(level)) return false;
    if (this.isDuplicate(cleanName, id)) return false;
    this.players.update((players) => players.map((player) =>
      player.id === id ? { ...player, name: cleanName, level } : player));
    return true;
  }

  remove(id: string): void {
    this.players.update((players) => players.filter((player) => player.id !== id));
  }

  isDuplicate(name: string, excludedId?: string): boolean {
    const normalized = name.trim().toLocaleLowerCase();
    return this.players().some((player) =>
      player.id !== excludedId && player.name.trim().toLocaleLowerCase() === normalized);
  }

  getById(id: string): Player | undefined {
    return this.players().find((player) => player.id === id);
  }
}
