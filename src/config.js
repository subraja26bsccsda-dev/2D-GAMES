(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};

  /**
   * Core configuration, resolution, and dark futuristic theme tokens.
   */
  SwitchRunner.CONFIG = Object.freeze({
    TITLE: 'SWITCH RUNNER',
    SUBTITLE: 'DUAL-POLARITY RUNNER',
    VERSION: 'v0.1.0',
    WIDTH: 1280,
    HEIGHT: 720,
    ASPECT_RATIO: 16 / 9,
    MAX_DELTA_SECONDS: 0.05,
    STATES: Object.freeze({
      MAIN_MENU: 'MAIN_MENU',
      PLAYING: 'PLAYING',
      PAUSED: 'PAUSED',
      LEVEL_COMPLETE: 'LEVEL_COMPLETE',
      GAME_OVER: 'GAME_OVER',
      VICTORY: 'VICTORY',
    }),
    THEME: Object.freeze({
      bgTop: '#050814',
      bgBottom: '#0b1224',
      horizonGlow: 'rgba(0, 240, 255, 0.14)',
      gridLine: 'rgba(0, 240, 255, 0.14)',
      gridHorizon: 'rgba(0, 240, 255, 0.42)',
      primaryCyan: '#00f0ff',
      secondaryMagenta: '#ff2e88',
      textPrimary: '#eef6ff',
      textMuted: '#7f93b0',
      panelBg: 'rgba(8, 14, 28, 0.78)',
      panelBorder: 'rgba(0, 240, 255, 0.35)',
    }),
  });

  window.SwitchRunner = SwitchRunner;
})();
