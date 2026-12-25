import { TestBed } from '@angular/core/testing';
import { AppData, StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;
  const data: AppData = {
    version: 1,
    players: [],
    currentTeams: null,
    initialTeams: null,
    validatedMatch: null,
    darkMode: false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(StorageService);
    localStorage.clear();
  });

  it('saves and restores valid data', () => {
    expect(service.save(data)).toBe(true);
    expect(service.load()).toEqual(data);
  });

  it('returns null for corrupted JSON', () => {
    localStorage.setItem('team-balancer-v1', '{bad');
    expect(service.load()).toBeNull();
  });

  it('exports and imports JSON', () => {
    const json = service.exportJson(data);
    expect(service.importJson(json)).toEqual(data);
  });

  it('rejects invalid imports', () => {
    expect(() => service.importJson('{"version":99,"players":[]}')).toThrow();
  });
});
