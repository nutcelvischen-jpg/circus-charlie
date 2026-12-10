/**
 * Circus Charlie (紅白機《馬戲團》) — 2-Stage HTML5 Canvas Remake
 * Artwork generated via Google Flow (Nano Banana 3) & processed with Python Pillow.
 */
(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const W = canvas.width;  // 960
  const H = canvas.height; // 540
  const HUD_H = 48;
  const GROUND_Y = 468;
  const PX_PER_METER = 48;
  const TRACK_METERS = 100;
  const TRACK_LEN = TRACK_METERS * PX_PER_METER; // 4800px
  const PLAYER_SCREEN_X = 210;

  // ---------------------------------------------------------------------------
  // 1. Asset Loader
  // ---------------------------------------------------------------------------
  const ASSET_PATHS = {
    bg: "assets/sprites/bg_circus_tent.png",
    bg2: "assets/sprites/bg_circus_tent_2.png",
    clownLion: "assets/sprites/sprite_clown_lion.png",
    clownLionSheet: "assets/sprites/sprite_clown_lion_sheet.png",
    clownLionFail: "assets/sprites/sprite_clown_lion_fail.png",
    clownStanding: "assets/sprites/sprite_clown_standing.png",
    clownFail: "assets/sprites/sprite_clown_fail.png",
    fireRing: "assets/sprites/sprite_fire_ring.png",
    firePot: "assets/sprites/sprite_fire_pot.png",
    circusBall: "assets/sprites/sprite_circus_ball.png",
  };

  const assets = {};
  let assetsLoaded = 0;
  const totalAssets = Object.keys(ASSET_PATHS).length;
  let allAssetsReady = false;

  function loadAssets() {
    for (const [key, src] of Object.entries(ASSET_PATHS)) {
      const img = new Image();
      img.onload = () => {
        assets[key] = img;
        assetsLoaded += 1;
        if (assetsLoaded >= totalAssets) {
          allAssetsReady = true;
        }
      };
      img.onerror = () => {
        console.warn("Failed to load asset:", src);
        assetsLoaded += 1;
        if (assetsLoaded >= totalAssets) {
          allAssetsReady = true;
        }
      };
      img.src = src;
    }
  }

  // Expose asset health check for automated testing
  window.__CIRCUS_DEBUG__ = {
    getAssetStatus: () =>
      Object.entries(ASSET_PATHS).map(([k, src]) => ({
        key: k,
        src,
        loaded: Boolean(assets[k] && assets[k].naturalWidth > 0),
        width: assets[k] ? assets[k].naturalWidth : 0,
        height: assets[k] ? assets[k].naturalHeight : 0,
      })),
    getState: () => ({
      state: game.state,
      stage: game.stage,
      score: game.score,
      lives: game.lives,
      metersLeft: getMetersLeft(),
      worldX: Math.round(game.worldX),
      animFrame: game.player.animFrame,
      crowdFrame: game.crowdFrame,
    }),
  };

  // ---------------------------------------------------------------------------
  // 2. 8-Bit Chiptune Synthesizer (Web Audio API)
  // ---------------------------------------------------------------------------
  const SoundFX = (() => {
    let audioCtx = null;
    let muted = false;
    let bgmTimer = null;
    let stepIndex = 0;

    // Cheerful circus march melody (MIDI note numbers, 0 = rest)
    const MELODY = [
      72, 76, 79, 76, 77, 74, 72, 0,
      79, 76, 72, 74, 76, 0, 74, 0,
      72, 76, 79, 81, 79, 77, 76, 74,
      72, 74, 76, 72, 74, 67, 72, 0,
    ];
    const BASS = [
      48, 0, 55, 0, 53, 0, 48, 0,
      48, 0, 52, 0, 55, 0, 55, 0,
      48, 0, 55, 0, 53, 0, 55, 0,
      48, 52, 55, 0, 55, 0, 48, 0,
    ];

    function ensureCtx() {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    function playTone(freq, duration, type = "square", gainPeak = 0.08, slideTo = null) {
      if (muted) return;
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function startBgm() {
      if (bgmTimer || muted) return;
      ensureCtx();
      bgmTimer = window.setInterval(() => {
        if (muted || game.state !== "PLAYING" || game.paused) return;
        const m = MELODY[stepIndex % MELODY.length];
        const b = BASS[stepIndex % BASS.length];
        if (m > 0) playTone(midiToFreq(m), 0.12, "square", 0.035);
        if (b > 0) playTone(midiToFreq(b), 0.13, "triangle", 0.045);
        stepIndex += 1;
      }, 155);
    }

    function stopBgm() {
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
    }

    return {
      unlock() {
        ensureCtx();
        if (!muted) startBgm();
      },
      toggleMute() {
        muted = !muted;
        if (muted) stopBgm();
        else startBgm();
        return muted;
      },
      isMuted: () => muted,
      jump() {
        playTone(260, 0.16, "square", 0.075, 580);
      },
      score() {
        playTone(660, 0.07, "square", 0.06);
        setTimeout(() => playTone(880, 0.12, "square", 0.06), 65);
      },
      bigScore() {
        playTone(523, 0.07, "square", 0.065);
        setTimeout(() => playTone(659, 0.07, "square", 0.065), 60);
        setTimeout(() => playTone(784, 0.08, "square", 0.07), 120);
        setTimeout(() => playTone(1046, 0.16, "square", 0.07), 180);
      },
      landBall() {
        playTone(392, 0.07, "triangle", 0.09, 523);
      },
      hurt() {
        // Comical descending slide-whistle + low cartoon boing
        playTone(620, 0.24, "triangle", 0.09, 140);
        setTimeout(() => playTone(160, 0.16, "sawtooth", 0.08, 72), 190);
        setTimeout(() => playTone(115, 0.14, "triangle", 0.085, 195), 310);
      },
      stageClear() {
        const notes = [523, 659, 784, 1046, 784, 1046];
        notes.forEach((f, idx) => {
          setTimeout(() => playTone(f, idx === 5 ? 0.35 : 0.11, "square", 0.07), idx * 110);
        });
      },
    };
  })();

  // ---------------------------------------------------------------------------
  // 3. Input Handling (Keyboard + Touch / On-Screen Buttons)
  // ---------------------------------------------------------------------------
  const keys = {
    left: false,
    right: false,
    jumpPressed: false,
    jumpHeld: false,
  };

  function triggerJump() {
    SoundFX.unlock();
    keys.jumpPressed = true;
    keys.jumpHeld = true;
  }

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (
      ["ArrowLeft", "ArrowRight", "ArrowUp", "Space", "KeyA", "KeyD", "KeyW"].includes(code)
    ) {
      e.preventDefault();
    }
    SoundFX.unlock();

    if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
    if (code === "ArrowRight" || code === "KeyD") keys.right = true;
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      if (!e.repeat) triggerJump();
    }
    if (code === "Enter") {
      handlePrimaryConfirm();
    }
    if (code === "KeyP" && !e.repeat) {
      togglePause();
    }
    if (code === "KeyR" && !e.repeat) {
      startStage(game.stage, true);
    }
    if (code === "KeyM" && !e.repeat) {
      toggleMuteUI();
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") keys.jumpHeld = false;
  });

  function bindHoldButton(el, onDown, onUp) {
    if (!el) return;
    const activePointers = new Set();

    const releasePointer = (ev) => {
      if (!activePointers.has(ev.pointerId)) return;
      activePointers.delete(ev.pointerId);
      if (el.hasPointerCapture && el.hasPointerCapture(ev.pointerId)) {
        try {
          el.releasePointerCapture(ev.pointerId);
        } catch (_err) {}
      }
      if (activePointers.size === 0) {
        el.classList.remove("active");
        onUp();
      }
    };

    el.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      SoundFX.unlock();
      if (el.setPointerCapture) {
        try {
          el.setPointerCapture(ev.pointerId);
        } catch (_err) {}
      }
      const wasEmpty = activePointers.size === 0;
      activePointers.add(ev.pointerId);
      if (wasEmpty) {
        el.classList.add("active");
        if (navigator.vibrate) {
          try {
            navigator.vibrate(10);
          } catch (_err) {}
        }
        onDown();
      }
    });

    el.addEventListener("pointerup", releasePointer);
    el.addEventListener("pointercancel", releasePointer);
    el.addEventListener("lostpointercapture", releasePointer);
    el.addEventListener("contextmenu", (ev) => ev.preventDefault());
    el.addEventListener("touchstart", (ev) => ev.preventDefault(), { passive: false });
  }

  bindHoldButton(
    document.getElementById("touchLeft"),
    () => (keys.left = true),
    () => (keys.left = false)
  );
  bindHoldButton(
    document.getElementById("touchRight"),
    () => (keys.right = true),
    () => (keys.right = false)
  );
  bindHoldButton(
    document.getElementById("touchJump"),
    () => {
      if (
        game.state === "TITLE" ||
        game.state === "STAGE_INTRO" ||
        game.state === "GAME_OVER" ||
        game.state === "VICTORY"
      ) {
        handlePrimaryConfirm();
      } else {
        triggerJump();
      }
    },
    () => (keys.jumpHeld = false)
  );

  // Toolbar UI Buttons
  const btnStage1 = document.getElementById("btnStage1");
  const btnStage2 = document.getElementById("btnStage2");
  const btnFullscreen = document.getElementById("btnFullscreen");
  const btnPause = document.getElementById("btnPause");
  const btnRestart = document.getElementById("btnRestart");
  const btnMute = document.getElementById("btnMute");

  function isInLandscapeFullscreen() {
    return (
      document.body.classList.contains("force-landscape") ||
      Boolean(document.fullscreenElement || document.webkitFullscreenElement)
    );
  }

  function updateFullscreenBtnLabel() {
    if (!btnFullscreen) return;
    btnFullscreen.textContent = isInLandscapeFullscreen() ? "✕ 退出橫向" : "⛶ 橫向全螢幕";
  }

  function withTimeout(promise, ms) {
    if (!promise || typeof promise.then !== "function") return Promise.resolve();
    return Promise.race([
      promise.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, ms)),
    ]);
  }

  async function toggleLandscapeFullscreen() {
    SoundFX.unlock();
    if (isInLandscapeFullscreen()) {
      document.body.classList.remove("force-landscape");
      if (screen.orientation && screen.orientation.unlock) {
        try {
          screen.orientation.unlock();
        } catch (_err) {}
      }
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if ((document.fullscreenElement || document.webkitFullscreenElement) && exitFn) {
        try {
          await withTimeout(exitFn.call(document), 200);
        } catch (_err) {}
      }
      updateFullscreenBtnLabel();
      return;
    }

    const rootEl = document.documentElement;
    const reqFs = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
    if (reqFs) {
      try {
        await withTimeout(reqFs.call(rootEl), 180);
      } catch (_err) {}
    }
    if (screen.orientation && screen.orientation.lock) {
      try {
        await withTimeout(screen.orientation.lock("landscape"), 180);
      } catch (_err) {}
    }

    // Fallback for iPhone Safari / orientation-locked portrait phones
    if (window.innerHeight > window.innerWidth) {
      document.body.classList.add("force-landscape");
    }
    updateFullscreenBtnLabel();
  }

  if (btnFullscreen) {
    btnFullscreen.addEventListener("click", toggleLandscapeFullscreen);
  }
  document.addEventListener("fullscreenchange", updateFullscreenBtnLabel);
  document.addEventListener("webkitfullscreenchange", updateFullscreenBtnLabel);
  window.addEventListener("orientationchange", updateFullscreenBtnLabel);
  window.addEventListener("resize", updateFullscreenBtnLabel);

  btnStage1.addEventListener("click", () => {
    SoundFX.unlock();
    startStage(1, true);
    canvas.focus();
  });
  btnStage2.addEventListener("click", () => {
    SoundFX.unlock();
    startStage(2, true);
    canvas.focus();
  });
  btnPause.addEventListener("click", togglePause);
  btnRestart.addEventListener("click", () => startStage(game.stage, true));
  btnMute.addEventListener("click", toggleMuteUI);

  function toggleMuteUI() {
    const m = SoundFX.toggleMute();
    btnMute.textContent = m ? "音效：關" : "音效：開";
  }

  function togglePause() {
    if (game.state !== "PLAYING") return;
    game.paused = !game.paused;
    btnPause.textContent = game.paused ? "繼續" : "暫停";
  }

  function getCanvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const isRotated =
      document.body.classList.contains("force-landscape") && window.innerHeight > window.innerWidth;
    if (isRotated) {
      return {
        cx: ((e.clientY - rect.top) / rect.height) * W,
        cy: (1 - (e.clientX - rect.left) / rect.width) * H,
      };
    }
    return {
      cx: ((e.clientX - rect.left) / rect.width) * W,
      cy: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  // Click on canvas during TITLE / STAGE_INTRO / GAME_OVER / VICTORY
  canvas.addEventListener("click", (e) => {
    SoundFX.unlock();
    if (game.state === "TITLE") {
      const { cx, cy } = getCanvasPoint(e);
      // Stage 1 / Stage 2 clickable buttons on title screen
      if (cy >= 340 && cy <= 405) {
        if (cx >= 220 && cx <= 460) {
          startStage(1, true);
          return;
        }
        if (cx >= 500 && cx <= 740) {
          startStage(2, true);
          return;
        }
      }
      startStage(1, true);
    } else if (game.state === "STAGE_INTRO") {
      game.state = "PLAYING";
    } else if (game.state === "GAME_OVER" || game.state === "VICTORY") {
      startStage(1, true);
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Game State & Shared Helpers
  // ---------------------------------------------------------------------------
  const HI_SCORE_KEY = "circus_charlie_hi_score_v1";

  const game = {
    state: "TITLE", // TITLE | STAGE_INTRO | PLAYING | DYING | STAGE_CLEAR | GAME_OVER | VICTORY
    stage: 1,
    score: 0,
    hiScore: Number(localStorage.getItem(HI_SCORE_KEY) || 10000),
    bonus: 5000,
    bonusTimer: 0,
    lives: 3,
    worldX: 0,
    checkpointWorldX: 0,
    stateTimer: 0,
    paused: false,
    invulnTimer: 0,
    time: 0,
    deathReason: "",
    crowdAnimTimer: 0,
    crowdFrame: 0,
    crowdBoostTimer: 0,

    // Player physics & animation state
    player: {
      x: PLAYER_SCREEN_X,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      isGrounded: true,
      bobPhase: 0,
      animFrame: 0,
      animTimer: 0,
      lastDustFrame: -1,
      failBounceCount: 0,
      failOffsetX: 0,
      failSquash: 0,
    },

    // Stage 1 entities
    fireRings: [],
    firePots: [],
    ringSpawnTimer: 0,
    ringCounter: 0,

    // Stage 2 entities
    balls: [],
    currentBall: null,
    lastBall: null,
    nextBallSpawnWorldX: 0,

    // Juice FX
    popups: [],
    particles: [],
  };

  function getMetersLeft() {
    return Math.max(0, Math.ceil((TRACK_LEN - game.worldX) / PX_PER_METER));
  }

  function addScore(pts, x, y, label = null) {
    game.score += pts;
    game.crowdBoostTimer = 1.2;
    if (game.score > game.hiScore) {
      game.hiScore = game.score;
      localStorage.setItem(HI_SCORE_KEY, String(game.hiScore));
    }
    game.popups.push({
      x,
      y,
      text: label ? `${label} +${pts}` : `+${pts}`,
      vy: -55,
      life: 1.0,
    });
  }

  function spawnSparkles(x, y, color = "#ffd447", count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 140;
      game.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 3 + Math.random() * 3,
        color,
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }

  function spawnPawDust() {
    for (let i = 0; i < 3; i++) {
      game.particles.push({
        x: PLAYER_SCREEN_X - 38 + (Math.random() * 14 - 7),
        y: GROUND_Y - 4 + Math.random() * 4,
        vx: -70 - Math.random() * 55,
        vy: -35 - Math.random() * 45,
        size: 3 + Math.random() * 2,
        color: i % 2 === 0 ? "#fde68a" : "#bbf7d0",
        life: 0.25 + Math.random() * 0.14,
      });
    }
  }

  function handlePrimaryConfirm() {
    if (game.state === "TITLE") {
      startStage(1, true);
    } else if (game.state === "STAGE_INTRO") {
      game.state = "PLAYING";
    } else if (game.state === "GAME_OVER" || game.state === "VICTORY") {
      startStage(1, true);
    }
  }

  function startStage(stageNum, resetRun = false) {
    if (resetRun) {
      game.score = 0;
      game.lives = 3;
      game.worldX = 0;
      game.checkpointWorldX = 0;
    } else {
      game.worldX = 0;
      game.checkpointWorldX = 0;
    }
    game.stage = stageNum;
    game.bonus = 5000;
    game.bonusTimer = 0;
    game.paused = false;
    btnPause.textContent = "暫停";
    game.state = "STAGE_INTRO";
    game.stateTimer = 1.65;
    game.invulnTimer = 0;
    game.popups = [];
    game.particles = [];
    setupStageEntities(stageNum);
  }

  function setupStageEntities(stageNum) {
    const p = game.player;
    p.vx = 0;
    p.vy = 0;
    p.isGrounded = true;
    p.bobPhase = 0;
    p.animFrame = 0;
    p.animTimer = 0;
    p.lastDustFrame = -1;
    p.failBounceCount = 0;
    p.failOffsetX = 0;
    p.failSquash = 0;

    // Checkpoint snaps to nearest passed 10M mark
    game.worldX = game.checkpointWorldX;

    if (stageNum === 1) {
      p.y = GROUND_Y;
      game.fireRings = [];
      game.ringSpawnTimer = 0.6;
      game.ringCounter = 0;

      // Seed 2 initial rings ahead so action starts promptly
      spawnFireRing(W + 120);
      spawnFireRing(W + 470);

      // Fixed fire pots at 85M, 70M, 55M, 40M, 25M, 12M
      const potMeters = [85, 70, 55, 40, 25, 12];
      game.firePots = potMeters.map((m) => ({
        worldX: (TRACK_METERS - m) * PX_PER_METER,
        cleared: false,
      }));
    } else {
      // Stage 2: Rolling Balls
      const BALL_RADIUS = 37;
      game.balls = [];

      const startBall = {
        id: 1,
        worldX: game.worldX,
        y: GROUND_Y - BALL_RADIUS,
        radius: BALL_RADIUS,
        angle: 0,
        vx: 0,
        landed: true,
        isOncoming: false,
      };
      game.balls.push(startBall);
      game.currentBall = startBall;
      game.lastBall = startBall;
      p.y = startBall.y - BALL_RADIUS + 6;

      // Pre-populate well-spaced oncoming balls ahead of the player
      let cursor = game.worldX + 350;
      let nextId = 2;
      while (cursor < TRACK_LEN - 180) {
        game.balls.push({
          id: nextId++,
          worldX: cursor,
          y: GROUND_Y - BALL_RADIUS,
          radius: BALL_RADIUS,
          angle: Math.random() * Math.PI * 2,
          vx: -102,
          landed: false,
          isOncoming: true,
        });
        cursor += 320 + Math.random() * 110;
      }
      game.nextBallSpawnWorldX = cursor;
    }
  }

  function spawnFireRing(screenX) {
    game.ringCounter += 1;
    const isBonusRing = game.ringCounter % 3 === 0;
    game.fireRings.push({
      screenX,
      w: isBonusRing ? 104 : 118,
      h: isBonusRing ? 204 : 232,
      topY: isBonusRing ? 212 : 196,
      speed: isBonusRing ? 185 : 148,
      isBonus: isBonusRing,
      coinCollected: false,
      scored: false,
    });
  }

  function triggerDeath(reason) {
    if (game.state !== "PLAYING" || game.invulnTimer > 0) return;
    game.deathReason = reason;
    game.state = "DYING";
    game.stateTimer = 2.2;
    game.lives -= 1;
    const p = game.player;
    p.vy = -340;
    p.isGrounded = false;
    p.failBounceCount = 0;
    p.failOffsetX = 0;
    p.failSquash = 0;
    SoundFX.hurt();
    spawnSparkles(PLAYER_SCREEN_X, p.y - 55, "#ff595e", 18);
  }

  function triggerStageClear() {
    if (game.state !== "PLAYING") return;
    SoundFX.stageClear();
    const bonusEarned = game.bonus;
    addScore(bonusEarned, W / 2, 230, "BONUS");
    spawnSparkles(PLAYER_SCREEN_X + 20, GROUND_Y - 70, "#ffd447", 28);
    game.state = "STAGE_CLEAR";
    game.stateTimer = 2.6;
  }

  // ---------------------------------------------------------------------------
  // 5. Update Loop (Stage 1 & Stage 2 Physics)
  // ---------------------------------------------------------------------------
  function update(dt) {
    game.time += dt;

    // Animate background cheering audience (faster when scoring or clearing a stage)
    if (!game.paused) {
      if (game.crowdBoostTimer > 0) {
        game.crowdBoostTimer = Math.max(0, game.crowdBoostTimer - dt);
      }
      const excited =
        game.crowdBoostTimer > 0 || game.state === "STAGE_CLEAR" || game.state === "VICTORY";
      const crowdFps = excited ? 6.8 : 3.2;
      game.crowdAnimTimer += dt * crowdFps;
      game.crowdFrame = Math.floor(game.crowdAnimTimer) % 2;
    }

    // Always animate particles & popups
    updateParticlesAndPopups(dt);

    if (game.state === "STAGE_INTRO") {
      game.stateTimer -= dt;
      if (keys.jumpPressed) {
        keys.jumpPressed = false;
        game.stateTimer = 0;
      }
      if (game.stateTimer <= 0) {
        game.state = "PLAYING";
      }
      return;
    }

    if (game.state === "DYING") {
      game.stateTimer -= dt;
      const p = game.player;
      p.failSquash = Math.max(0, p.failSquash - dt * 4.5);

      if (p.y < GROUND_Y || p.vy < 0) {
        p.vy += 1350 * dt;
        p.y += p.vy * dt;
        p.failOffsetX = Math.max(-28, p.failOffsetX - 35 * dt);
        if (p.y >= GROUND_Y) {
          p.y = GROUND_Y;
          if (p.failBounceCount === 0) {
            p.vy = -170;
            p.failBounceCount = 1;
            p.failSquash = 1.0;
          } else {
            p.vy = 0;
            p.isGrounded = true;
            p.failSquash = 0.65;
          }
        }
      }

      if (game.stateTimer <= 0) {
        if (game.lives <= 0) {
          game.state = "GAME_OVER";
        } else {
          // Respawn cleanly at nearest 10M checkpoint
          game.state = "STAGE_INTRO";
          game.stateTimer = 1.25;
          game.invulnTimer = 1.6;
          setupStageEntities(game.stage);
        }
      }
      keys.jumpPressed = false;
      return;
    }

    if (game.state === "STAGE_CLEAR") {
      game.stateTimer -= dt;
      if (game.stateTimer <= 0) {
        if (game.stage === 1) {
          startStage(2, false);
        } else {
          game.state = "VICTORY";
        }
      }
      keys.jumpPressed = false;
      return;
    }

    if (game.state !== "PLAYING" || game.paused) {
      keys.jumpPressed = false;
      return;
    }

    if (game.invulnTimer > 0) {
      game.invulnTimer = Math.max(0, game.invulnTimer - dt);
    }

    // Bonus timer countdown (10 points every 0.1s)
    game.bonusTimer += dt;
    if (game.bonusTimer >= 0.1) {
      game.bonusTimer -= 0.1;
      if (game.bonus > 0) game.bonus = Math.max(0, game.bonus - 10);
    }

    // Update checkpoint every 10M passed
    const tenMeterBlock = Math.floor(game.worldX / (10 * PX_PER_METER)) * (10 * PX_PER_METER);
    if (tenMeterBlock > game.checkpointWorldX) {
      game.checkpointWorldX = tenMeterBlock;
    }

    if (game.stage === 1) {
      updateStage1(dt);
    } else {
      updateStage2(dt);
    }

    keys.jumpPressed = false;
  }

  function updateParticlesAndPopups(dt) {
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pop = game.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) game.popups.splice(i, 1);
    }
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
  }

  function updateStage1(dt) {
    const p = game.player;

    // Horizontal running speed
    if (keys.right) {
      p.vx = 285;
    } else if (keys.left) {
      p.vx = -155;
    } else {
      p.vx = 0;
    }

    game.worldX = Math.max(0, Math.min(TRACK_LEN, game.worldX + p.vx * dt));

    if (p.isGrounded && p.vx !== 0) {
      p.bobPhase += dt * 16;
    }

    // Running & jumping sprite animation cycle (4-frame gallop sheet)
    if (p.isGrounded) {
      if (p.vx > 0) {
        p.animTimer += dt * 10.5;
        p.animFrame = Math.floor(p.animTimer) % 4;
        if ((p.animFrame === 0 || p.animFrame === 2) && p.animFrame !== p.lastDustFrame) {
          spawnPawDust();
          p.lastDustFrame = p.animFrame;
        } else if (p.animFrame === 1 || p.animFrame === 3) {
          p.lastDustFrame = p.animFrame;
        }
      } else if (p.vx < 0) {
        p.animTimer += dt * 6.5;
        p.animFrame = (4 - (Math.floor(p.animTimer) % 4)) % 4;
        p.lastDustFrame = -1;
      } else {
        p.animFrame = 0;
        p.animTimer = 0;
        p.lastDustFrame = -1;
      }
    } else {
      // Airborne leap pose while rising/peaking; touchdown pose right before landing
      p.animFrame = p.vy < 180 ? 3 : 0;
    }

    // Jump initiation
    if (keys.jumpPressed && p.isGrounded) {
      p.isGrounded = false;
      p.vy = -650;
      SoundFX.jump();
    }

    // Vertical physics
    if (!p.isGrounded) {
      p.vy += 1620 * dt;
      p.y += p.vy * dt;
      if (p.y >= GROUND_Y) {
        p.y = GROUND_Y;
        p.vy = 0;
        p.isGrounded = true;
      }
    }

    // Check finish podium at 0M
    if (game.worldX >= TRACK_LEN - 26) {
      triggerStageClear();
      return;
    }

    // Spawn upcoming fire rings while player isn't right at the finish line
    game.ringSpawnTimer -= dt;
    if (game.ringSpawnTimer <= 0 && getMetersLeft() > 6) {
      const lastRing = game.fireRings[game.fireRings.length - 1];
      const rightmostX = lastRing ? lastRing.screenX : 0;
      if (rightmostX < W - 260) {
        spawnFireRing(W + 90);
        game.ringSpawnTimer = 1.3 + Math.random() * 0.9;
      } else {
        game.ringSpawnTimer = 0.4;
      }
    }

    // Player hitbox (forgiving inset inside 132x107 lion+clown)
    const lionW = 132;
    const lionH = 107;
    const pLeft = PLAYER_SCREEN_X - lionW / 2 + 26;
    const pRight = PLAYER_SCREEN_X + lionW / 2 - 22;
    const pTop = p.y - lionH + 16;
    const pBottom = p.y - 8;

    // Update Fire Rings & check hollow-ring pass / rim collision
    for (let i = game.fireRings.length - 1; i >= 0; i--) {
      const ring = game.fireRings[i];
      ring.screenX -= (ring.speed + p.vx) * dt;

      const ringCenterX = ring.screenX + ring.w / 2;
      const rimThickness = 26;
      const topRimBottom = ring.topY + rimThickness;
      const botRimTop = ring.topY + ring.h - rimThickness;
      const botRimBottom = ring.topY + ring.h;

      // Narrow horizontal collision band around ring's vertical axis
      const ringHitLeft = ringCenterX - 18;
      const ringHitRight = ringCenterX + 18;

      if (pRight > ringHitLeft && pLeft < ringHitRight) {
        // Check collision with top or bottom flame rims
        const hitsTopRim = pTop < topRimBottom && pBottom > ring.topY + 18;
        const hitsBotRim = pBottom > botRimTop && pTop < botRimBottom;

        if (hitsTopRim || hitsBotRim) {
          triggerDeath("撞到火圈邊緣！");
          return;
        }

        // Collect bonus coin inside bonus ring
        if (ring.isBonus && !ring.coinCollected) {
          ring.coinCollected = true;
          SoundFX.bigScore();
          addScore(500, ringCenterX, ring.topY + ring.h * 0.45, "金幣");
          spawnSparkles(ringCenterX, ring.topY + ring.h * 0.45, "#ffd447", 14);
        }
      }

      // Score +100 upon cleanly clearing the ring
      if (!ring.scored && ringCenterX < pLeft) {
        ring.scored = true;
        SoundFX.score();
        addScore(100, PLAYER_SCREEN_X, pTop - 10);
      }

      if (ring.screenX + ring.w < -140) {
        game.fireRings.splice(i, 1);
      }
    }

    // Check Fire Pots (world-anchored)
    const potW = 66;
    const potH = 82;
    for (const pot of game.firePots) {
      const potScreenX = PLAYER_SCREEN_X + (pot.worldX - game.worldX);
      if (potScreenX < -120 || potScreenX > W + 120) continue;

      const potLeft = potScreenX - potW / 2 + 14;
      const potRight = potScreenX + potW / 2 - 14;
      const potTop = GROUND_Y - potH + 22;

      if (pRight > potLeft && pLeft < potRight && pBottom > potTop) {
        triggerDeath("踩到火盆了！");
        return;
      }

      if (!pot.cleared && potRight < pLeft) {
        pot.cleared = true;
        SoundFX.score();
        addScore(200, PLAYER_SCREEN_X, pTop - 12);
      }
    }
  }

  function updateStage2(dt) {
    const p = game.player;
    const BALL_RADIUS = 37;

    // Move player & current ball
    if (p.isGrounded && game.currentBall) {
      if (keys.right) p.vx = 235;
      else if (keys.left) p.vx = -130;
      else p.vx = 0;

      game.worldX = Math.max(0, Math.min(TRACK_LEN, game.worldX + p.vx * dt));
      game.currentBall.worldX = game.worldX;
      // Rotate ball visually proportional to relative rolling velocity
      game.currentBall.angle += ((p.vx + 45) / BALL_RADIUS) * dt;
      p.y = game.currentBall.y - BALL_RADIUS + 6;
      p.bobPhase += dt * (p.vx !== 0 ? 12 : 4);

      if (keys.jumpPressed) {
        p.isGrounded = false;
        p.vy = -620;
        // Helpful forward impulse when jumping
        p.vx = keys.right ? 265 : keys.left ? -90 : 120;
        game.lastBall = game.currentBall;
        game.currentBall.vx = -40; // old ball rolls gently away so it won't rear-end the player
        game.currentBall = null;
        SoundFX.jump();
      }
    } else {
      // Mid-air steering
      if (keys.right) p.vx = 275;
      else if (keys.left) p.vx = -110;

      game.worldX = Math.max(0, Math.min(TRACK_LEN, game.worldX + p.vx * dt));
      p.vy += 1500 * dt;
      p.y += p.vy * dt;
    }

    // Update all balls & check ball-to-ball collision or landing
    for (let i = game.balls.length - 1; i >= 0; i--) {
      const b = game.balls[i];
      if (b !== game.currentBall) {
        b.worldX += b.vx * dt;
        b.angle += (b.vx / BALL_RADIUS) * dt;
      }

      // Check collision between currentBall and another oncoming ball
      if (p.isGrounded && game.currentBall && b !== game.currentBall) {
        const dist = Math.abs(b.worldX - game.currentBall.worldX);
        if (dist < BALL_RADIUS * 1.82) {
          triggerDeath("彩球相撞了！");
          return;
        }
      }

      // Check player landing onto a ball while falling
      if (!p.isGrounded && p.vy > 0) {
        const ballTop = b.y - BALL_RADIUS;
        const dx = Math.abs(game.worldX - b.worldX);
        if (dx <= BALL_RADIUS * 1.25 && p.y >= ballTop - 6 && p.y <= ballTop + 28) {
          p.isGrounded = true;
          p.vy = 0;
          p.y = ballTop + 6;
          game.currentBall = b;
          b.vx = 0;

          if (!b.landed) {
            b.landed = true;
            const skipped = game.lastBall ? Math.max(1, b.id - game.lastBall.id) : 1;
            const pts = skipped >= 2 ? 1000 : 500;
            if (skipped >= 2) SoundFX.bigScore();
            else SoundFX.landBall();
            addScore(pts, PLAYER_SCREEN_X, p.y - 95, skipped >= 2 ? "神跳" : null);
            spawnSparkles(PLAYER_SCREEN_X, ballTop, "#38bdf8", 12);
          } else {
            SoundFX.landBall();
          }
          break;
        }
      }

      // Remove balls far behind camera
      if (b.worldX < game.worldX - 450) {
        game.balls.splice(i, 1);
      }
    }

    // Check finish podium at 0M (can reach podium either on ball or jumping onto podium)
    if (game.worldX >= TRACK_LEN - 42) {
      triggerStageClear();
      return;
    }

    // Falling straight onto the arena floor between balls = death!
    if (!p.isGrounded && p.y >= GROUND_Y) {
      p.y = GROUND_Y;
      triggerDeath("沒踩到球，摔到地板上了！");
      return;
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Render Loop
  // ---------------------------------------------------------------------------
  function render() {
    ctx.clearRect(0, 0, W, H);

    if (!allAssetsReady) {
      drawLoadingScreen();
      return;
    }

    drawCircusBackground();
    drawDistanceMarkers();
    drawVictoryPodium();

    if (game.state === "TITLE") {
      drawHud();
      drawTitleScreen();
      return;
    }

    if (game.stage === 1) {
      renderStage1();
    } else {
      renderStage2();
    }

    drawParticlesAndPopups();
    drawHud();
    drawStateOverlays();
  }

  function drawLoadingScreen() {
    ctx.fillStyle = "#0b0d14";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffd447";
    ctx.font = "bold 24px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`載入 Nano Banana 3 美術素材中... (${assetsLoaded}/${totalAssets})`, W / 2, H / 2);
  }

  function drawCircusBackground() {
    const bg = game.crowdFrame === 1 && assets.bg2 ? assets.bg2 : assets.bg;
    if (!bg) {
      ctx.fillStyle = "#198019";
      ctx.fillRect(0, HUD_H, W, H - HUD_H);
      return;
    }
    const bgY = HUD_H - 4;
    const bgH = H - bgY;
    const scroll = ((game.worldX * 0.55) % W + W) % W;
    ctx.drawImage(bg, -scroll, bgY, W, bgH);
    ctx.drawImage(bg, W - scroll, bgY, W, bgH);
  }

  function drawDistanceMarkers() {
    for (let m = 100; m >= 0; m -= 10) {
      const markerWorldX = (TRACK_METERS - m) * PX_PER_METER;
      const sx = PLAYER_SCREEN_X + (markerWorldX - game.worldX);
      if (sx < -80 || sx > W + 80) continue;

      const boxW = 66;
      const boxH = 28;
      const bx = sx - boxW / 2;
      const by = GROUND_Y + 22;

      ctx.fillStyle = "#0b0d14";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = m === 0 ? "#ffd447" : "#f8fafc";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = m === 0 ? "#ffd447" : "#f8fafc";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${m}M`, sx, by + boxH / 2 + 1);
    }
  }

  function drawVictoryPodium() {
    const podiumX = PLAYER_SCREEN_X + (TRACK_LEN - game.worldX);
    if (podiumX < -140 || podiumX > W + 140) return;

    const pw = 98;
    const ph = 52;
    const px = podiumX - pw / 2;
    const py = GROUND_Y - ph;

    // Classic red & gold circus finish podium
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = "#ffd447";
    ctx.fillRect(px - 6, py, pw + 12, 10);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 15px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GOAL", podiumX, py + 31);
  }

  function renderStage1() {
    // 1. Draw Fire Pots on ground
    const potImg = assets.firePot;
    const potW = 68;
    const potH = 82;
    for (const pot of game.firePots) {
      const sx = PLAYER_SCREEN_X + (pot.worldX - game.worldX);
      if (sx < -100 || sx > W + 100) continue;
      if (potImg) {
        const flicker = Math.sin(game.time * 18 + pot.worldX) * 2;
        ctx.drawImage(potImg, sx - potW / 2, GROUND_Y - potH - flicker * 0.4, potW, potH + flicker * 0.4);
      }
    }

    // 2. Split-Layer Pass A: Left half of Fire Rings (BEHIND player)
    const ringImg = assets.fireRing;
    for (const ring of game.fireRings) {
      if (ringImg) {
        const hw = ringImg.naturalWidth / 2;
        ctx.drawImage(
          ringImg,
          0,
          0,
          hw,
          ringImg.naturalHeight,
          ring.screenX,
          ring.topY,
          ring.w / 2,
          ring.h
        );
      }
      // Bonus coin inside bonus ring
      if (ring.isBonus && !ring.coinCollected) {
        const cx = ring.screenX + ring.w / 2;
        const cy = ring.topY + ring.h * 0.45 + Math.sin(game.time * 6) * 4;
        ctx.save();
        ctx.fillStyle = "#ffd447";
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = "#92400e";
        ctx.font = "bold 12px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", cx, cy + 1);
        ctx.restore();
      }
    }

    // 3. Draw Player (Clown on Lion)
    drawStage1Player();

    // 4. Split-Layer Pass B: Right half of Fire Rings (IN FRONT of player)
    for (const ring of game.fireRings) {
      if (ringImg) {
        const hw = ringImg.naturalWidth / 2;
        ctx.drawImage(
          ringImg,
          hw,
          0,
          hw,
          ringImg.naturalHeight,
          ring.screenX + ring.w / 2,
          ring.topY,
          ring.w / 2,
          ring.h
        );
      }
    }
  }

  function drawDizzyStars(cx, cy) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ang = game.time * 5.2 + (i * Math.PI * 2) / 3;
      const sx = cx + Math.cos(ang) * 34;
      const sy = cy + Math.sin(ang) * 10;
      ctx.font = "bold 16px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#92400e";
      ctx.fillText("★", sx + 1, sy + 1);
      ctx.fillStyle = "#ffd447";
      ctx.fillText("★", sx, sy);
    }
    ctx.restore();
  }

  function drawStage1Player() {
    if (game.invulnTimer > 0 && Math.floor(game.time * 16) % 2 === 0) return;

    const p = game.player;
    const isFail = game.state === "DYING" || game.state === "GAME_OVER";

    // Ground shadow
    const heightAboveGround = Math.max(0, GROUND_Y - p.y);
    const shadowScale = Math.max(0.45, 1 - heightAboveGround / 220);
    const drawX = PLAYER_SCREEN_X + (isFail ? p.failOffsetX : 0);
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(drawX, GROUND_Y + 2, (isFail ? 64 : 46) * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isFail && assets.clownLionFail && assets.clownLionFail.naturalWidth > 0) {
      const failImg = assets.clownLionFail;
      const failW = 166;
      const failH = Math.round(failW * (failImg.naturalHeight / failImg.naturalWidth));
      const scaleX = 1 + p.failSquash * 0.14;
      const scaleY = 1 - p.failSquash * 0.14;
      ctx.save();
      ctx.translate(drawX, p.y - (failH * scaleY) / 2 + 4);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(failImg, -failW / 2, -failH / 2, failW, failH);
      ctx.restore();
      drawDizzyStars(drawX + 6, p.y - failH - 10);
      return;
    }

    const sheetImg = assets.clownLionSheet;
    const fallbackImg = assets.clownLion;
    const drawW = 144;
    const drawH = 120;
    const bob = p.isGrounded
      ? p.vx !== 0
        ? Math.sin(p.bobPhase) * 2.2
        : Math.sin(game.time * 3.5) * 0.9
      : 0;

    ctx.save();
    ctx.translate(PLAYER_SCREEN_X, p.y - drawH / 2 + 3.6 + bob);
    if (isFail) {
      ctx.rotate(Math.PI);
    } else if (!p.isGrounded) {
      ctx.rotate(Math.max(-0.18, Math.min(0.18, p.vy * 0.00022)));
    }

    if (sheetImg && sheetImg.naturalWidth >= 4) {
      const frameW = sheetImg.naturalWidth / 4;
      const frameH = sheetImg.naturalHeight;
      const frameIdx = Math.max(0, Math.min(3, p.animFrame));
      ctx.drawImage(
        sheetImg,
        frameIdx * frameW,
        0,
        frameW,
        frameH,
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH
      );
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();
  }

  function renderStage2() {
    const ballImg = assets.circusBall;
    for (const b of game.balls) {
      const sx = PLAYER_SCREEN_X + (b.worldX - game.worldX);
      if (sx < -90 || sx > W + 90) continue;

      const size = b.radius * 2;
      // Ball shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.beginPath();
      ctx.ellipse(sx, GROUND_Y + 2, b.radius * 0.85, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      if (ballImg) {
        ctx.save();
        ctx.translate(sx, b.y);
        ctx.rotate(b.angle);
        ctx.drawImage(ballImg, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }

    // Draw Balancing Clown (or comical wipeout clown)
    if (game.invulnTimer > 0 && Math.floor(game.time * 16) % 2 === 0) return;

    const p = game.player;
    const isFail = game.state === "DYING" || game.state === "GAME_OVER";
    const drawX = PLAYER_SCREEN_X + (isFail ? p.failOffsetX : 0);

    if (isFail && assets.clownFail && assets.clownFail.naturalWidth > 0) {
      const failImg = assets.clownFail;
      const failW = 110;
      const failH = Math.round(failW * (failImg.naturalHeight / failImg.naturalWidth));
      const scaleX = 1 + p.failSquash * 0.16;
      const scaleY = 1 - p.failSquash * 0.16;

      ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
      ctx.beginPath();
      ctx.ellipse(drawX, GROUND_Y + 2, 42, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(drawX, p.y - (failH * scaleY) / 2 + 4);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(failImg, -failW / 2, -failH / 2, failW, failH);
      ctx.restore();
      drawDizzyStars(drawX - 10, p.y - failH - 12);
      return;
    }

    const clownImg = assets.clownStanding;
    const cw = 68;
    const ch = 92;
    const sway = p.isGrounded ? Math.sin(p.bobPhase) * 0.06 : 0;

    if (clownImg) {
      ctx.save();
      ctx.translate(PLAYER_SCREEN_X, p.y - ch / 2);
      if (isFail) {
        ctx.rotate(Math.PI / 2);
      } else {
        ctx.rotate(sway);
      }
      ctx.drawImage(clownImg, -cw / 2, -ch / 2, cw, ch);
      ctx.restore();
    }
  }

  function drawParticlesAndPopups() {
    for (const pt of game.particles) {
      ctx.globalAlpha = Math.max(0, pt.life * 1.5);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.font = "bold 18px Consolas, monospace";
    for (const pop of game.popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.3));
      ctx.fillStyle = "#111";
      ctx.fillText(pop.text, pop.x + 2, pop.y + 2);
      ctx.fillStyle = "#ffd447";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    ctx.fillStyle = "#07090f";
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = "#384364";
    ctx.fillRect(0, HUD_H - 2, W, 2);

    ctx.textBaseline = "middle";
    ctx.font = "bold 17px Consolas, monospace";

    ctx.textAlign = "left";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("1P", 22, 24);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(String(game.score).padStart(6, "0"), 54, 24);

    ctx.fillStyle = "#f87171";
    ctx.fillText("HI", 168, 24);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(String(game.hiScore).padStart(6, "0"), 198, 24);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd447";
    ctx.fillText(`BONUS-${String(game.bonus).padStart(4, "0")}`, W / 2 + 10, 24);

    ctx.fillStyle = "#a7f3d0";
    ctx.fillText(`STAGE 0${game.stage}`, W - 215, 24);

    // Remaining lives hearts/badges
    ctx.textAlign = "right";
    ctx.fillStyle = "#f43f5e";
    const hearts = "♥".repeat(Math.max(0, game.lives));
    ctx.fillText(`LIVES ${hearts || "0"}`, W - 22, 24);
  }

  function drawTitleScreen() {
    ctx.fillStyle = "rgba(8, 10, 18, 0.72)";
    ctx.fillRect(0, HUD_H, W, H - HUD_H);

    // Title Banner
    ctx.textAlign = "center";
    ctx.fillStyle = "#111";
    ctx.font = "bold 46px Consolas, monospace";
    ctx.fillText("CIRCUS CHARLIE", W / 2 + 3, 128);
    ctx.fillStyle = "#ffd447";
    ctx.fillText("CIRCUS CHARLIE", W / 2, 125);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 20px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("紅白機《馬戲團》網頁復刻版 · Nano Banana 3 美術", W / 2, 168);

    // Showcase sprites (animate the galloping lion continuously at ~8 fps!)
    if (assets.clownLionSheet && assets.clownLionSheet.naturalWidth >= 4) {
      const frameW = assets.clownLionSheet.naturalWidth / 4;
      const frameH = assets.clownLionSheet.naturalHeight;
      const titleFrame = Math.floor(game.time * 8) % 4;
      ctx.drawImage(
        assets.clownLionSheet,
        titleFrame * frameW,
        0,
        frameW,
        frameH,
        280,
        196,
        144,
        120
      );
    } else if (assets.clownLion) {
      ctx.drawImage(assets.clownLion, 285, 200, 132, 107);
    }
    if (assets.circusBall && assets.clownStanding) {
      ctx.drawImage(assets.circusBall, 560, 250, 68, 68);
      ctx.drawImage(assets.clownStanding, 562, 174, 64, 86);
    }

    // Two clickable Stage Cards
    drawTitleButton(220, 340, 240, 64, "STAGE 01", "獅子跳火圈", "#b91c1c");
    drawTitleButton(500, 340, 240, 64, "STAGE 02", "踩球跳躍", "#0369a1");

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "15px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("點擊關卡或按 跳躍 / Enter 開始  ·  方向鈕移動  ·  跳躍鈕起跳", W / 2, 455);
  }

  function drawTitleButton(x, y, w, h, title, sub, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#ffd447";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd447";
    ctx.font = "bold 18px Consolas, monospace";
    ctx.fillText(title, x + w / 2, y + 23);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(sub, x + w / 2, y + 47);
  }

  function drawStateOverlays() {
    if (game.state === "STAGE_INTRO") {
      ctx.fillStyle = "rgba(0, 0, 0, 0.74)";
      ctx.fillRect(W / 2 - 220, H / 2 - 64, 440, 128);
      ctx.strokeStyle = "#ffd447";
      ctx.lineWidth = 3;
      ctx.strokeRect(W / 2 - 220, H / 2 - 64, 440, 128);

      ctx.textAlign = "center";
      ctx.fillStyle = "#ffd447";
      ctx.font = "bold 28px Consolas, monospace";
      ctx.fillText(`STAGE 0${game.stage}`, W / 2, H / 2 - 18);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px 'Microsoft JhengHei', sans-serif";
      const sub = game.stage === 1 ? "獅子跳火圈 · 衝向 0M 終點" : "踩球跳躍 · 跳上迎面彩球";
      ctx.fillText(sub, W / 2, H / 2 + 22);
    } else if (game.paused) {
      drawCenterBanner("PAUSED", "遊戲暫停 · 按 P 繼續", "#38bdf8");
    } else if (game.state === "DYING") {
      drawCenterBanner("OUCH!", game.deathReason || "失誤了！", "#f87171", 162);
    } else if (game.state === "STAGE_CLEAR") {
      drawCenterBanner(`STAGE 0${game.stage} CLEAR!`, "過關成功！BONUS 加分", "#ffd447");
    } else if (game.state === "GAME_OVER") {
      drawCenterBanner("GAME OVER", `最終得分 ${game.score} · 按 Enter 或點擊重來`, "#f87171", 162);
    } else if (game.state === "VICTORY") {
      drawCenterBanner("ALL CLEAR!", `恭喜全破雙關卡！總分 ${game.score} · 點擊再玩一次`, "#ffd447");
    }
  }

  function drawCenterBanner(title, sub, borderColor, centerY = H / 2) {
    ctx.fillStyle = "rgba(8, 10, 18, 0.82)";
    ctx.fillRect(W / 2 - 250, centerY - 56, 500, 112);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - 250, centerY - 56, 500, 112);

    ctx.textAlign = "center";
    ctx.fillStyle = borderColor;
    ctx.font = "bold 32px Consolas, monospace";
    ctx.fillText(title, W / 2, centerY - 14);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 17px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(sub, W / 2, centerY + 24);
  }

  // ---------------------------------------------------------------------------
  // 7. 60fps Main Game Loop
  // ---------------------------------------------------------------------------
  let lastTimestamp = 0;
  function loop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    if (allAssetsReady) {
      update(dt);
    }
    render();
    requestAnimationFrame(loop);
  }

  loadAssets();
  requestAnimationFrame(loop);
})();
