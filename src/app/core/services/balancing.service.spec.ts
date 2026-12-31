import { TestBed } from '@angular/core/testing';
import { Player } from '../models/player.model';
import { BalancingService } from './balancing.service';

describe('BalancingService', () => {
  let service: BalancingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BalancingService);
  });

  function players(levels: number[]): Player[] {
    return levels.map((level, index) => ({
      id: `p${index}`,
      name: `Joueur ${index + 1}`,
      level,
      createdAt: new Date(0).toISOString(),
    }));
  }

  it('balances 18 equal players perfectly', () => {
    const result = service.generateBalancedTeams(players(Array(18).fill(5)));
    expect(result).not.toBeNull();
    expect(result?.teamA.length).toBe(9);
    expect(result?.teamB.length).toBe(9);
    expect(new Set([...result!.teamA, ...result!.teamB]).size).toBe(18);
    expect(service.getDifference(result!.teamA, result!.teamB, players(Array(18).fill(5)))).toBe(0);
  });

  it('finds the optimal difference for varied levels', () => {
    const list = players([10, 1, 9, 2, 8, 3, 7, 4, 6, 5, 10, 1, 9, 2, 8, 3, 7, 4]);
    const result = service.generateBalancedTeams(list)!;
    expect(service.getDifference(result.teamA, result.teamB, list)).toBe(1);
  });

  it('selects only among valid nine-player teams', () => {
    const list = players(Array.from({ length: 18 }, (_, index) => index % 10 + 1));
    const result = service.generateBalancedTeams(list)!;
    expect(result.teamA.length).toBe(9);
    expect(result.teamB.length).toBe(9);
  });

  it('balances variable principal counts dynamically', () => {
    const fifteen = service.generateBalancedTeams(players(Array(15).fill(5)))!;
    expect(fifteen.teamA.length + fifteen.teamB.length).toBe(15);
    expect(fifteen.teamA.length).toBe(8);
    expect(fifteen.teamB.length).toBe(7);

    for (const count of [19, 20, 22, 25]) {
      const result = service.generateBalancedTeams(players(Array(count).fill(5)))!;
      expect(result.teamA.length).toBe(9);
      expect(result.teamB.length).toBe(9);
    }
  });
});
