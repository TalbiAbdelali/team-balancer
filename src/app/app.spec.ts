import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Team Balancer');
  });

  it('should parse only one name per line', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app.parseBulkNames('Liste du match\n1. Jean\nTexte inutile\n2) Math Ben Ali\n3- Karim\n4: Youssef\n5_ Anas\n3- Karim\n')).toEqual(['Jean', 'Math Ben Ali', 'Karim', 'Youssef', 'Anas']);
  });

  it('should start and navigate the onboarding guide', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    app.startTour();
    expect(app.tourOpen()).toBe(true);
    expect(app.tourIndex()).toBe(0);
    app.nextTourStep();
    expect(app.tourIndex()).toBe(1);
    app.previousTourStep();
    expect(app.tourIndex()).toBe(0);
  });

  it('should generate unique short names with prefix identifiers', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const now = new Date(0).toISOString();
    app.playersService.setPlayers([
      { id: '1', name: 'Mohamed', level: 5, createdAt: now },
      { id: '2', name: 'Mohamed Ali', level: 7, createdAt: now },
      { id: '3', name: 'Vincant p', level: 10, createdAt: now },
    ]);
    expect(app.getShortName(app.playersService.getById('1')!)).toBe('moha. 1');
    expect(app.getShortName(app.playersService.getById('2')!)).toBe('moha. 2');
    expect(app.getShortName(app.playersService.getById('3')!)).toBe('vinc. 1');
  });

  it('should separate substitutes from team players', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const now = new Date(0).toISOString();
    const players = [
      { id: '1', name: 'Ahmed', level: 5, createdAt: now },
      { id: '2', name: 'Karim', level: 7, createdAt: now },
      { id: '3', name: 'Youssef', level: 10, createdAt: now },
    ];
    app.playersService.setPlayers(players);
    app.teamA.set(['1']);
    app.teamB.set(['2']);
    expect(app.substitutes().map((player) => player.id)).toEqual(['3']);
    app.moveSubstituteToTeam('3', 'A');
    expect(app.teamA()).toContain('3');
  });

  it('should move one titular player out and back without losing it', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const now = new Date(0).toISOString();
    app.playersService.setPlayers([
      { id: '1', name: 'Ahmed', level: 5, createdAt: now },
      { id: '2', name: 'Karim', level: 7, createdAt: now },
    ]);
    app.teamA.set(['1']);
    app.teamB.set(['2']);
    app.moveToSubstitute('1');
    expect(app.teamA()).not.toContain('1');
    expect(app.substitutes().map((player) => player.id)).toContain('1');
    app.moveSubstituteToTeam('1', 'A');
    expect(app.teamA()).toContain('1');
    expect(app.substitutes().map((player) => player.id)).not.toContain('1');
  });

  it('should classify only extra players as substitutes', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const now = new Date(0).toISOString();
    for (const count of [15, 18, 19, 20, 22, 25]) {
      const players = Array.from({ length: count }, (_, index) => ({
        id: `p${index}`,
        name: `Joueur ${index + 1}`,
        level: 5,
        createdAt: now,
      }));
      app.playersService.setPlayers(players);
      app.generateTeams();
      expect(app.teamA().length + app.teamB().length).toBe(Math.min(count, 18));
      expect(app.substituteCount()).toBe(Math.max(0, count - 18));
      expect(app.substitutes().length).toBe(Math.max(0, count - 18));
      expect(new Set([...app.teamA(), ...app.teamB(), ...app.substitutes().map((player) => player.id)]).size).toBe(count);
    }
  });
});
