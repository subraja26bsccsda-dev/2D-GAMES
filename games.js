(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const {
    CONFIG,
    CanvasManager,
    TitleScreen,
    GameRenderer,
    Player,
    CollisionSystem,
    LevelLayout,
  } = SwitchRunner;

  const STATE_TRANSITIONS = Object.freeze({
    [CONFIG.STATES.MAIN_MENU]: [CONFIG.STATES.PLAYING],
    [CONFIG.STATES.PLAYING]: [
      CONFIG.STATES.PAUSED,
      CONFIG.STATES.LEVEL_COMPLETE,
      CONFIG.STATES.GAME_OVER,
      CONFIG.STATES.VICTORY,
    ],
    [CONFIG.STATES.PAUSED]: [CONFIG.STATES.PLAYING, CONFIG.STATES.MAIN_MENU],
    [CONFIG.STATES.LEVEL_COMPLETE]: [CONFIG.STATES.PLAYING, CONFIG.STATES.MAIN_MENU],
    [CONFIG.STATES.GAME_OVER]: [CONFIG.STATES.PLAYING, CONFIG.STATES.MAIN_MENU],
    [CONFIG.STATES.VICTORY]: [CONFIG.STATES.PLAYING, CONFIG.STATES.MAIN_MENU],
  });

  const createDemoLevel = () => new LevelLayout({
    id: 'switch-runner-training',
    name: 'LEVEL 1 // SWITCH BASICS',
    floor: Object.freeze({ x: 0, y: 593, width: CONFIG.WIDTH, height: CONFIG.HEIGHT - 593 }),
    switches: [
      {
        id: 'training-switch-1',
        label: '1',
        x: 325,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: CONFIG.THEME.primaryCyan,
        targets: [{
          type: 'stage',
          id: 'trail-platform-1',
          action: 'enable',
          duration: 0.55,
          transform: { x: 205, y: 485 },
        }],
      },
      {
        id: 'training-switch-2',
        label: '2',
        x: 635,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: CONFIG.THEME.secondaryMagenta,
        targets: [{
          type: 'stage',
          id: 'trail-platform-2',
          action: 'enable',
          duration: 0.55,
          transform: { x: 535, y: 485 },
        }],
      },
      {
        id: 'training-switch-3',
        label: '3',
        x: 945,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: '#ffb347',
        targets: [{
          type: 'stage',
          id: 'trail-platform-3',
          action: 'enable',
          duration: 0.55,
          transform: { x: 845, y: 485 },
        }, {
          type: 'wall',
          id: 'finish-gate-wall',
          action: 'disable',
          duration: 0.55,
        }],
      },
    ],
    obstacles: [],
    walls: [{
      id: 'finish-gate-wall',
      x: 1172,
      y: 470,
      width: 20,
      height: 123,
      color: CONFIG.THEME.secondaryMagenta,
    }],
    stageGeometry: [
      {
        id: 'trail-platform-1',
        x: 205,
        y: 485,
        width: 105,
        height: 16,
        color: CONFIG.THEME.primaryCyan,
        enabled: false,
      },
      {
        id: 'trail-platform-2',
        x: 535,
        y: 485,
        width: 105,
        height: 16,
        color: CONFIG.THEME.secondaryMagenta,
        enabled: false,
      },
      {
        id: 'trail-platform-3',
        x: 845,
        y: 485,
        width: 105,
        height: 16,
        color: '#ffb347',
        enabled: false,
      },
    ],
    platforms: [
      { id: 'jump-platform-1', x: 410, y: 485, width: 110, height: 16, color: CONFIG.THEME.primaryCyan },
      { id: 'jump-platform-2', x: 720, y: 485, width: 110, height: 16, color: CONFIG.THEME.secondaryMagenta },
      { id: 'jump-platform-3', x: 1040, y: 485, width: 110, height: 16, color: '#ffb347' },
    ],
    hazards: [],
    checkpoints: [],
    items: [
      { id: 'training-cell-1', x: 220, y: 548, width: 20, height: 26 },
      { id: 'training-cell-2', x: 555, y: 548, width: 20, height: 26 },
      { id: 'training-cell-3', x: 875, y: 548, width: 20, height: 26 },
    ],
    finishGate: { x: 1172, y: 470, width: 76, height: 123 },
  });

  const LEVEL_TIME_LIMITS = Object.freeze({
    2: 90,
    3: 65,
    4: 12,
  });

  const createTimedLevel = (levelNumber) => {
    const switchPositionsByLevel = {
      2: [245, 490, 735, 980],
      3: [205, 405, 605, 805, 1005],
      4: [150, 460, 305, 615, 770, 925, 1080],
    };
    const switchPositions = switchPositionsByLevel[levelNumber];
    if (!switchPositions) {
      throw new Error(`Unsupported timed level "${levelNumber}".`);
    }
    const precisionRun = levelNumber === 3;
    const ultimateRun = levelNumber === 4;
    const stageY = switchPositions.map((_, index) =>
      precisionRun
        ? 250
        : ultimateRun
          ? [250, 265, 280, 265, 250, 280, 265][index]
          : [475, 450, 440, 455][index % 4]
    );
    const stageGeometry = switchPositions.map((x, index) => ({
      id: `shift-platform-${index + 1}`,
      x: x + 65,
      y: stageY[index],
      width: ultimateRun ? [92, 72, 100, 64, 92, 72, 88][index] : 100,
      height: 16,
      color: [CONFIG.THEME.primaryCyan, CONFIG.THEME.secondaryMagenta, '#ffb347', '#76a8ff'][index],
    }));
    const precisionSwitchEffects = [
      [
        { type: 'wall', id: 'precision-bulkhead-1', action: 'disable' },
        { type: 'platform', id: 'precision-narrow-1', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-time-trap', action: 'disable' },
      ],
      [
        { type: 'wall', id: 'precision-bulkhead-2', action: 'disable' },
        { type: 'platform', id: 'precision-disappearing-1', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-moving-spike', action: 'enable', warningDuration: 0.7 },
      ],
      [
        { type: 'wall', id: 'precision-bulkhead-3', action: 'disable' },
        { type: 'platform', id: 'precision-narrow-2', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-crusher-block', action: 'enable', warningDuration: 0.8 },
      ],
      [
        { type: 'wall', id: 'precision-bulkhead-4', action: 'disable' },
        { type: 'platform', id: 'precision-disappearing-2', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-crusher-block', action: 'disable' },
        { type: 'hazard', id: 'precision-time-trap', action: 'enable', warningDuration: 0.7 },
      ],
      [],
    ];
    const ultimateSwitchEffects = [
      [
        { type: 'wall', id: 'ultimate-bulkhead-1', action: 'disable' },
        { type: 'platform', id: 'ultimate-narrow-1', action: 'enable', duration: 0.18 },
        { type: 'hazard', id: 'ultimate-time-trap', action: 'disable' },
      ],
      [
        { type: 'wall', id: 'ultimate-bulkhead-2', action: 'disable' },
        { type: 'platform', id: 'ultimate-disappearing-1', action: 'enable', duration: 0.18 },
        { type: 'hazard', id: 'ultimate-moving-spike-1', action: 'enable', warningDuration: 0.55 },
      ],
      [
        { type: 'wall', id: 'ultimate-bulkhead-3', action: 'disable' },
        { type: 'platform', id: 'ultimate-narrow-2', action: 'enable', duration: 0.18 },
        { type: 'platform', id: 'ultimate-route-bridge-west', action: 'enable', duration: 0.18 },
        { type: 'hazard', id: 'ultimate-moving-spike-1', action: 'disable' },
        { type: 'hazard', id: 'ultimate-cross-block', action: 'enable', warningDuration: 0.65 },
      ],
      [
        { type: 'wall', id: 'ultimate-bulkhead-4', action: 'disable' },
        { type: 'platform', id: 'ultimate-disappearing-2', action: 'enable', duration: 0.18 },
        { type: 'platform', id: 'ultimate-route-bridge-center', action: 'enable', duration: 0.18 },
        { type: 'hazard', id: 'ultimate-cross-block', action: 'disable' },
        { type: 'hazard', id: 'ultimate-time-trap', action: 'enable', warningDuration: 0.65 },
      ],
      [
        { type: 'wall', id: 'ultimate-bulkhead-5', action: 'disable' },
        { type: 'platform', id: 'ultimate-narrow-3', action: 'enable', duration: 0.18 },
        { type: 'platform', id: 'ultimate-route-bridge-east', action: 'enable', duration: 0.18 },
        { type: 'hazard', id: 'ultimate-time-trap', action: 'disable' },
        { type: 'hazard', id: 'ultimate-moving-spike-2', action: 'enable', warningDuration: 0.55 },
      ],
      [
        { type: 'wall', id: 'ultimate-bulkhead-6', action: 'disable' },
        { type: 'platform', id: 'ultimate-disappearing-3', action: 'enable', duration: 0.18 },
        { type: 'hazard', id: 'ultimate-moving-spike-2', action: 'disable' },
        { type: 'hazard', id: 'ultimate-crusher-block', action: 'enable', warningDuration: 0.65 },
      ],
      [{ type: 'hazard', id: 'ultimate-crusher-block', action: 'disable' }],
    ];
    const precisionPlatforms = precisionRun
      ? [
        {
          id: 'precision-narrow-1',
          type: 'static',
          x: 430,
          y: 505,
          width: 58,
          height: 12,
          oneWay: true,
          enabled: false,
          color: CONFIG.THEME.primaryCyan,
        },
        {
          id: 'precision-disappearing-1',
          type: 'disappearing',
          x: 640,
          y: 500,
          width: 64,
          height: 14,
          disappearDelay: 0.7,
          respawnDelay: 1.4,
          enabled: false,
          color: CONFIG.THEME.secondaryMagenta,
        },
        {
          id: 'precision-narrow-2',
          type: 'static',
          x: 830,
          y: 505,
          width: 54,
          height: 12,
          oneWay: true,
          enabled: false,
          color: '#ffb347',
        },
        {
          id: 'precision-disappearing-2',
          type: 'disappearing',
          x: 1020,
          y: 500,
          width: 66,
          height: 14,
          disappearDelay: 0.65,
          respawnDelay: 1.5,
          enabled: false,
          color: '#76a8ff',
        },
      ]
      : [];
    const ultimatePlatforms = ultimateRun
      ? [
        {
          id: 'ultimate-narrow-1',
          type: 'static',
          x: 320,
          y: 505,
          width: 54,
          height: 12,
          oneWay: true,
          enabled: false,
          color: CONFIG.THEME.primaryCyan,
        },
        {
          id: 'ultimate-disappearing-1',
          type: 'disappearing',
          x: 475,
          y: 500,
          width: 62,
          height: 14,
          disappearDelay: 0.42,
          respawnDelay: 0.9,
          enabled: false,
          color: CONFIG.THEME.secondaryMagenta,
        },
        {
          id: 'ultimate-narrow-2',
          type: 'static',
          x: 630,
          y: 505,
          width: 52,
          height: 12,
          oneWay: true,
          enabled: false,
          color: '#ffb347',
        },
        {
          id: 'ultimate-disappearing-2',
          type: 'disappearing',
          x: 785,
          y: 500,
          width: 60,
          height: 14,
          disappearDelay: 0.4,
          respawnDelay: 0.85,
          enabled: false,
          color: '#76a8ff',
        },
        {
          id: 'ultimate-narrow-3',
          type: 'static',
          x: 940,
          y: 505,
          width: 58,
          height: 12,
          oneWay: true,
          enabled: false,
          color: CONFIG.THEME.primaryCyan,
        },
        {
          id: 'ultimate-disappearing-3',
          type: 'disappearing',
          x: 1050,
          y: 500,
          width: 64,
          height: 14,
          disappearDelay: 0.38,
          respawnDelay: 0.8,
          enabled: false,
          color: CONFIG.THEME.secondaryMagenta,
        },
        {
          id: 'ultimate-route-bridge-west',
          type: 'static',
          x: 394,
          y: 470,
          width: 96,
          height: 14,
          oneWay: true,
          enabled: false,
          color: CONFIG.THEME.primaryCyan,
        },
        {
          id: 'ultimate-route-bridge-center',
          type: 'static',
          x: 680,
          y: 470,
          width: 96,
          height: 14,
          oneWay: true,
          enabled: false,
          color: CONFIG.THEME.secondaryMagenta,
        },
        {
          id: 'ultimate-route-bridge-east',
          type: 'static',
          x: 955,
          y: 470,
          width: 100,
          height: 14,
          oneWay: true,
          enabled: false,
          color: '#76a8ff',
        },
      ]
      : [];
    const precisionWalls = precisionRun
      ? [330, 530, 730, 930].map((x, index) => ({
        id: `precision-bulkhead-${index + 1}`,
        x,
        y: 535,
        width: 22,
        height: 58,
        color: CONFIG.THEME.secondaryMagenta,
      }))
      : [];
    const ultimateWalls = ultimateRun
      ? [255, 565, 520, 720, 875, 1030].map((x, index) => ({
        id: `ultimate-bulkhead-${index + 1}`,
        x,
        y: 525,
        width: 22,
        height: 68,
        color: CONFIG.THEME.secondaryMagenta,
      }))
      : [];
    const switchEffects = precisionRun
      ? precisionSwitchEffects
      : ultimateRun
        ? ultimateSwitchEffects
        : [];
    const switches = switchPositions.map((x, index) => {
      const targets = [{
        type: 'stage',
        id: stageGeometry[index].id,
        action: 'move',
        duration: ultimateRun ? 0.16 : 0.65,
        transform: {
          x: x - 112,
          y: stageY[index],
        },
      }];
      if (precisionRun || ultimateRun) {
        targets.push(...switchEffects[index]);
      }
      return {
        id: `relay-switch-${index + 1}`,
        label: String(index + 1),
        requires: ultimateRun && index > 0
          ? [`relay-switch-${index}`]
          : [],
        x,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: stageGeometry[index].color,
        targets,
      };
    });
    switches[switches.length - 1].targets.push({
      type: 'wall',
      id: 'relay-finish-gate',
      action: 'disable',
      duration: 0.65,
    });

    const movingPlatformStarts = levelNumber === 2
      ? [{ x: 395 }, { x: 820 }]
      : levelNumber === 3
        ? [{ x: 330 }, { x: 700 }, { x: 980 }]
        : [{ x: 275 }, { x: 545 }, { x: 815 }, { x: 1060 }];
    const movingPlatformY = precisionRun ? 285 : ultimateRun ? 215 : 405;
    const movingPlatforms = movingPlatformStarts.map((start, index) => ({
      id: `relay-lift-${index + 1}`,
      type: 'moving',
      x: start.x,
      y: movingPlatformY,
      width: levelNumber === 4 ? 88 : 105,
      height: 16,
      color: '#76a8ff',
      speed: 50 + levelNumber * 5 + index * 3,
      path: [
        { x: start.x, y: movingPlatformY },
        { x: start.x + 45, y: movingPlatformY + 15 },
      ],
    }));
    const hazardSpikes = switchPositions.slice(0, -1).map((x, index) => ({
      id: `relay-spikes-${index + 1}`,
      type: 'spike',
      x: x + 100,
      y: 574,
      width: levelNumber === 4 ? 48 : 54,
      height: 19,
      damage: 1,
    }));
    const movingHazards = precisionRun
      ? [325, 520, 720, 920].map((x, index) => ({
        id: `precision-sentinel-${index + 1}`,
        type: 'moving',
        x,
        y: 535,
        width: 28,
        height: 30,
        color: '#ffb347',
        damage: 1,
        speed: 74 + index * 4,
        path: [{ x, y: 535 }, { x: x + 55, y: 535 }],
      }))
      : Array.from({ length: levelNumber - 1 }, (_, index) => {
        const x = switchPositions[index + 1] + 35;
        const y = index % 2 === 0 ? 435 : 420;
        return {
          id: `relay-sentinel-${index + 1}`,
          type: 'moving',
          x,
          y,
          width: 30,
          height: 28,
          color: '#ffb347',
          damage: 1,
          speed: 65 + levelNumber * 3,
          path: [{ x, y }, { x: x + 65, y }],
        };
      });
    const precisionHazards = precisionRun
      ? [
        {
          id: 'precision-moving-spike',
          type: 'spike',
          x: 490,
          y: 520,
          width: 42,
          height: 16,
          damage: 1,
          enabled: false,
          speed: 82,
          movementPattern: 'pingPong',
          path: [{ x: 490, y: 520 }, { x: 540, y: 520 }],
        },
        {
          id: 'precision-crusher-block',
          type: 'block',
          x: 710,
          y: 475,
          width: 30,
          height: 34,
          damage: 1,
          enabled: false,
          speed: 68,
          movementPattern: 'pingPong',
          path: [{ x: 710, y: 475 }, { x: 710, y: 520 }],
        },
        {
          id: 'precision-time-trap',
          type: 'timeTrap',
          x: 930,
          y: 535,
          width: 42,
          height: 38,
          damage: 1,
          speed: 60,
          movementPattern: 'loop',
          path: [{ x: 930, y: 535 }, { x: 975, y: 535 }],
          cycle: {
            activeDuration: 1.2,
            inactiveDuration: 2.4,
            offset: 0.2,
          },
          warningDuration: 0.6,
        },
      ]
      : [];
    const ultimateHazards = ultimateRun
      ? [
        {
          id: 'ultimate-moving-spike-1',
          type: 'spike',
          x: 380,
          y: 520,
          width: 38,
          height: 16,
          damage: 1,
          enabled: false,
          speed: 105,
          movementPattern: 'pingPong',
          path: [{ x: 380, y: 520 }, { x: 440, y: 520 }],
        },
        {
          id: 'ultimate-cross-block',
          type: 'block',
          x: 535,
          y: 510,
          width: 30,
          height: 32,
          damage: 1,
          enabled: false,
          speed: 90,
          movementPattern: 'loop',
          path: [{ x: 535, y: 510 }, { x: 595, y: 510 }],
        },
        {
          id: 'ultimate-time-trap',
          type: 'timeTrap',
          x: 690,
          y: 535,
          width: 40,
          height: 38,
          damage: 1,
          enabled: true,
          speed: 70,
          movementPattern: 'loop',
          path: [{ x: 690, y: 535 }, { x: 740, y: 535 }],
          cycle: {
            activeDuration: 1,
            inactiveDuration: 1.6,
            offset: 0.4,
          },
          warningDuration: 0.55,
        },
        {
          id: 'ultimate-moving-spike-2',
          type: 'spike',
          x: 850,
          y: 520,
          width: 40,
          height: 16,
          damage: 1,
          enabled: false,
          speed: 100,
          movementPattern: 'pingPong',
          path: [{ x: 850, y: 520 }, { x: 915, y: 520 }],
        },
        {
          id: 'ultimate-crusher-block',
          type: 'block',
          x: 1000,
          y: 480,
          width: 30,
          height: 34,
          damage: 1,
          enabled: false,
          speed: 88,
          movementPattern: 'pingPong',
          path: [{ x: 1000, y: 480 }, { x: 1000, y: 525 }],
        },
      ]
      : [];
    const checkpoints = ultimateRun
      ? [
        { id: 'ultimate-checkpoint-1', x: 350, y: 460, width: 24, height: 45, spawnX: 380 },
        { id: 'ultimate-checkpoint-2', x: 660, y: 460, width: 24, height: 45, spawnX: 690 },
        { id: 'ultimate-checkpoint-3', x: 970, y: 460, width: 24, height: 45, spawnX: 1000 },
      ]
      : precisionRun
      ? [
        { id: 'precision-checkpoint-1', x: 465, y: 460, width: 24, height: 45, spawnX: 495 },
        { id: 'precision-checkpoint-2', x: 865, y: 460, width: 24, height: 45, spawnX: 895 },
      ]
      : switchPositions
        .filter((_, index) => index > 0 && index % 2 === 0)
        .map((x, index) => ({
          id: `relay-checkpoint-${index + 1}`,
          x: x - 20,
          y: 548,
          width: 24,
          height: 45,
          spawnX: x + 8,
        }));

    const itemPositions = {
      2: [[170, 548], [650, 548], [1090, 548]],
      3: [[180, 548], [650, 548], [1100, 548]],
      4: [[220, 548], [620, 445], [930, 445]],
    }[levelNumber];
    const items = itemPositions.map(([x, y], index) => ({
      id: `relay-${levelNumber}-cell-${index + 1}`,
      x,
      y,
      width: 20,
      height: 26,
      points: 150,
    }));

    return new LevelLayout({
      id: 'switch-runner-relay',
      name: precisionRun
        ? 'LEVEL 3 // PRECISION RUN'
        : ultimateRun
          ? 'LEVEL 4 // ULTIMATE SWITCH CHALLENGE'
          : `LEVEL ${levelNumber} // SHIFTING RELAY`,
      levelNumber,
      floor: Object.freeze({ x: 0, y: 593, width: CONFIG.WIDTH, height: CONFIG.HEIGHT - 593 }),
      instructions: precisionRun
        ? 'TIME EACH JUMP // USE SWITCHES TO OPEN BULKHEADS // DISAPPEARING PLATFORMS RESET'
        : ultimateRun
          ? 'ORDER 1-7 // SWITCH 3 BEHIND 2 // WRONG PICK RESETS ROUTE (-1.5s)'
          : `RUN THROUGH ${switchPositions.length} SWITCHES // TIME YOUR JUMPS // REACH THE GATE BEFORE TIME RUNS OUT`,
      timeLimit: LEVEL_TIME_LIMITS[levelNumber],
      switches,
      switchPuzzle: ultimateRun
        ? {
          sequence: switches.map((switchObject) => switchObject.id),
          passThrough: [{
            switchId: 'relay-switch-3',
            whileExpected: 'relay-switch-2',
            direction: 'right',
          }],
          resetOnWrongActivation: true,
          wrongActivationPenaltySeconds: 1.5,
        }
        : null,
      platforms: [...movingPlatforms, ...precisionPlatforms, ...ultimatePlatforms],
      stageGeometry,
      hazards: [...hazardSpikes, ...movingHazards, ...precisionHazards, ...ultimateHazards],
      checkpoints,
      items,
      walls: [...precisionWalls, ...ultimateWalls, {
        id: 'relay-finish-gate',
        x: ultimateRun ? 1200 : 1170,
        y: 470,
        width: 20,
        height: 123,
        color: CONFIG.THEME.secondaryMagenta,
      }],
      finishGate: {
        x: ultimateRun ? 1200 : 1170,
        y: 470,
        width: ultimateRun ? 68 : 78,
        height: 123,
      },
    });
  };

  /**
   * Main application controller for Switch Runner.
   * Coordinates initialization, game state, input events, and the render loop.
   */
  class SwitchRunnerGame {
    /**
     * @param {string} canvasId
     */
    constructor(canvasId) {
      this.canvasManager = new CanvasManager(canvasId);
      this.ctx = this.canvasManager.ctx;
      this.titleScreen = new TitleScreen();
      this.renderer = new GameRenderer();
      this.collisionSystem = new CollisionSystem();
      this.settings = { soundEnabled: true };
      this.menuSelectionIndex = 0;
      this.confirmation = null;
      this.level = createDemoLevel();
      this.players = [
        new Player({
          x: 90,
          groundY: 593,
          width: 48,
          height: 88,
          speed: 300,
          color: CONFIG.THEME.primaryCyan,
        }),
        new Player({
          x: 150,
          groundY: 593,
          width: 42,
          height: 73,
          speed: 280,
          color: CONFIG.THEME.secondaryMagenta,
        }),
      ];
      this.scene = this.level;
      this.scene.players = this.players;
      this.tutorial = this._createTutorial(true);
      this.scene.tutorial = this.tutorial;
      this.pressedKeys = new Set();
      this.elapsed = 0;
      this.audioContext = null;
      this.masterGain = null;
      this.musicTimer = null;
      this.musicNoteIndex = 0;
      this.visualEffects = [];
      this.gameStatus = {
        state: CONFIG.STATES.MAIN_MENU,
        score: 0,
        awardedScoreEvents: new Set(),
        currentLevelScore: null,
        completedLevelSummaries: [],
        lastLevelSummary: null,
        scoreEventSequence: 0,
      };
      this.lastTimestamp = 0;
      this.rafId = null;

      this._bindEvents();
    }

    get state() {
      return this.gameStatus.state;
    }

    set state(nextState) {
      this.transitionTo(nextState);
    }

    transitionTo(nextState) {
      const currentState = this.gameStatus.state;
      if (nextState === currentState) {
        return false;
      }
      if (!Object.values(CONFIG.STATES).includes(nextState)) {
        throw new Error(`Unknown game state "${nextState}".`);
      }
      if (!STATE_TRANSITIONS[currentState].includes(nextState)) {
        throw new Error(`Game state transition "${currentState}" -> "${nextState}" is not allowed.`);
      }
      this.gameStatus.state = nextState;
      this.menuSelectionIndex = 0;
      this.confirmation = null;
      return true;
    }

    _createTutorial(guided) {
      return {
        guided,
        startPositions: guided ? this.players.map((player) => player.x) : [],
        movementComplete: !guided,
        jumpComplete: !guided,
        switchMechanicComplete: !guided,
        hint: guided
          ? {
            title: 'MOVE',
            message: 'Press A / D or LEFT / RIGHT to run.',
          }
          : null,
        toast: null,
        toastTimer: 0,
      };
    }

    getHudStatus() {
      const checkpoints = this.level.checkpoints || [];
      const switchesActivated = this.level.activationCount || 0;
      const switchTotal = this.level.switches.length;
      const nextSwitch = this.level.switchPuzzle
        ? this.level.switches.find((switchObject) =>
          switchObject.id === this.level.getNextSwitchId()
        )
        : null;
      const objective = switchesActivated < switchTotal
        ? nextSwitch
          ? `Activate switch ${nextSwitch.label} in sequence.`
          : `Activate all ${switchTotal} switches.`
        : 'Reach the finish gate.';
      const checkpointsActivated = checkpoints.filter((checkpoint) => checkpoint.activated).length;
      const items = this.level.items || [];
      const itemsCollected = items.filter((item) => item.collected).length;
      const playerCheckpoints = this.players.map((player) => {
        const checkpointIndex = checkpoints.findIndex((checkpoint) =>
          checkpoint.id === player.checkpointId
        );
        return checkpointIndex < 0 ? 'START' : `CP${checkpointIndex + 1}`;
      });

      return {
        state: this.state,
        levelName: this.level.name,
        objective,
        switchesActivated,
        switchTotal,
        checkpointsActivated,
        checkpointTotal: checkpoints.length,
        playerCheckpoints,
        itemsCollected,
        itemTotal: items.length,
        score: this.gameStatus.score,
        timeRemaining: this.level.timeRemaining,
        scoreSummary: [CONFIG.STATES.LEVEL_COMPLETE, CONFIG.STATES.VICTORY].includes(this.state)
          ? this.gameStatus.lastLevelSummary
          : null,
        players: this.players.map((player, index) => ({
          name: index === 0 ? 'CYAN' : 'MAGENTA',
          color: player.color,
          health: player.health,
          maxHealth: player.maxHealth,
          hitFlashTimer: player.hitFlashTimer,
        })),
      };
    }

    _beginLevelScoring() {
      this.gameStatus.currentLevelScore = {
        levelNumber: this.level.levelNumber,
        levelName: this.level.name,
        switchPoints: 0,
        switchesActivated: 0,
        itemPoints: 0,
        itemsCollected: 0,
        checkpointPoints: 0,
        checkpointsActivated: 0,
        completionPoints: 0,
        timeBonusPoints: 0,
        damagePenalty: 0,
        damageCount: 0,
        deathPenalty: 0,
        deathCount: 0,
        finalScore: 0,
      };
      this.gameStatus.awardedScoreEvents.clear();
      this.gameStatus.scoreEventSequence = 0;
      this._refreshTotalScore();
    }

    _refreshTotalScore() {
      const completedScore = this.gameStatus.completedLevelSummaries.reduce(
        (total, summary) => total + summary.finalScore,
        0
      );
      const current = this.gameStatus.currentLevelScore;
      if (current) {
        const rewards = current.switchPoints + current.itemPoints + current.checkpointPoints +
          current.completionPoints + current.timeBonusPoints;
        const penalties = current.damagePenalty + current.deathPenalty;
        current.finalScore = Math.max(0, rewards - penalties);
      }
      this.gameStatus.score = completedScore + (current ? current.finalScore : 0);
    }

    _recordScore(eventId, category, points, countCategory) {
      const current = this.gameStatus.currentLevelScore;
      if (!current) {
        throw new Error('Cannot record score without an active level scorecard.');
      }
      if (this.gameStatus.awardedScoreEvents.has(eventId)) {
        return false;
      }
      if (!Number.isFinite(points) || points < 0 ||
          !Object.prototype.hasOwnProperty.call(current, category) ||
          (countCategory && !Object.prototype.hasOwnProperty.call(current, countCategory))) {
        throw new Error('Score event contains an invalid category or point value.');
      }

      this.gameStatus.awardedScoreEvents.add(eventId);
      current[category] += points;
      if (countCategory) {
        current[countCategory] += 1;
      }
      this._refreshTotalScore();
      return true;
    }

    _awardScore(eventId, category, points, countCategory) {
      return this._recordScore(eventId, category, points, countCategory);
    }

    _penalizeScore(eventId, category, points, countCategory) {
      return this._recordScore(eventId, category, points, countCategory);
    }

    _finalizeLevelScore() {
      const current = this.gameStatus.currentLevelScore;
      if (!current) {
        throw new Error('Cannot complete a level without an active scorecard.');
      }

      this._awardScore('level-completion', 'completionPoints', 500);
      if (this.level.timeLimit !== null) {
        const remainingRatio = Math.max(0, Math.min(1,
          this.level.timeRemaining / this.level.timeLimit
        ));
        const timeBonus = Math.floor(remainingRatio * 1000);
        this._awardScore('time-bonus', 'timeBonusPoints', timeBonus);
      }

      this._refreshTotalScore();
      const summary = {
        ...current,
        totalScore: this.gameStatus.score,
      };
      this.gameStatus.completedLevelSummaries.push(summary);
      this.gameStatus.lastLevelSummary = summary;
      this.gameStatus.currentLevelScore = null;
      this._refreshTotalScore();
    }

    /**
     * Starts the main requestAnimationFrame loop.
     */
    start() {
      if (this.rafId !== null) {
        return;
      }
      this.lastTimestamp = performance.now();
      const tick = (timestamp) => {
        const rawDt = (timestamp - this.lastTimestamp) / 1000;
        this.lastTimestamp = timestamp;
        const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DELTA_SECONDS);

        this.update(dt);
        this.render();

        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }

    /**
     * Updates the active game screen/state.
     * @param {number} dt
     */
    update(dt) {
      if (this.state !== CONFIG.STATES.PAUSED &&
          this.state !== CONFIG.STATES.MAIN_MENU) {
        this._updateVisualEffects(dt);
      }
      if (this.state === CONFIG.STATES.MAIN_MENU) {
        this.titleScreen.update(dt);
      } else if (this.state === CONFIG.STATES.PLAYING) {
        this.elapsed += dt;
        if (this.level.timeRemaining !== null) {
          this.level.timeRemaining = Math.max(0, this.level.timeRemaining - dt);
          if (this.level.timeRemaining === 0) {
            this.transitionTo(CONFIG.STATES.GAME_OVER);
            this.pressedKeys.clear();
            return;
          }
        }
        this.level.update(dt, this.players);
        this._updateHazardWarningSounds();
        const input = {
          left: this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft'),
          right: this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight'),
          jump: this.pressedKeys.has('Space'),
        };
        for (const player of this.players) {
          const previousX = player.x;
          const previousLandingEffect = player.landingEffect;
          player.update(dt, input, this.collisionSystem, this.scene);
          if (player.jumpStarted) {
            this._emitVisualBurst(
              player.x + player.width / 2,
              player.groundY - 2,
              player.color
            );
            this._playTone(310, 0.16, 'sine', 0.045, 470);
          }
          if (player.landingEffect > previousLandingEffect) {
            this._emitVisualBurst(
              player.x + player.width / 2,
              player.groundY,
              player.color,
              6
            );
            this._playTone(190, 0.12, 'triangle', 0.035, 130);
          }
          const switchResult = this.level.processSwitchCrossings(
            player,
            previousX,
            this.players
          );
          if (switchResult.incorrect) {
            this._handleIncorrectSwitch(switchResult.incorrect);
            break;
          }
          for (const switchObject of switchResult.activated) {
            this._playSwitchSound();
            this._onSwitchActivated(switchObject);
          }
          this._updatePlayerCheckpoint(player);
          this._collectPlayerItems(player);
          this._resolvePlayerHazards(player);
          if (this._checkFinish(player)) {
            break;
          }
        }
        this._updateTutorial(dt);
      } else if (this.state === CONFIG.STATES.LEVEL_COMPLETE ||
          this.state === CONFIG.STATES.GAME_OVER ||
          this.state === CONFIG.STATES.VICTORY) {
        this.level.updateTransformations(dt, this.players);
        if (this.state !== CONFIG.STATES.GAME_OVER) {
          this._updateTutorial(dt);
        }
      }
    }

    _updateTutorial(dt) {
      if (this.tutorial.toastTimer > 0) {
        this.tutorial.toastTimer = Math.max(0, this.tutorial.toastTimer - dt);
        if (this.tutorial.toastTimer === 0) {
          this.tutorial.toast = null;
        }
      }

      if (!this.tutorial.guided) {
        return;
      }

      if (!this.tutorial.movementComplete &&
          this.players.some((player, index) =>
            Math.abs(player.x - this.tutorial.startPositions[index]) >= 24
          )) {
        this.tutorial.movementComplete = true;
      }
      if (!this.tutorial.jumpComplete &&
          this.players.some((player) => !player.isGrounded && player.velocity.y < 0)) {
        this.tutorial.jumpComplete = true;
      }

      const firstSwitch = this.level.switches[0];
      const approachingFirstSwitch = firstSwitch && this.players.some((player) =>
        player.x + player.width >= firstSwitch.x - 52
      );
      if (this.level.switches[0] && this.level.switches[0].activated) {
        this.tutorial.switchMechanicComplete = true;
      }

      if (!this.tutorial.movementComplete) {
        this.tutorial.hint = {
          title: 'MOVE',
          message: 'Press A / D or LEFT / RIGHT to run.',
        };
      } else if (approachingFirstSwitch && !this.tutorial.switchMechanicComplete) {
        this.tutorial.hint = {
          title: 'SWITCH MECHANIC',
          message: 'Run through each numbered switch to reshape the route behind you.',
        };
      } else if (!this.tutorial.jumpComplete && !this.tutorial.switchMechanicComplete) {
        this.tutorial.hint = {
          title: 'JUMP',
          message: 'Press SPACE to reach the raised platforms.',
        };
      } else {
        this.tutorial.hint = null;
      }
    }

    _onSwitchActivated(switchObject) {
      const switchNumber = this.level.switches.indexOf(switchObject) + 1;
      const isLastSwitch = this.level.activationCount === this.level.switches.length;
      this._emitVisualBurst(
        switchObject.x + switchObject.width / 2,
        switchObject.y + switchObject.height / 2,
        switchObject.color || CONFIG.THEME.primaryCyan,
        10
      );
      const targetGroups = {
        platform: this.level.platforms,
        obstacle: this.level.obstacles,
        wall: this.level.walls,
        stage: this.level.stageGeometry,
      };
      for (const target of switchObject.targets || []) {
        const targetObject = (targetGroups[target.type] || []).find((item) =>
          item.id === target.id
        );
        if (targetObject) {
          this._emitVisualBurst(
            targetObject.x + targetObject.width / 2,
            targetObject.y + targetObject.height / 2,
            targetObject.color || switchObject.color || CONFIG.THEME.primaryCyan,
            6
          );
        }
      }
      this._awardScore(`switch-${switchObject.id}`, 'switchPoints', 100, 'switchesActivated');
      if (this.tutorial.guided) {
        this.tutorial.switchMechanicComplete = true;
      }
      let message = 'A new platform appeared behind you.';
      if (isLastSwitch) {
        message = 'Gate open! Run to the finish.';
      } else if (this.level.levelNumber === 3) {
        message = 'Bulkhead open. Watch the newly deployed platform.';
      } else if (this.level.levelNumber === 4) {
        const nextSwitch = this.level.switches.find((item) =>
          item.id === this.level.getNextSwitchId()
        );
        message = `Correct ${switchNumber}/${this.level.switches.length}. ${
          nextSwitch ? `Next: switch ${nextSwitch.label}.` : 'Sequence complete.'
        }`;
      } else if (this.level.id === 'switch-runner-relay') {
        message = 'Relay shifted! Keep moving and watch your footing.';
      }
      this.tutorial.toast = {
        title: `SWITCH ${switchNumber} ACTIVATED`,
        message,
      };
      this.tutorial.toastTimer = 2.8;
    }

    _handleIncorrectSwitch(incorrect) {
      const puzzle = this.level.switchPuzzle;
      if (!puzzle) {
        return;
      }

      const actualNumber = this.level.switches.indexOf(incorrect.switchObject) + 1;
      const expectedSwitch = this.level.switches.find((item) =>
        item.id === incorrect.expectedSwitchId
      );
      const penalty = puzzle.wrongActivationPenaltySeconds;
      if (puzzle.resetOnWrongActivation) {
        this.level.resetSwitchPuzzle();
        for (let index = 0; index < this.players.length; index += 1) {
          const player = this.players[index];
          player.x = index === 0 ? 70 : 125;
          player.y = 593 - player.height;
          player.groundY = 593;
          player.velocity.x = 0;
          player.velocity.y = 0;
          player.isGrounded = true;
          player.groundPlatformId = null;
          player.jumpHeld = false;
          player.state = 'idle';
          player.landingEffect = 0;
          player.safePosition = { x: player.x, y: player.y, groundY: 593 };
          player.checkpointId = null;
          player.invulnerabilityTimer = Math.max(player.invulnerabilityTimer, 0.75);
        }
        this.pressedKeys.clear();
      }

      if (this.level.timeRemaining !== null) {
        this.level.timeRemaining = Math.max(0, this.level.timeRemaining - penalty);
      }
      this.tutorial.toast = {
        title: puzzle.resetOnWrongActivation
          ? 'WRONG SWITCH // PUZZLE RESET'
          : 'WRONG SWITCH',
        message: `Switch ${actualNumber} was out of order. ${
          expectedSwitch ? `Switch ${expectedSwitch.label} is next. ` : ''
        }${puzzle.resetOnWrongActivation ? 'Route restored. ' : ''}${
          penalty > 0 ? `-${penalty}s.` : ''
        }`,
        type: 'error',
      };
      this.tutorial.toastTimer = 2.8;

      if (this.level.timeRemaining === 0) {
        this.transitionTo(CONFIG.STATES.GAME_OVER);
        this.pressedKeys.clear();
      }
    }

    _updatePlayerCheckpoint(player) {
      const checkpoints = this.level.checkpoints;
      const currentIndex = checkpoints.findIndex((checkpoint) =>
        checkpoint.id === player.checkpointId
      );
      for (let index = 0; index < checkpoints.length; index += 1) {
        const checkpoint = checkpoints[index];
        if (index <= currentIndex || !CollisionSystem.intersects(player, checkpoint)) {
          continue;
        }
        player.setCheckpoint(checkpoint);
        if (!checkpoint.activated) {
          checkpoint.activated = true;
          this._onCheckpointActivated(checkpoint);
        }
      }
    }

    _onCheckpointActivated(checkpoint) {
      const index = this.level.checkpoints.indexOf(checkpoint) + 1;
      this._emitVisualBurst(
        checkpoint.x + checkpoint.width / 2,
        checkpoint.y + checkpoint.height / 2,
        CONFIG.THEME.primaryCyan,
        10
      );
      this._playTone(520, 0.28, 'sine', 0.055, 780);
      this._awardScore(`checkpoint-${checkpoint.id}`, 'checkpointPoints', 250,
        'checkpointsActivated');
      this.tutorial.toast = {
        title: `CHECKPOINT ${index} SAVED`,
        message: 'Respawn point updated. Keep moving.',
      };
      this.tutorial.toastTimer = 2.8;
    }

    _collectPlayerItems(player) {
      for (const item of this.level.items || []) {
        if (item.collected || !CollisionSystem.intersects(player, item)) {
          continue;
        }
        item.collected = true;
        this._awardScore(`item-${item.id}`, 'itemPoints', item.points, 'itemsCollected');
        this.tutorial.toast = {
          title: `ENERGY CELL +${item.points}`,
          message: 'Optional pickup collected.',
        };
        this.tutorial.toastTimer = 2.2;
      }
    }

    _resolvePlayerHazards(player) {
      let touchedHazard = null;
      for (const hazard of this.level.hazards) {
        if (hazard.enabled && hazard.active &&
            this._intersectsSweptHazard(player, hazard)) {
          touchedHazard = hazard;
          break;
        }
      }
      if (!touchedHazard) {
        for (const platform of this.level.platforms) {
          if (platform.dangerous && platform.enabled && !platform.destroyed &&
              (this._intersectsSweptHazard(player, platform) ||
                (player.isGrounded && player.groundPlatformId === platform.id))) {
            touchedHazard = platform;
            break;
          }
        }
      }
      if (!touchedHazard) {
        for (const obstacle of this.level.obstacles) {
          if (obstacle.damageOnContact && obstacle.enabled !== false &&
              !obstacle.destroyed && this._intersectsSweptHazard(player, obstacle)) {
            touchedHazard = obstacle;
            break;
          }
        }
      }
      const damageAmount = touchedHazard && (touchedHazard.damage || 1);
      if (touchedHazard && player.takeDamage(damageAmount)) {
        const impactX = player.x + player.width / 2;
        const impactY = player.y + player.height / 2;
        this._emitVisualBurst(impactX, impactY, '#ff4968', 12);
        this._playTone(260, 0.24, 'sawtooth', 0.07, 110);
        const eventId = this.gameStatus.scoreEventSequence;
        this.gameStatus.scoreEventSequence += 1;
        this._penalizeScore(`damage-${eventId}`, 'damagePenalty', 75 * damageAmount, 'damageCount');
        if (player.health === 0) {
          this._penalizeScore(`death-${eventId}`, 'deathPenalty', 250, 'deathCount');
          player.recover();
          this.level.resetDynamicStateForRespawn(this.players);
          this._emitVisualBurst(
            player.x + player.width / 2,
            player.y + player.height / 2,
            player.color || CONFIG.THEME.primaryCyan,
            14
          );
          this._playTone(420, 0.38, 'sine', 0.065, 840);
        }
      }
    }

    _intersectsSweptHazard(player, hazard) {
      const rotation = hazard.rotation || 0;
      const boundsWidth = Math.abs(Math.cos(rotation)) * hazard.width +
        Math.abs(Math.sin(rotation)) * hazard.height;
      const boundsHeight = Math.abs(Math.sin(rotation)) * hazard.width +
        Math.abs(Math.cos(rotation)) * hazard.height;
      const boundsX = hazard.x + (hazard.width - boundsWidth) / 2;
      const boundsY = hazard.y + (hazard.height - boundsHeight) / 2;
      const dx = hazard.dx || 0;
      const dy = hazard.dy || 0;
      const x = Math.min(boundsX, boundsX - dx);
      const y = Math.min(boundsY, boundsY - dy);
      const width = boundsWidth + Math.abs(dx);
      const height = boundsHeight + Math.abs(dy);
      return player.x < x + width &&
        player.x + player.width > x &&
        player.y < y + height &&
        player.y + player.height > y;
    }

    _checkFinish(player) {
      const finishGate = this.level.finishGate;
      if (!finishGate ||
          this.level.activationCount < this.level.switches.length ||
          !CollisionSystem.intersects(player, finishGate)) {
        return false;
      }
      this.level.completed = true;
      this._finalizeLevelScore();
      this.pressedKeys.clear();
      this.transitionTo(this.level.levelNumber === 4
        ? CONFIG.STATES.VICTORY
        : CONFIG.STATES.LEVEL_COMPLETE);
      return true;
    }

    _startTimedLevel(levelNumber) {
      const replayingFinalLevel = this.state === CONFIG.STATES.VICTORY && levelNumber === 4;
      if (replayingFinalLevel) {
        this.gameStatus.completedLevelSummaries =
          this.gameStatus.completedLevelSummaries.filter((summary) => summary.levelNumber !== 4);
        this.gameStatus.lastLevelSummary =
          this.gameStatus.completedLevelSummaries[this.gameStatus.completedLevelSummaries.length - 1] || null;
        this._refreshTotalScore();
      }
      this.level = createTimedLevel(levelNumber);
      this.scene = this.level;
      this.scene.players = this.players;
      this._beginLevelScoring();
      this._resetPlayersForLevel([70, 125], levelNumber);
      this.tutorial = this._createTutorial(false);
      this.scene.tutorial = this.tutorial;
      this.elapsed = 0;
      this.visualEffects.length = 0;
      this.pressedKeys.clear();
      this.transitionTo(CONFIG.STATES.PLAYING);
    }

    _resetPlayersForLevel(startPositions, levelNumber) {
      for (let index = 0; index < this.players.length; index += 1) {
        const player = this.players[index];
        player.speed = player.baseSpeed * (levelNumber === 4 ? 1.08 : 1);
        player.x = startPositions[index];
        player.y = 593 - player.height;
        player.groundY = 593;
        player.velocity.x = 0;
        player.velocity.y = 0;
        player.isGrounded = true;
        player.groundPlatformId = null;
        player.health = player.maxHealth;
        player.invulnerabilityTimer = 0;
        player.hitFlashTimer = 0;
        player.jumpHeld = false;
        player.state = 'idle';
        player.landingEffect = 0;
        player.safePosition = { x: player.x, y: player.y, groundY: 593 };
        player.checkpointId = null;
      }
    }

    _prepareTrainingLevel() {
      this.level = createDemoLevel();
      this.scene = this.level;
      this.scene.players = this.players;
      this._resetPlayersForLevel([90, 150], null);
      this.tutorial = this._createTutorial(true);
      this.scene.tutorial = this.tutorial;
      this.elapsed = 0;
      this.visualEffects.length = 0;
      this.pressedKeys.clear();
    }

    _startNewGame(resetScore) {
      this._prepareTrainingLevel();
      if (resetScore !== false) {
        this._resetRunScore();
      }
      this._beginLevelScoring();
      this.transitionTo(CONFIG.STATES.PLAYING);
    }

    _resetRunScore() {
      this.gameStatus.score = 0;
      this.gameStatus.completedLevelSummaries = [];
      this.gameStatus.lastLevelSummary = null;
      this.gameStatus.currentLevelScore = null;
      this.gameStatus.awardedScoreEvents.clear();
    }

    _startSelectedLevel(levelNumber) {
      if (levelNumber === 1) {
        this._startNewGame();
        return;
      }
      this._resetRunScore();
      this._startTimedLevel(levelNumber);
    }

    _returnToMainMenu() {
      this._prepareTrainingLevel();
      this.titleScreen.setPage('MAIN_MENU');
      this.gameStatus.currentLevelScore = null;
      this.gameStatus.awardedScoreEvents.clear();
      this._refreshTotalScore();
      this.transitionTo(CONFIG.STATES.MAIN_MENU);
    }

    _activateMainMenuButton(button) {
      if (button.action === 'start') {
        this._startNewGame();
      } else if (button.action === 'levels') {
        this.titleScreen.setPage('LEVELS');
      } else if (button.action === 'controls') {
        this.titleScreen.setPage('CONTROLS');
      } else if (button.action === 'settings') {
        this.titleScreen.setPage('SETTINGS');
      } else if (button.action === 'back') {
        this.titleScreen.setPage('MAIN_MENU');
      } else if (button.action === 'toggle-sound') {
        this._setSoundEnabled(!this.settings.soundEnabled);
      } else if (button.action === 'select-level') {
        this._startSelectedLevel(button.levelNumber);
      }
    }

    _getOverlayButtons() {
      if (this.confirmation) {
        const verb = this.confirmation.action === 'restart' ? 'RESTART' : 'QUIT';
        return [
          { id: 'confirm', action: 'confirm', label: `YES, ${verb}`, x: 385, y: 414, width: 240, height: 50, danger: true },
          { id: 'cancel', action: 'cancel', label: 'CANCEL', x: 655, y: 414, width: 240, height: 50 },
        ];
      }
      if (this.state === CONFIG.STATES.PAUSED) {
        return [
          { id: 'resume', action: 'resume', label: 'RESUME', x: 365, y: 405, width: 170, height: 50 },
          { id: 'restart', action: 'request-restart', label: 'RESTART LEVEL', x: 555, y: 405, width: 170, height: 50, danger: true },
          { id: 'menu', action: 'request-quit', label: 'MAIN MENU', x: 745, y: 405, width: 170, height: 50 },
        ];
      }
      if (this.state === CONFIG.STATES.LEVEL_COMPLETE) {
        return [
          { id: 'continue', action: 'continue', label: this.level.levelNumber < 4 ? 'NEXT LEVEL' : 'CONTINUE', x: 385, y: 456, width: 240, height: 42 },
          { id: 'menu', action: 'request-quit', label: 'MAIN MENU', x: 655, y: 456, width: 240, height: 42 },
        ];
      }
      if (this.state === CONFIG.STATES.GAME_OVER) {
        return [
          { id: 'retry', action: 'request-restart', label: 'RETRY LEVEL', x: 385, y: 405, width: 240, height: 50, danger: true },
          { id: 'menu', action: 'request-quit', label: 'MAIN MENU', x: 655, y: 405, width: 240, height: 50 },
        ];
      }
      if (this.state === CONFIG.STATES.VICTORY) {
        return [
          { id: 'replay', action: 'request-restart', label: 'REPLAY LEVEL 4', x: 385, y: 456, width: 240, height: 42 },
          { id: 'menu', action: 'request-quit', label: 'MAIN MENU', x: 655, y: 456, width: 240, height: 42 },
        ];
      }
      return [];
    }

    _requestConfirmation(action) {
      this.confirmation = {
        action,
        message: action === 'restart'
          ? 'Restarting will discard this level attempt.'
          : this.level.completed
            ? 'Return to the main menu?'
            : 'Leaving now will discard this level attempt.',
      };
      this.menuSelectionIndex = 0;
    }

    _activateOverlayButton(button) {
      if (this.confirmation) {
        if (button.action === 'cancel') {
          this.confirmation = null;
          this.menuSelectionIndex = 0;
        } else if (button.action === 'confirm') {
          const action = this.confirmation.action;
          this.confirmation = null;
          if (action === 'restart') {
            this._retryCurrentLevel();
          } else {
            this._returnToMainMenu();
          }
        }
        return;
      }

      if (button.action === 'resume') {
        this.transitionTo(CONFIG.STATES.PLAYING);
      } else if (button.action === 'request-restart') {
        this._requestConfirmation('restart');
      } else if (button.action === 'request-quit') {
        this._requestConfirmation('quit');
      } else if (button.action === 'continue') {
        if (this.level.levelNumber >= 2 && this.level.levelNumber < 4) {
          this._startTimedLevel(this.level.levelNumber + 1);
        } else {
          this._startLevelTwo();
        }
      }
    }

    _handleMenuNavigation(code, event) {
      if (![CONFIG.STATES.MAIN_MENU, CONFIG.STATES.PAUSED,
        CONFIG.STATES.LEVEL_COMPLETE, CONFIG.STATES.GAME_OVER,
        CONFIG.STATES.VICTORY].includes(this.state)) {
        return false;
      }
      const buttons = this.state === CONFIG.STATES.MAIN_MENU
        ? this.titleScreen.getMenuButtons(this.settings)
        : this._getOverlayButtons();
      const isPrevious = code === 'ArrowUp' || code === 'ArrowLeft' ||
        (code === 'Tab' && event.shiftKey);
      const isNext = code === 'ArrowDown' || code === 'ArrowRight' ||
        (code === 'Tab' && !event.shiftKey);
      if (isPrevious || isNext) {
        event.preventDefault();
        const direction = isPrevious ? -1 : 1;
        if (this.state === CONFIG.STATES.MAIN_MENU) {
          this.titleScreen.moveSelection(direction, this.settings);
        } else if (buttons.length) {
          this.menuSelectionIndex = (this.menuSelectionIndex + direction + buttons.length) % buttons.length;
        }
        return true;
      }
      if (code === 'Enter' || code === 'Space') {
        event.preventDefault();
        if (this.state === CONFIG.STATES.MAIN_MENU) {
          const button = this.titleScreen.getSelectedButton(this.settings);
          if (button) {
            this._activateMainMenuButton(button);
          }
        } else if (buttons[this.menuSelectionIndex]) {
          this._activateOverlayButton(buttons[this.menuSelectionIndex]);
        }
        return true;
      }
      return false;
    }

    _startLevelTwo() {
      this._startTimedLevel(2);
    }

    _retryCurrentLevel() {
      if (this.level.levelNumber >= 2 && this.level.levelNumber <= 4) {
        this._startTimedLevel(this.level.levelNumber);
      } else {
        this._startNewGame(false);
      }
    }

    /**
     * Renders the active game screen/state to the 1280x720 canvas.
     */
    render() {
      this.canvasManager.clear();

      if (this.state === CONFIG.STATES.MAIN_MENU) {
        this.titleScreen.render(this.ctx, this.settings);
      } else {
        this.renderer.render(
          this.ctx,
          this.scene,
          this.elapsed,
          this.state === CONFIG.STATES.PAUSED,
          this.state,
          this.getHudStatus(),
          this._getOverlayButtons(),
          this.menuSelectionIndex,
          this.confirmation,
          this.visualEffects
        );
      }
    }

    _bindEvents() {
      const canvas = this.canvasManager.canvas;

      canvas.addEventListener('mousemove', (event) => {
        const point = this.canvasManager.toLogicalCoords(event.clientX, event.clientY);
        if (this.state === CONFIG.STATES.MAIN_MENU) {
          this.titleScreen.setPointerPosition(point, this.settings);
          canvas.style.cursor = this.titleScreen.hoveredButtonIndex >= 0 ? 'pointer' : 'default';
          return;
        }
        const buttons = this._getOverlayButtons();
        const hoveredIndex = buttons.findIndex((button) =>
          point.x >= button.x &&
          point.x <= button.x + button.width &&
          point.y >= button.y &&
          point.y <= button.y + button.height
        );
        if (hoveredIndex >= 0) {
          this.menuSelectionIndex = hoveredIndex;
        }
        canvas.style.cursor = hoveredIndex >= 0 ? 'pointer' : 'default';
      });

      canvas.addEventListener('click', (event) => {
        this._initializeAudio();
        const point = this.canvasManager.toLogicalCoords(event.clientX, event.clientY);
        if (this.state === CONFIG.STATES.MAIN_MENU) {
          const button = this.titleScreen.getButtonAt(point, this.settings);
          if (button) {
            this._activateMainMenuButton(button);
          }
          return;
        }
        const buttons = this._getOverlayButtons();
        const buttonIndex = buttons.findIndex((button) =>
          point.x >= button.x &&
          point.x <= button.x + button.width &&
          point.y >= button.y &&
          point.y <= button.y + button.height
        );
        if (buttonIndex >= 0) {
          this.menuSelectionIndex = buttonIndex;
          this._activateOverlayButton(buttons[buttonIndex]);
        }
      });

      window.addEventListener('keydown', (event) => {
        if (!event.repeat && this.settings.soundEnabled) {
          this._initializeAudio();
        }
        if (event.repeat && (event.code === 'Enter' || event.code === 'Space')) {
          return;
        }
        if (this.state === CONFIG.STATES.MAIN_MENU) {
          if (event.code === 'Escape' && this.titleScreen.page !== 'MAIN_MENU') {
            event.preventDefault();
            this.titleScreen.setPage('MAIN_MENU');
            return;
          }
          if (this._handleMenuNavigation(event.code, event)) {
            return;
          }
          return;
        }

        if (event.code === 'Escape') {
          event.preventDefault();
          if (event.repeat) {
            return;
          }
          if (this.confirmation) {
            this.confirmation = null;
            this.menuSelectionIndex = 0;
          } else if (this.state === CONFIG.STATES.PLAYING) {
            this.pressedKeys.clear();
            this.transitionTo(CONFIG.STATES.PAUSED);
          } else if (this.state === CONFIG.STATES.PAUSED) {
            this.transitionTo(CONFIG.STATES.PLAYING);
          } else if ([CONFIG.STATES.LEVEL_COMPLETE, CONFIG.STATES.GAME_OVER,
            CONFIG.STATES.VICTORY].includes(this.state)) {
            this._requestConfirmation('quit');
          }
          return;
        }

        if (!this.confirmation && event.code === 'KeyM' &&
            [CONFIG.STATES.PAUSED, CONFIG.STATES.LEVEL_COMPLETE,
              CONFIG.STATES.GAME_OVER, CONFIG.STATES.VICTORY].includes(this.state)) {
          event.preventDefault();
          this._requestConfirmation('quit');
          return;
        }

        if (this.confirmation && (event.code === 'KeyY' || event.code === 'KeyN')) {
          event.preventDefault();
          const buttons = this._getOverlayButtons();
          this._activateOverlayButton(buttons[event.code === 'KeyY' ? 0 : 1]);
          return;
        }
        if (!this.confirmation && this.state === CONFIG.STATES.GAME_OVER &&
            event.code === 'KeyR') {
          event.preventDefault();
          this._requestConfirmation('restart');
          return;
        }

        if (this._handleMenuNavigation(event.code, event)) {
          return;
        }

        const controlKeys = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space'];
        if (event.repeat) {
          if (controlKeys.includes(event.code)) {
            event.preventDefault();
          }
          return;
        }
        if (this.state === CONFIG.STATES.PLAYING && controlKeys.includes(event.code)) {
          event.preventDefault();
          this.pressedKeys.add(event.code);
        } else if (this.state !== CONFIG.STATES.PLAYING && controlKeys.includes(event.code)) {
          event.preventDefault();
        }
      });

      window.addEventListener('keyup', (event) => {
        this.pressedKeys.delete(event.code);
      });

      window.addEventListener('blur', () => {
        this.pressedKeys.clear();
      });
    }

    _emitVisualBurst(x, y, color, particleCount) {
      const count = particleCount === undefined ? 8 : particleCount;
      const duration = 0.42;
      this.visualEffects.push({
        type: 'ring',
        x,
        y,
        color,
        size: 34,
        life: duration,
        duration,
      });
      for (let index = 0; index < count; index += 1) {
        const angle = (Math.PI * 2 * index) / count;
        const speed = 42 + (index % 3) * 18;
        const particleLife = 0.3 + (index % 2) * 0.08;
        this.visualEffects.push({
          type: 'spark',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 16,
          color,
          size: 2 + (index % 3),
          life: particleLife,
          duration: particleLife,
        });
      }
      if (this.visualEffects.length > 72) {
        this.visualEffects.splice(0, this.visualEffects.length - 72);
      }
    }

    _updateVisualEffects(dt) {
      for (let index = this.visualEffects.length - 1; index >= 0; index -= 1) {
        const effect = this.visualEffects[index];
        effect.life -= dt;
        if (effect.life <= 0) {
          this.visualEffects.splice(index, 1);
          continue;
        }
        if (effect.type === 'spark') {
          effect.x += effect.vx * dt;
          effect.y += effect.vy * dt;
          effect.vy += 90 * dt;
        }
      }
    }

    _updateHazardWarningSounds() {
      for (const hazard of this.level.hazards || []) {
        if (hazard.warning && !hazard.warningSoundActive) {
          this._playTone(880, 0.11, 'square', 0.018, 660);
          hazard.warningSoundActive = true;
        } else if (!hazard.warning) {
          hazard.warningSoundActive = false;
        }
      }
    }

    _setSoundEnabled(enabled) {
      this.settings.soundEnabled = enabled;
      if (!enabled) {
        if (this.musicTimer !== null) {
          window.clearInterval(this.musicTimer);
          this.musicTimer = null;
        }
        if (this.masterGain && this.audioContext) {
          this.masterGain.gain.setTargetAtTime(
            0,
            this.audioContext.currentTime,
            0.025
          );
        }
        return;
      }
      this._initializeAudio();
    }

    _initializeAudio() {
      if (!this.settings.soundEnabled) {
        return;
      }
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!this.audioContext && AudioContextClass) {
        this.audioContext = new AudioContextClass();
        this.masterGain = this.audioContext.createGain();
        this.masterGain.gain.value = 0.3;
        this.masterGain.connect(this.audioContext.destination);
      }
      if (!this.audioContext) {
        return;
      }
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      }
      this.masterGain.gain.setTargetAtTime(
        0.3,
        this.audioContext.currentTime,
        0.025
      );
      this._startBackgroundMusic();
    }

    _startBackgroundMusic() {
      if (this.musicTimer !== null || !this.audioContext) {
        return;
      }
      const notes = [220, 330, 392, 330, 247, 370, 440, 370];
      const playNextNote = () => {
        if (!this.settings.soundEnabled) {
          return;
        }
        const note = notes[this.musicNoteIndex % notes.length];
        this.musicNoteIndex += 1;
        this._playTone(note, 0.5, 'sine', 0.055, note * 0.985);
      };
      playNextNote();
      this.musicTimer = window.setInterval(playNextNote, 650);
    }

    _playTone(startFrequency, duration, waveform, volume, endFrequency) {
      if (!this.settings.soundEnabled || !this.audioContext || !this.masterGain) {
        return;
      }
      const oscillator = this.audioContext.createOscillator();
      const envelope = this.audioContext.createGain();
      const now = this.audioContext.currentTime;
      const fadeIn = Math.min(0.025, duration * 0.2);
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(startFrequency, now);
      if (endFrequency > 0 && endFrequency !== startFrequency) {
        oscillator.frequency.exponentialRampToValueAtTime(
          endFrequency,
          now + duration
        );
      }
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(volume, now + fadeIn);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(envelope);
      envelope.connect(this.masterGain);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + duration + 0.01);
    }

    _playSwitchSound() {
      this._playTone(660, 0.19, 'triangle', 0.1, 990);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const game = new SwitchRunnerGame('game-canvas');
    SwitchRunner.instance = game;
    game.start();
  });

  SwitchRunner.SwitchRunnerGame = SwitchRunnerGame;
  window.SwitchRunner = SwitchRunner;
})();
