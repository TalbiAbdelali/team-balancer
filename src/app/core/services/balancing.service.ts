import { Injectable } from '@angular/core';
import { Player } from '../models/player.model';
import { TeamComposition } from '../models/team.model';

@Injectable({ providedIn: 'root' })
export class BalancingService {
  generateBalancedTeams(players: Player[]): TeamComposition | null {
    if (!players.length) return null;
    const principal = players.slice(0, 18);
    const levelById = new Map(principal.map((player) => [player.id, player.level]));
    let bestDifference = Number.POSITIVE_INFINITY;
    const bestTeams: TeamComposition[] = [];
    const teamASize = principal.length >= 2 ? Math.ceil(principal.length / 2) : principal.length;
    const indexes = Array.from({ length: principal.length }, (_, index) => index);
    const combination: number[] = [];

    const search = (start: number, chosen: number): void => {
      if (chosen === teamASize) {
        const teamAIds = combination.map((index) => players[index].id);
        const teamASet = new Set(teamAIds);
        const teamBIds = principal.filter((player) => !teamASet.has(player.id)).map((player) => player.id);
        const totalA = teamAIds.reduce((sum, id) => sum + (levelById.get(id) ?? 0), 0);
        const totalB = teamBIds.reduce((sum, id) => sum + (levelById.get(id) ?? 0), 0);
        const difference = Math.abs(totalA - totalB);
        if (difference < bestDifference) {
          bestDifference = difference;
          bestTeams.length = 0;
          bestTeams.push({ teamA: teamAIds, teamB: teamBIds });
        } else if (difference === bestDifference) {
          bestTeams.push({ teamA: teamAIds, teamB: teamBIds });
        }
        return;
      }
      const needed = teamASize - chosen;
      for (let index = start; index <= principal.length - needed; index++) {
        combination.push(indexes[index]);
        search(index + 1, chosen + 1);
        combination.pop();
      }
    };

    search(0, 0);
    if (!bestTeams.length) return null;
    // The unique combinations already avoid symmetric duplicates.
    return bestTeams[Math.floor(Math.random() * bestTeams.length)];
  }

  getDifference(teamAIds: string[], teamBIds: string[], players: Player[]): number {
    const levels = new Map(players.map((player) => [player.id, player.level]));
    const totalA = teamAIds.reduce((sum, id) => sum + (levels.get(id) ?? 0), 0);
    const totalB = teamBIds.reduce((sum, id) => sum + (levels.get(id) ?? 0), 0);
    return Math.abs(totalA - totalB);
  }

  getStatus(difference: number): { label: string; tone: 'perfect' | 'good' | 'ok' | 'high' } {
    if (difference === 0) return { label: 'Equilibre parfait', tone: 'perfect' };
    if (difference <= 2) return { label: 'Tres bon equilibre', tone: 'good' };
    if (difference <= 4) return { label: 'Equilibre acceptable', tone: 'ok' };
    return { label: 'Ecart important', tone: 'high' };
  }
}
