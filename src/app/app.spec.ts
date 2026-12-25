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
    expect(app.parseBulkNames('Liste du match\n1. Jean\nTexte inutile\n2. Math\n3. Karim\n3. Karim\n')).toEqual(['Jean', 'Math', 'Karim']);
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
});
