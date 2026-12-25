import { TestBed } from '@angular/core/testing';
import { PlayersService } from './players.service';

describe('PlayersService', () => {
  let service: PlayersService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PlayersService);
  });

  it('adds and normalizes a player', () => {
    const player = service.add('  Jean  ', 7);
    expect(player?.name).toBe('Jean');
    expect(player?.level).toBe(7);
  });

  it('rejects duplicates and invalid levels', () => {
    service.add('Jean', 5);
    expect(service.add('  jean ', 6)).toBeNull();
    expect(service.add('Math', 11)).toBeNull();
  });

  it('updates and removes a player', () => {
    const player = service.add('Jean', 5)!;
    expect(service.update(player.id, 'Nadir', 10)).toBe(true);
    expect(service.players()[0].name).toBe('Nadir');
    service.remove(player.id);
    expect(service.players().length).toBe(0);
  });
});
