import { Injectable } from '@angular/core';
import { MatchComposition } from '../models/match.model';
import { Player } from '../models/player.model';
import { TeamComposition } from '../models/team.model';

export interface AppData {
  version: 1;
  players: Player[];
  currentTeams: TeamComposition | null;
  initialTeams: TeamComposition | null;
  validatedMatch: MatchComposition | null;
  darkMode: boolean;
}

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly key = 'team-balancer-v1';

  load(): AppData | null {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      const data: unknown = JSON.parse(raw);
      if (!this.isValidData(data)) return null;
      return data;
    } catch {
      return null;
    }
  }

  save(data: AppData): boolean {
    try {
      localStorage.setItem(this.key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  clear(): void {
    localStorage.removeItem(this.key);
  }

  exportJson(data: AppData): string {
    return JSON.stringify(data, null, 2);
  }

  importJson(json: string): AppData {
    const data: unknown = JSON.parse(json);
    if (!this.isValidData(data)) throw new Error('Format de sauvegarde invalide.');
    return data;
  }

  private isValidData(value: unknown): value is AppData {
    if (!value || typeof value !== 'object') return false;
    const data = value as Partial<AppData>;
    if (data.version !== 1 || !Array.isArray(data.players)) return false;
    return data.players.every((player) => this.isValidPlayer(player));
  }

  private isValidPlayer(value: unknown): value is Player {
    if (!value || typeof value !== 'object') return false;
    const player = value as Partial<Player>;
    return typeof player.id === 'string'
      && typeof player.name === 'string'
      && typeof player.level === 'number'
      && [5, 7, 10].includes(player.level);
  }
}
