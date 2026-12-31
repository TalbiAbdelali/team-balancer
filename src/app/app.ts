import { CommonModule } from '@angular/common';
import { CdkDragDrop, CdkDragEnd, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, computed, effect, inject, signal, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatchComposition } from './core/models/match.model';
import { Player } from './core/models/player.model';
import { TeamComposition } from './core/models/team.model';
import { BalancingService } from './core/services/balancing.service';
import { PlayersService } from './core/services/players.service';
import { AppData, StorageService } from './core/services/storage.service';

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule, DragDropModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly playersService = inject(PlayersService);
  private readonly balancing = inject(BalancingService);
  private readonly storage = inject(StorageService);

  readonly players = this.playersService.players;
  readonly teamA = signal<string[]>([]);
  readonly teamB = signal<string[]>([]);
  readonly mainPlayerCapacity = 18;
  readonly principalCount = computed(() => Math.min(this.players().length, this.mainPlayerCapacity));
  readonly substituteCount = computed(() => Math.max(0, this.players().length - this.mainPlayerCapacity));
  readonly initialTeams = signal<TeamComposition | null>(null);
  readonly validatedMatch = signal<MatchComposition | null>(null);
  readonly darkMode = signal(false);
  readonly mobileMenuOpen = signal(false);
  readonly search = signal('');
  readonly sortBy = signal<'name' | 'level'>('name');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly playerName = signal('');
  readonly playerLevel = signal(5);
  readonly formError = signal('');
  readonly editingId = signal<string | null>(null);
  readonly editName = signal('');
  readonly editLevel = signal(5);
  readonly editError = signal('');
  readonly toast = signal('');
  readonly bulkModalOpen = signal(false);
  readonly bulkText = signal('');
  readonly bulkNames = signal<string[]>([]);
  readonly bulkLevels = signal<number[]>([]);
  readonly bulkError = signal('');
  readonly levelOptions = [
    { label: 'Moyen', value: 5 },
    { label: 'Bon', value: 7 },
    { label: 'Très bon', value: 10 },
  ] as const;
  readonly playerPositions = signal<Record<string, { x: number; y: number }>>({});
  readonly compactField = signal(
    typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(max-width: 760px)').matches,
  );
  readonly welcomeOpen = signal(false);
  readonly tourOpen = signal(false);
  readonly tourIndex = signal(0);
  readonly tourHighlight = signal({ top: 0, left: 0, width: 0, height: 0 });
  readonly tourTooltip = signal({ top: 0, left: 0, width: 340 });
  readonly tourSteps: Array<{ selector: string; title: string; text: string }> = [
    { selector: '#tour-players', title: 'Gestion des joueurs', text: 'Cette liste centralise les joueurs. Vous pouvez modifier, rechercher, supprimer ou consulter leur niveau.' },
    { selector: '#tour-player-form', title: 'Ajouter un joueur', text: 'Saisissez un prénom et choisissez Moyen, Bon ou Très bon, puis cliquez sur Ajouter.' },
    { selector: '#tour-bulk', title: 'Importer rapidement', text: 'Utilisez ce bouton pour saisir ou importer une liste de 10 joueurs ou davantage; les joueurs supplémentaires deviennent remplaçants.' },
    { selector: '#tour-generate', title: 'Créer les équipes', text: 'Ce bouton répartit jusqu’à 18 joueurs principaux, puis affiche les éventuels joueurs supplémentaires sur le banc.' },
    { selector: '#tour-pitch', title: 'Terrain interactif', text: 'Les joueurs sont placés automatiquement. Faites-les glisser librement pour ajuster les positions.' },
    { selector: '#tour-substitutes', title: 'Gérer les remplaçants', text: 'Les joueurs non titulaires apparaissent ici. Utilisez les boutons pour les affecter à une équipe.' },
    { selector: '#tour-level-legend', title: 'Lire les niveaux', text: 'Les icônes expliquent les trois niveaux. Passez le curseur ou consultez cette légende pour les identifier.' },
    { selector: '#tour-export', title: 'Partager les équipes', text: 'Exporter la photo télécharge une image PNG du terrain avec les positions actuelles.' },
    { selector: '#tour-validation', title: 'Contrôles et validation', text: 'Annulez, restaurez la composition initiale ou validez les équipes une fois les effectifs terminés.' },
  ];

  readonly undoStack = signal<TeamComposition[]>([]);
  readonly redoStack = signal<TeamComposition[]>([]);

  readonly filteredPlayers = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const direction = this.sortDirection() === 'asc' ? 1 : -1;
    return this.players()
      .filter((player) => !query || player.name.toLocaleLowerCase().includes(query))
      .sort((a, b) => {
        if (this.sortBy() === 'level') return (a.level - b.level) * direction;
        return a.name.localeCompare(b.name) * direction;
      });
  });

  readonly teamAPlayers = computed(() =>
    this.teamA().map((id) => this.playersService.getById(id)).filter((player): player is Player => !!player));
  readonly teamBPlayers = computed(() =>
    this.teamB().map((id) => this.playersService.getById(id)).filter((player): player is Player => !!player));
  readonly substitutes = computed(() =>
    this.players().filter((player) =>
      !this.teamA().includes(player.id) && !this.teamB().includes(player.id)));
  readonly teamATotal = computed(() => this.teamAPlayers().reduce((sum, player) => sum + player.level, 0));
  readonly teamBTotal = computed(() => this.teamBPlayers().reduce((sum, player) => sum + player.level, 0));
  readonly teamAAverage = computed(() => this.teamAPlayers().length ? this.teamATotal() / this.teamAPlayers().length : 0);
  readonly teamBAverage = computed(() => this.teamBPlayers().length ? this.teamBTotal() / this.teamBPlayers().length : 0);
  readonly difference = computed(() => Math.abs(this.teamATotal() - this.teamBTotal()));
  readonly status = computed(() => this.balancing.getStatus(this.difference()));
  readonly canGenerate = computed(() => this.players().length > 0);
  readonly canValidate = computed(() =>
    this.teamA().length + this.teamB().length === this.principalCount()
    && new Set([...this.teamA(), ...this.teamB()]).size === this.principalCount()
    && [...this.teamA(), ...this.teamB()].every((id) => this.players().some((player) => player.id === id)));

  constructor() {
    window.setTimeout(() => {
      let seen = false;
      try { seen = localStorage.getItem('team-balancer-tour-v1') === 'done'; } catch {}
      if (!seen) this.welcomeOpen.set(true);
    }, 500);
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      window.matchMedia('(max-width: 760px)').addEventListener('change', (event) => {
        this.convertPositionsForLayout(event.matches);
        this.compactField.set(event.matches);
      });
    }
    const saved = this.storage.load();
    if (saved) {
      this.playersService.setPlayers(saved.players);
      this.teamA.set(saved.currentTeams?.teamA ?? []);
      this.teamB.set(saved.currentTeams?.teamB ?? []);
      this.initialTeams.set(saved.initialTeams);
      this.validatedMatch.set(saved.validatedMatch);
      this.darkMode.set(saved.darkMode);
      if (saved.currentTeams?.teamA.length === 9 && saved.currentTeams.teamB.length === 9) {
        this.assignRandomFieldPositions(saved.currentTeams);
      }
    }

    effect(() => {
      const data: AppData = {
        version: 1,
        players: this.players(),
        currentTeams: { teamA: this.teamA(), teamB: this.teamB() },
        initialTeams: this.initialTeams(),
        validatedMatch: this.validatedMatch(),
        darkMode: this.darkMode(),
      };
      this.storage.save(data);
    });
  }

  addPlayer(): void {
    this.formError.set('');
    if (this.playersService.isDuplicate(this.playerName())) {
      this.formError.set('Ce nom est deja utilise.');
      return;
    }
    const player = this.playersService.add(this.playerName(), this.playerLevel());
    if (!player) {
      this.formError.set('Choisissez Moyen, Bon ou Très bon.');
      return;
    }
    this.playerName.set('');
    this.playerLevel.set(5);
  }

  openBulkModal(): void {
    this.mobileMenuOpen.set(false);
    this.bulkText.set('');
    this.bulkNames.set([]);
    this.bulkLevels.set([]);
    this.bulkError.set('');
    this.bulkModalOpen.set(true);
  }

  closeBulkModal(): void {
    this.bulkModalOpen.set(false);
  }

  prepareBulkPlayers(): void {
    const rawNames = this.parseBulkNames(this.bulkText());
    const uniqueNames = [...new Set(rawNames.map((name) => name.toLocaleLowerCase()))];
    if (!rawNames.length) {
      this.bulkError.set('Aucun joueur valide detecte.');
      return;
    }
    if (uniqueNames.length !== rawNames.length) {
      this.bulkError.set('Chaque joueur doit avoir un nom unique.');
      return;
    }

    this.bulkNames.set(rawNames);
    this.bulkLevels.set(Array(rawNames.length).fill(5));
    this.bulkError.set('');
  }

  parseBulkNames(text: string): string[] {
    const names: string[] = [];
    const seen = new Set<string>();
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*\d+\s*[^\p{L}\p{N}\s]\s*(.+?)\s*$/u);
      if (!match) continue;
      const name = match[1].trim();
      if (!name) continue;
      const key = name.normalize('NFC').toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      names.push(name);
    }
    return names;
  }

  setBulkLevel(index: number, level: number): void {
    if (![5, 7, 10].includes(level)) return;
    this.bulkLevels.update((levels) => levels.map((value, position) => position === index ? level : value));
  }

  backToBulkText(): void {
    this.bulkNames.set([]);
  }

  validateBulkPlayers(generateTeamsAfterAdd: boolean = true): void {
    const names = this.bulkNames();
    const levels = this.bulkLevels();
    if (!names.length || levels.length !== names.length
      || levels.some((level) => ![5, 7, 10].includes(level))) {
      this.bulkError.set('Attribuez Moyen, Bon ou Très bon à chaque joueur.');
      return;
    }
    if (this.players().length && !window.confirm('Remplacer la liste actuelle de joueurs par cette nouvelle liste ?')) {
      return;
    }

    const now = new Date().toISOString();
    const players: Player[] = names.map((name, index) => ({
      id: typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `bulk-${Date.now()}-${index}`,
      name,
      level: levels[index],
      createdAt: now,
    }));
    this.playersService.setPlayers(players);
    this.teamA.set([]);
    this.teamB.set([]);
    this.initialTeams.set(null);
    this.validatedMatch.set(null);
    this.playerPositions.set({});
    this.bulkModalOpen.set(false);
    this.showToast(`Liste de ${players.length} joueurs importee`);

    if (generateTeamsAfterAdd) {
      const result = this.balancing.generateBalancedTeams(players);
      if (result) {
        this.undoStack.set([]);
        this.redoStack.set([]);
        this.initialTeams.set({ teamA: [...result.teamA], teamB: [...result.teamB] });
        this.teamA.set([...result.teamA]);
        this.teamB.set([...result.teamB]);
        this.assignRandomFieldPositions(result);
        this.showToast('Equipes creees et equilibrées');
      }
    }
  }

  startEdit(player: Player): void {
    this.editingId.set(player.id);
    this.editName.set(player.name);
    this.editLevel.set(player.level);
    this.editError.set('');
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  saveEdit(): void {
    const id = this.editingId();
    if (!id) return;
    if (this.playersService.isDuplicate(this.editName(), id)) {
      this.editError.set('Ce nom est deja utilise.');
      return;
    }
    if (!this.playersService.update(id, this.editName(), this.editLevel())) {
      this.editError.set('Choisissez Moyen, Bon ou Très bon.');
      return;
    }
    this.editingId.set(null);
  }

  removePlayer(player: Player): void {
    if (!window.confirm(`Supprimer ${player.name} ?`)) return;
    this.playersService.remove(player.id);
    this.teamA.update((ids) => ids.filter((id) => id !== player.id));
    this.teamB.update((ids) => ids.filter((id) => id !== player.id));
    const initial = this.initialTeams();
    if (initial) {
      this.initialTeams.set({
        teamA: initial.teamA.filter((id) => id !== player.id),
        teamB: initial.teamB.filter((id) => id !== player.id),
      });
    }
  }

  toggleSort(field: 'name' | 'level'): void {
    if (this.sortBy() === field) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortBy.set(field);
      this.sortDirection.set('asc');
    }
  }

  generateTeams(): void {
    if (!this.canGenerate()) return;
    const result = this.balancing.generateBalancedTeams(this.players());
    if (!result) return;
    this.undoStack.set([]);
    this.redoStack.set([]);
    this.initialTeams.set({ teamA: [...result.teamA], teamB: [...result.teamB] });
    this.teamA.set([...result.teamA]);
    this.teamB.set([...result.teamB]);
    this.assignRandomFieldPositions(result);
  }

  moveToSubstitute(playerId: string): void {
    if (!this.teamA().includes(playerId) && !this.teamB().includes(playerId)) return;
    this.pushHistory();
    const extras = this.substitutes();
    if (extras.length > 0 && this.players().length > this.mainPlayerCapacity) {
      const replacement = extras[0];
      if (this.teamA().includes(playerId)) {
        this.teamA.update((ids) => ids.map((id) => id === playerId ? replacement.id : id));
      } else {
        this.teamB.update((ids) => ids.map((id) => id === playerId ? replacement.id : id));
      }
    } else {
      this.teamA.update((ids) => ids.filter((id) => id !== playerId));
      this.teamB.update((ids) => ids.filter((id) => id !== playerId));
    }
    this.playerPositions.update((positions) => {
      const next = { ...positions };
      delete next[playerId];
      return next;
    });
  }

  moveSubstituteToTeam(playerId: string, team: 'A' | 'B'): void {
    const target = team === 'A' ? this.teamA : this.teamB;
    if (!this.substitutes().some((player) => player.id === playerId)) return;
    this.pushHistory();
    if (target().length >= 9 || this.players().length >= this.mainPlayerCapacity) {
      const targetList = team === 'A' ? this.teamA : this.teamB;
      if (targetList().length >= 9) {
        const demoted = targetList()[0];
        targetList.update((ids) => [playerId, ...ids.filter((id) => id !== demoted)]);
      } else {
        targetList.update((ids) => [...ids, playerId]);
      }
    } else {
      target.update((ids) => [...ids, playerId]);
    }
  }

  assignRandomFieldPositions(composition: TeamComposition): void {
    const positions: Record<string, { x: number; y: number }> = {};
    if (this.compactField()) {
      const teamASlots = [[20,18],[50,12],[80,18],[18,34],[50,32],[82,34],[28,44],[50,42],[72,44]];
      const teamBSlots = [[20,58],[50,56],[80,58],[18,72],[50,70],[82,72],[28,86],[50,84],[72,86]];
      teamASlots.forEach((slot,index) => {
        positions[composition.teamA[index]] = { x: slot[0], y: slot[1] };
      });
      teamBSlots.forEach((slot,index) => {
        positions[composition.teamB[index]] = { x: slot[0], y: slot[1] };
      });
      this.playerPositions.set(positions);
      return;
    }
    const teamASlots = [
      [12, 50], [24, 18], [24, 82], [34, 34], [34, 66],
      [40, 12], [40, 50], [40, 88], [30, 50],
    ];
    const teamBSlots = [
      [88, 50], [76, 18], [76, 82], [66, 34], [66, 66],
      [60, 12], [60, 50], [60, 88], [70, 50],
    ];
    const shuffle = (slots: number[][]) => [...slots].sort(() => Math.random() - 0.5);
    shuffle(teamASlots).forEach((slot, index) => {
      positions[composition.teamA[index]] = { x: slot[0], y: slot[1] };
    });
    shuffle(teamBSlots).forEach((slot, index) => {
      positions[composition.teamB[index]] = { x: slot[0], y: slot[1] };
    });
    this.playerPositions.set(positions);
  }

  getFieldPosition(id: string): { x: number; y: number } {
    return this.playerPositions()[id] ?? { x: 50, y: 50 };
  }

  getShortName(player: Player): string {
    const normalized = player.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
    const prefix = normalized.slice(0, 4);
    const matching = this.players()
      .map((item) => item.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase())
      .filter((name) => name.slice(0, 4) === prefix)
      .sort((a, b) => a.localeCompare(b));
    const fullNormalized = normalized;
    const identifier = matching.indexOf(fullNormalized) + 1;
    return `${prefix}. ${identifier > 0 ? identifier : 1}`;
  }

  private convertPositionsForLayout(toCompact: boolean): void {
    const current = this.playerPositions();
    const converted: Record<string, { x: number; y: number }> = {};
    for (const [id, position] of Object.entries(current)) {
      if (toCompact) {
        if (this.teamA().includes(id)) {
          converted[id] = {
            x: 12 + position.y * 0.76,
            y: 12 + ((50 - position.x) / 38) * 30,
          };
        } else {
          converted[id] = {
            x: 12 + position.y * 0.76,
            y: 58 + ((position.x - 52) / 36) * 30,
          };
        }
      } else {
        if (this.teamA().includes(id)) {
          converted[id] = {
            x: 50 - ((position.y - 12) / 30) * 38,
            y: 12 + ((position.x - 12) / 76) * 100,
          };
        } else {
          converted[id] = {
            x: 52 + ((position.y - 58) / 30) * 36,
            y: 12 + ((position.x - 12) / 76) * 100,
          };
        }
      }
    }
    this.playerPositions.set(converted);
  }

  onFieldDragEnded(event: CdkDragEnd, team: 'A' | 'B'): void {
    const element = event.source.element.nativeElement as HTMLElement;
    const field = element.closest('.football-field') as HTMLElement | null;
    if (!field) return;
    const fieldRect = field.getBoundingClientRect();
    const dropPoint = event.dropPoint ?? {
      x: fieldRect.left + fieldRect.width / 2,
      y: fieldRect.top + fieldRect.height / 2,
    };
    const playerRect = element.getBoundingClientRect();
    const finalPoint = this.compactField()
      ? dropPoint
      : (playerRect.width > 0 && playerRect.height > 0
        ? { x: playerRect.left + playerRect.width / 2, y: playerRect.top + playerRect.height / 2 }
        : dropPoint);
    const contentLeft = fieldRect.left + field.clientLeft;
    const contentTop = fieldRect.top + field.clientTop;
    const displayX = Math.max(2, Math.min(98, (finalPoint.x - contentLeft) / field.clientWidth * 100));
    const displayY = Math.max(5, Math.min(95, (finalPoint.y - contentTop) / field.clientHeight * 100));
    const id = String(event.source.data);
    event.source.reset();
    this.playerPositions.update((positions) => ({
      ...positions,
      [id]: { x: displayX, y: displayY },
    }));
  }

  drop(event: CdkDragDrop<string[]>): void {
    if (event.previousContainer === event.container) {
      const teamId = event.container.id;
      if (teamId === 'team-a') {
        this.pushHistory();
        this.teamA.update((ids) => {
          const copy = [...ids];
          moveItemInArray(copy, event.previousIndex, event.currentIndex);
          return copy;
        });
      } else {
        this.pushHistory();
        this.teamB.update((ids) => {
          const copy = [...ids];
          moveItemInArray(copy, event.previousIndex, event.currentIndex);
          return copy;
        });
      }
      return;
    }

    this.pushHistory();
    const sourceId = event.previousContainer.id;
    const targetId = event.container.id;
    if (sourceId === 'team-a' && targetId === 'team-b') {
      this.exchangePlayers(this.teamA, this.teamB, event.previousIndex, event.currentIndex);
    } else if (sourceId === 'team-b' && targetId === 'team-a') {
      this.exchangePlayers(this.teamB, this.teamA, event.previousIndex, event.currentIndex);
    }
  }

  private exchangePlayers(
    source: WritableSignal<string[]>,
    target: WritableSignal<string[]>,
    sourceIndex: number,
    targetIndex: number,
  ): void {
    const sourceCopy = [...source()];
    const targetCopy = [...target()];
    const moved = sourceCopy[sourceIndex];
    const replaced = targetCopy[targetIndex];
    if (!moved || !replaced) return;
    sourceCopy[sourceIndex] = replaced;
    targetCopy[targetIndex] = moved;
    source.set(sourceCopy);
    target.set(targetCopy);
  }

  private snapshot(): TeamComposition {
    return { teamA: [...this.teamA()], teamB: [...this.teamB()] };
  }

  private pushHistory(): void {
    this.undoStack.update((stack) => [...stack.slice(-49), this.snapshot()]);
    this.redoStack.set([]);
  }

  undo(): void {
    const stack = this.undoStack();
    if (!stack.length) return;
    const previous = stack[stack.length - 1];
    this.redoStack.update((redo) => [...redo, this.snapshot()]);
    this.undoStack.set(stack.slice(0, -1));
    this.teamA.set([...previous.teamA]);
    this.teamB.set([...previous.teamB]);
  }

  redo(): void {
    const stack = this.redoStack();
    if (!stack.length) return;
    const next = stack[stack.length - 1];
    this.undoStack.update((undo) => [...undo, this.snapshot()]);
    this.redoStack.set(stack.slice(0, -1));
    this.teamA.set([...next.teamA]);
    this.teamB.set([...next.teamB]);
  }

  restoreInitial(): void {
    const initial = this.initialTeams();
    if (!initial) return;
    this.pushHistory();
    this.teamA.set([...initial.teamA]);
    this.teamB.set([...initial.teamB]);
    this.assignRandomFieldPositions(initial);
  }

  resetTeams(): void {
    if (!window.confirm('Reinitialiser les deux compositions ?')) return;
    this.pushHistory();
    this.teamA.set([]);
    this.teamB.set([]);
  }

  validateTeams(): void {
    if (!this.canValidate()) return;
    this.validatedMatch.set({
      teamA: [...this.teamA()],
      teamB: [...this.teamB()],
      validatedAt: new Date().toISOString(),
      name: `Composition du ${new Date().toLocaleDateString('fr-FR')}`,
    });
    this.showToast('Composition validee');
  }

  clearAll(): void {
    this.mobileMenuOpen.set(false);
    if (!window.confirm('Effacer tous les joueurs et compositions ?')) return;
    this.storage.clear();
    this.playersService.setPlayers([]);
    this.teamA.set([]);
    this.teamB.set([]);
    this.initialTeams.set(null);
    this.validatedMatch.set(null);
    this.undoStack.set([]);
    this.redoStack.set([]);
  }

  toggleTheme(): void {
    this.darkMode.update((value) => !value);
  }

  openGuide(): void {
    this.mobileMenuOpen.set(false);
    this.welcomeOpen.set(true);
  }

  dismissWelcome(): void {
    this.welcomeOpen.set(false);
    this.rememberTourStatus();
  }

  startTour(): void {
    this.welcomeOpen.set(false);
    this.tourIndex.set(0);
    this.tourOpen.set(true);
    this.mobileMenuOpen.set(false);
    window.setTimeout(() => this.updateTourPosition(), 80);
  }

  restartTour(): void {
    this.startTour();
  }

  nextTourStep(): void {
    if (this.tourIndex() >= this.tourSteps.length - 1) {
      this.finishTour();
      return;
    }
    this.mobileMenuOpen.set(false);
    this.tourIndex.update((index) => index + 1);
    this.updateTourPosition();
  }

  previousTourStep(): void {
    if (this.tourIndex() === 0) return;
    this.mobileMenuOpen.set(false);
    this.tourIndex.update((index) => index - 1);
    this.updateTourPosition();
  }

  skipTour(): void {
    this.tourOpen.set(false);
    this.rememberTourStatus();
  }

  finishTour(): void {
    this.tourOpen.set(false);
    this.rememberTourStatus();
  }

  handleTourKeydown(event: KeyboardEvent): void {
    if (!this.tourOpen()) return;
    if (event.key === 'Escape') this.skipTour();
    if (event.key === 'ArrowRight') this.nextTourStep();
    if (event.key === 'ArrowLeft') this.previousTourStep();
  }

  private rememberTourStatus(): void {
    try { localStorage.setItem('team-balancer-tour-v1', 'done'); } catch {}
  }

  private updateTourPosition(): void {
    const step = this.tourSteps[this.tourIndex()];
    this.mobileMenuOpen.set(false);
    if (this.compactField() && (step.selector === '#tour-bulk' || step.selector === '#tour-export')) {
      window.setTimeout(() => this.mobileMenuOpen.set(true), 180);
    }
    const target = document.querySelector<HTMLElement>(step.selector);
    if (!target) return;
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    window.setTimeout(() => {
      const rect = target.getBoundingClientRect();
      const padding = window.innerWidth <= 760 ? 6 : 8;
      this.tourHighlight.set({
        top: Math.max(8, rect.top - padding),
        left: Math.max(8, rect.left - padding),
        width: Math.min(window.innerWidth - 16, rect.width + padding * 2),
        height: rect.height + padding * 2,
      });

      const tooltipWidth = Math.min(340, window.innerWidth - 24);
      let left = rect.left + rect.width / 2 - tooltipWidth / 2;
      left = Math.max(12, Math.min(window.innerWidth - tooltipWidth - 12, left));
      const tooltipHeight = 210;
      let top = rect.bottom + 14;
      if (top + tooltipHeight > window.innerHeight - 12) {
        top = rect.top - tooltipHeight - 14;
      }
      top = Math.max(12, Math.min(window.innerHeight - tooltipHeight - 12, top));
      this.tourTooltip.set({ top, left, width: tooltipWidth });
    }, 180);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((value) => !value);
  }

  exportData(): void {
    this.mobileMenuOpen.set(false);
    const compact = this.compactField();
    const width = compact ? 800 : 1200;
    const height = compact ? 1200 : 800;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      this.showToast('Export photo impossible');
      return;
    }

    context.fillStyle = '#edf5ef';
    context.fillRect(0, 0, width, height);

    const fieldX = compact ? 30 : 40;
    const fieldY = compact ? 70 : 60;
    const fieldW = width - fieldX * 2;
    const fieldH = height - fieldY - (compact ? 180 : 120);

    for (let stripe = 0; stripe < 10; stripe++) {
      context.fillStyle = stripe % 2 === 0 ? '#3f9b63' : '#46a66a';
      if (compact) {
        context.fillRect(fieldX, fieldY + stripe * fieldH / 10, fieldW, fieldH / 10);
      } else {
        context.fillRect(fieldX + stripe * fieldW / 10, fieldY, fieldW / 10, fieldH);
      }
    }

    context.strokeStyle = '#ffffff';
    context.lineWidth = compact ? 6 : 8;
    context.strokeRect(fieldX, fieldY, fieldW, fieldH);

    if (compact) {
      context.beginPath();
      context.moveTo(fieldX, fieldY + fieldH / 2);
      context.lineTo(fieldX + fieldW, fieldY + fieldH / 2);
      context.stroke();
      context.beginPath();
      context.arc(width / 2, fieldY + fieldH / 2, 80, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(width / 2, fieldY + fieldH / 2, 5, 0, Math.PI * 2);
      context.fill();

      context.strokeRect(width / 2 - 180, fieldY, 360, 155);
      context.strokeRect(width / 2 - 110, fieldY, 220, 65);
      context.strokeRect(width / 2 - 180, fieldY + fieldH - 155, 360, 155);
      context.strokeRect(width / 2 - 110, fieldY + fieldH - 65, 220, 65);
      context.beginPath();
      context.arc(width / 2, fieldY + 185, 5, 0, Math.PI * 2);
      context.arc(width / 2, fieldY + fieldH - 185, 5, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(width / 2, fieldY + 185, 90, 0.2, Math.PI - 0.2);
      context.stroke();
      context.beginPath();
      context.arc(width / 2, fieldY + fieldH - 185, 90, Math.PI + 0.2, Math.PI * 2 - 0.2);
      context.stroke();
      context.strokeRect(fieldX - 3, fieldY - 25, 90, 25);
      context.strokeRect(width - fieldX - 87, fieldY - 25, 90, 25);
      context.strokeRect(fieldX - 3, fieldY + fieldH, 90, 25);
      context.strokeRect(width - fieldX - 87, fieldY + fieldH, 90, 25);
    } else {
      context.beginPath();
      context.moveTo(width / 2, fieldY);
      context.lineTo(width / 2, fieldY + fieldH);
      context.stroke();
      context.beginPath();
      context.arc(width / 2, fieldY + fieldH / 2, 82, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(width / 2, fieldY + fieldH / 2, 5, 0, Math.PI * 2);
      context.fill();

      context.strokeRect(fieldX, fieldY + fieldH / 2 - 190, 180, 380);
      context.strokeRect(fieldX, fieldY + fieldH / 2 - 105, 70, 210);
      context.strokeRect(fieldX + fieldW - 180, fieldY + fieldH / 2 - 190, 180, 380);
      context.strokeRect(fieldX + fieldW - 70, fieldY + fieldH / 2 - 105, 70, 210);
      context.beginPath();
      context.arc(fieldX + 125, fieldY + fieldH / 2, 5, 0, Math.PI * 2);
      context.arc(fieldX + fieldW - 125, fieldY + fieldH / 2, 5, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(fieldX + 125, fieldY + fieldH / 2, 90, -0.9, 0.9);
      context.stroke();
      context.beginPath();
      context.arc(fieldX + fieldW - 125, fieldY + fieldH / 2, 90, Math.PI - 0.9, Math.PI + 0.9);
      context.stroke();
      context.strokeRect(fieldX - 25, fieldY + fieldH / 2 - 55, 25, 110);
      context.strokeRect(fieldX + fieldW, fieldY + fieldH / 2 - 55, 25, 110);
    }

    context.fillStyle = '#17352a';
    context.font = '700 24px Arial';
    context.textAlign = 'center';
    context.fillText('TEAM BALANCER', width / 2, 34);

    const drawPlayer = (player: Player, team: 'A' | 'B') => {
      const position = this.getFieldPosition(player.id);
      const x = fieldX + position.x / 100 * fieldW;
      const y = fieldY + position.y / 100 * fieldH;
      const fill = team === 'A' ? '#3d73b9' : '#17785a';
      const radius = compact ? 30 : 31;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = fill;
      context.fill();
      context.strokeStyle = '#ffffff';
      context.lineWidth = 5;
      context.stroke();
      context.fillStyle = '#ffffff';
      context.font = `700 ${compact ? 13 : 15}px Arial`;
      context.textAlign = 'center';
      context.fillText(this.getShortName(player), x, y + 5);
    };

    this.teamAPlayers().forEach((player) => drawPlayer(player, 'A'));
    this.teamBPlayers().forEach((player) => drawPlayer(player, 'B'));

    const benchY = compact ? height - 105 : height - 70;
    context.fillStyle = '#17352a';
    context.fillRect(fieldX, benchY - 35, fieldW, compact ? 90 : 55);
    context.fillStyle = '#ffffff';
    context.font = `700 ${compact ? 15 : 14}px Arial`;
    context.textAlign = 'left';
    context.fillText('BANC', fieldX + 10, benchY - 10);
    const benchPlayers = this.substitutes();
    const benchStart = fieldX + (compact ? 80 : 100);
    const benchGap = benchPlayers.length
      ? Math.min(compact ? 95 : 110, (fieldW - (compact ? 100 : 120)) / Math.max(1, benchPlayers.length))
      : 0;
    benchPlayers.forEach((player, index) => {
      const x = benchStart + index * benchGap;
      context.beginPath();
      context.arc(x, benchY + (compact ? 25 : 0), compact ? 20 : 18, 0, Math.PI * 2);
      context.fillStyle = '#e7f3ed';
      context.fill();
      context.strokeStyle = '#17785a';
      context.lineWidth = 3;
      context.stroke();
      context.fillStyle = '#17352a';
      context.font = `700 ${compact ? 10 : 11}px Arial`;
      context.textAlign = 'center';
      context.fillText(this.getShortName(player), x, benchY + (compact ? 55 : 30));
    });

    canvas.toBlob((png) => {
      if (!png) {
        this.showToast('Export photo impossible');
        return;
      }
      const pngUrl = URL.createObjectURL(png);
      const anchor = document.createElement('a');
      anchor.href = pngUrl;
      anchor.download = `terrain-team-balancer-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
      this.showToast('Photo du terrain exportee');
    }, 'image/png');
  }

  async importData(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (!file.name.toLocaleLowerCase().endsWith('.txt')) {
        throw new Error('Veuillez sélectionner uniquement un fichier .txt.');
      }

      const text = await file.text();
      const names = this.parseBulkNames(text);
      this.bulkModalOpen.set(true);
      this.bulkText.set(text);
      this.bulkError.set('');

      if (!names.length) {
        this.bulkNames.set([]);
        this.bulkLevels.set([]);
        this.bulkError.set('Aucun joueur valide detecte dans le fichier.');
        return;
      }

      const duplicate = names.find((name, index) =>
        names.findIndex((other) => other.toLocaleLowerCase() === name.toLocaleLowerCase()) !== index);
      if (duplicate) {
        this.bulkNames.set([]);
        this.bulkLevels.set([]);
        this.bulkError.set(`Le prénom "${duplicate}" est présent plusieurs fois.`);
        return;
      }

      this.bulkNames.set(names);
      this.bulkLevels.set(Array(names.length).fill(5));
      this.bulkError.set('');
    } catch (error) {
      this.showToast(error instanceof Error ? error.message : 'Import impossible');
    } finally {
      input.value = '';
    }
  }

  levelClass(level: number): string {
    if (level === 5) return 'level-medium';
    if (level === 7) return 'level-good';
    return 'level-high';
  }

  levelLabel(level: number): string {
    if (level === 5) return 'Moyen';
    if (level === 7) return 'Bon';
    if (level === 10) return 'Très bon';
    return 'Moyen';
  }

  private showToast(message: string): void {
    this.toast.set(message);
    window.setTimeout(() => this.toast.set(''), 2800);
  }
}
