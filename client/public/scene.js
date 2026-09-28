/*
 * Live scenes for the landing-page proposals.
 *
 * Ported from itch/index.html, which itself mirrors the game renderer (grid,
 * planets, production arcs, swarm paths, cosmetic skins, impact shockwaves).
 * Generalised so one file can drive the full-bleed hero and the small feature
 * tiles: every canvas gets its own simulation, and a single frame loop steps
 * only the scenes that are on screen.
 *
 * Served as a static asset and pulled in by the server-rendered landing page with
 * `defer` (see SCENE_SCRIPT in src/ssr/components.ts). It attaches itself to every
 * canvas on the page carrying a data-scene attribute:
 *
 *   <canvas data-scene="frontline"></canvas>
 *
 * Presets: frontline, expand, sun, blackhole, clan, meteorite.
 */
(function () {
  "use strict";

  // ── Constants shared with the game renderer ────────────────────────────────

  var GRID_UNIT = 120;
  var BG_COLOR = "#08080f";
  var GRID_COLOR = "#1a1a30";
  var NEUTRAL_COLOR = "#33334e";
  var NEUTRAL_RING = "#5c5c8c";
  var NEUTRAL_TEXT = "#7878b8";
  var METEOR_COLOR = "#ffb020";
  var FONT_FAMILY = '"Helvetica Neue", Helvetica, Arial, sans-serif';

  var MAX_LEVEL = 10;
  // Mirrors PLANET_RADIUS and SUN_BODY_RADIUS_PX in client/src/constants.ts. Both are
  // pinned there rather than derived, so both are literals here.
  var PLANET_RADIUS = 38;
  var SUN_RADIUS_GU = 8;
  var SUN_BODY_RADIUS_PX = 48;

  // A sun is a disc filled in the owner colour with two breathing halo rings, where a
  // planet is a dark disc with a bright outline. A black hole is an event horizon over a
  // darkened patch of grid with three broken arcs of infalling matter. Both ported from
  // GameCanvas: drawn like planets, neither one reads as what it is.
  var SUN_HALO_INNER_R = SUN_BODY_RADIUS_PX * 1.09;
  var SUN_HALO_INNER_W = 3;
  var SUN_HALO_OUTER_R = SUN_BODY_RADIUS_PX * 1.22;
  var SUN_HALO_OUTER_W = 10;
  var BH_VOID_REACH = 2.4;
  var BH_ARCS = [
    { radius: 1.25, speed: 0.0016, span: 2.1, alpha: 0.85, width: 3.5 },
    { radius: 1.5, speed: -0.001, span: 1.6, alpha: 0.55, width: 3 },
    { radius: 1.8, speed: 0.0006, span: 1.1, alpha: 0.35, width: 2.5 },
  ];

  var SWARM_SPEED = 150; // world px per second
  var SUPER_SPEED = 95;
  var IMPACT_TIME = 0.9;

  // The level gauge inside a planet's rim, mirroring client/src/planetGauge.ts: MAX_LEVEL
  // slots, lit clockwise from the top, the rest half as long at GAUGE_UNLIT_ALPHA. Every
  // planet is one size, so the directions are the same on all of them and computed once.
  var GAUGE_OUTER = PLANET_RADIUS - 1.5;
  var GAUGE_LEN = Math.max(4, PLANET_RADIUS * 0.24);
  var GAUGE_WIDTH = Math.max(1.8, PLANET_RADIUS * 0.085);
  var GAUGE_UNLIT_ALPHA = 0.16;
  var GAUGE_DIRS = [];
  for (var gi = 0; gi < MAX_LEVEL; gi++) {
    var ga = -Math.PI / 2 + (gi / MAX_LEVEL) * Math.PI * 2;
    GAUGE_DIRS.push({ c: Math.cos(ga), s: Math.sin(ga) });
  }

  // Ten short strokes per planet. A landing scene draws a dozen bodies, so this stays the
  // plain loop the game batches into two paths per colour.
  function drawGauge(ctx, cx, cy, level, color) {
    ctx.save();
    ctx.lineWidth = GAUGE_WIDTH;
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    for (var i = 0; i < MAX_LEVEL; i++) {
      var lit = i < level;
      var inner = GAUGE_OUTER - (lit ? GAUGE_LEN : GAUGE_LEN / 2);
      var d = GAUGE_DIRS[i];
      ctx.globalAlpha = lit ? 1 : GAUGE_UNLIT_ALPHA;
      ctx.beginPath();
      ctx.moveTo(cx + d.c * inner, cy + d.s * inner);
      ctx.lineTo(cx + d.c * GAUGE_OUTER, cy + d.s * GAUGE_OUTER);
      ctx.stroke();
    }
    ctx.restore();
  }

  function hueToColor(hue) {
    return "hsl(" + hue + ", 80%, 60%)";
  }

  function alphaOf(color, alpha) {
    var hsl = color.match(/^hsl\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%\s*\)$/);
    if (hsl) return "hsla(" + hsl[1] + ", " + hsl[2] + "%, " + hsl[3] + "%, " + alpha + ")";
    var hex = color.match(/^#([0-9a-f]{6})$/i);
    if (hex) {
      var n = parseInt(hex[1], 16);
      return "rgba(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ", " + alpha + ")";
    }
    return color;
  }

  function probePx(r) {
    return Math.max(12, r * 0.55);
  }

  function probeFont(r) {
    return probePx(r) + "px " + FONT_FAMILY;
  }

  // A planet carries its level in smaller type under the garrison count.
  function levelPx(r) {
    return Math.max(8, r * 0.26);
  }

  // ── Cosmetic skins, ported from client/src/animations.ts ───────────────────

  function fireflyBody(ctx, cx, cy, bodyR, count, color, now) {
    var numF = Math.min(40, 3 + Math.floor(count / 20));
    var range = bodyR + 10 + Math.min(count / 500, 1) * 25;
    ctx.fillStyle = color;
    for (var i = 0; i < numF; i++) {
      var seed = i * 97.531;
      var baseAngle = seed % 6.28;
      var baseDist = bodyR + 4 + ((seed * 0.3) % (range - bodyR));
      var x = cx + Math.cos(baseAngle + now * 0.0008) * baseDist + Math.sin(now * 0.002 + seed) * 5;
      var y = cy + Math.sin(baseAngle + now * 0.0008) * baseDist + Math.cos(now * 0.0025 + seed * 1.3) * 5;
      var blink = Math.max(0, Math.sin(now * 0.005 + seed * 2));
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + blink * 1.5, 0, Math.PI * 2);
      ctx.globalAlpha = 0.2 + blink * 0.8;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function fireflyTransit(ctx, headX, headY, count, color, now, isSuper) {
    var numF = Math.min(18, 3 + Math.floor(count / 40));
    var range = isSuper ? 14 : 8;
    ctx.fillStyle = color;
    for (var i = 0; i < numF; i++) {
      var seed = i * 97.531;
      var baseAngle = seed % 6.28;
      var baseDist = 3 + ((seed * 0.3) % range);
      var x = headX + Math.cos(baseAngle + now * 0.002) * baseDist + Math.sin(now * 0.003 + seed) * 3;
      var y = headY + Math.sin(baseAngle + now * 0.002) * baseDist + Math.cos(now * 0.004 + seed * 1.3) * 3;
      var blink = Math.max(0, Math.sin(now * 0.006 + seed * 2));
      ctx.beginPath();
      ctx.arc(x, y, (isSuper ? 2.5 : 1.5) + blink * 1.5, 0, Math.PI * 2);
      ctx.globalAlpha = 0.2 + blink * 0.8;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawChevron(ctx, lx, ly, travel, perArm, spacing, dotR, flapAmp, now, seed, leadAlpha) {
    var back = travel + Math.PI;
    var spread = 0.5;
    ctx.globalAlpha = leadAlpha;
    ctx.beginPath();
    ctx.arc(lx, ly, dotR + 0.4, 0, Math.PI * 2);
    ctx.fill();
    for (var arm = 0; arm < 2; arm++) {
      var dir = back + (arm === 0 ? spread : -spread);
      var perpX = Math.cos(dir + Math.PI / 2);
      var perpY = Math.sin(dir + Math.PI / 2);
      for (var i = 1; i <= perArm; i++) {
        var d = i * spacing;
        var flap = Math.sin(now * 0.008 + i * 0.7 + seed) * flapAmp;
        ctx.globalAlpha = Math.max(0.25, leadAlpha - i / (perArm + 1));
        ctx.beginPath();
        ctx.arc(lx + Math.cos(dir) * d + perpX * flap, ly + Math.sin(dir) * d + perpY * flap, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function vFormationBody(ctx, cx, cy, bodyR, count, color, now) {
    var numFlocks = Math.min(4, 1 + Math.floor(count / 40));
    var perArm = Math.min(5, 1 + Math.floor(count / 30));
    var orbit = bodyR + 12 + Math.min(count / 500, 1) * 20;
    ctx.fillStyle = color;
    for (var f = 0; f < numFlocks; f++) {
      var orbA = now * 0.0006 + (f / numFlocks) * Math.PI * 2;
      drawChevron(ctx, cx + Math.cos(orbA) * orbit, cy + Math.sin(orbA) * orbit, orbA + Math.PI / 2, perArm, 4, 1.6, 1, now, f * 2.399, 0.9);
    }
    ctx.globalAlpha = 1;
  }

  function vFormationTransit(ctx, headX, headY, count, color, now, isSuper, angle) {
    var perArm = Math.min(8, 1 + Math.floor(count / 15));
    ctx.fillStyle = color;
    drawChevron(ctx, headX, headY, angle, perArm, isSuper ? 5 : 3.5, isSuper ? 2.2 : 1.4, isSuper ? 1.2 : 0.8, now, 0, 1);
    ctx.globalAlpha = 1;
  }

  function electricScatterBody(ctx, cx, cy, bodyR, count, color, now) {
    var numDots = Math.min(34, 3 + Math.floor(count / 24));
    var range = bodyR + 8 + Math.min(count / 500, 1) * 28;
    ctx.fillStyle = color;
    for (var i = 0; i < numDots; i++) {
      var seed = i * 41.17;
      var baseAngle = ((seed * 2.618) % (Math.PI * 2)) + now * 0.0005;
      var baseDist = bodyR + 3 + ((seed * 0.4) % (range - bodyR));
      var x = cx + Math.cos(baseAngle) * baseDist + Math.sin(now * 0.01 + seed * 7) * 4;
      var y = cy + Math.sin(baseAngle) * baseDist + Math.cos(now * 0.012 + seed * 5) * 4;
      var flash = Math.abs(Math.sin(now * 0.006 + seed * 3));
      ctx.beginPath();
      ctx.arc(x, y, 1.3 + flash * 1.5, 0, Math.PI * 2);
      ctx.globalAlpha = 0.2 + flash * 0.7;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function electricScatterTransit(ctx, headX, headY, count, color, now, isSuper) {
    var numDots = Math.min(18, 3 + Math.floor(count / 40));
    var range = isSuper ? 14 : 8;
    ctx.fillStyle = color;
    for (var i = 0; i < numDots; i++) {
      var seed = i * 41.17;
      var baseAngle = seed % 6.28;
      var baseDist = 3 + ((seed * 0.3) % range);
      var x = headX + Math.cos(baseAngle) * baseDist + Math.sin(now * 0.01 + seed * 7) * (isSuper ? 6 : 3);
      var y = headY + Math.sin(baseAngle) * baseDist + Math.cos(now * 0.012 + seed * 5) * (isSuper ? 6 : 3);
      var flash = Math.abs(Math.sin(now * 0.008 + seed * 3));
      ctx.beginPath();
      ctx.arc(x, y, (isSuper ? 2.5 : 1.5) + flash, 0, Math.PI * 2);
      ctx.globalAlpha = 0.3 + flash * 0.6;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  var ANIMATIONS = [
    {},
    { drawBody: fireflyBody, drawTransit: fireflyTransit },
    { drawBody: vFormationBody, drawTransit: vFormationTransit },
    { drawBody: electricScatterBody, drawTransit: electricScatterTransit },
  ];

  var PLAYERS = {
    me: { hue: 190, animation: 2 },
    crimson: { hue: 350, animation: 1 },
    green: { hue: 140, animation: 3 },
    amber: { hue: 40, animation: 1 },
    violet: { hue: 275, animation: 2 },
  };

  // ── Presets ────────────────────────────────────────────────────────────────
  // Each is a function so every attached canvas gets its own arrays. Fields:
  //   planets, suns, blackHole   bodies, positions in grid units
  //   allies                     owner -> list of owners it reinforces
  //   launch                     { every:[min,max], minProbes, atSuns }
  //   superLaunch                { every:[min,max], share }
  //   reseed                     "rival" | "neutral" | null
  //   collapseAt                 megaprobes that trigger a collapse flash
  //   span, center, zoom, drift, warm

  var PRESETS = {
    // The itch promo scene: four players deep on a contested border.
    frontline: function () {
      return {
        planets: [
          { x: -9.4, y: -3.6, level: 7, owner: "me", probes: 940 },
          { x: -8.6, y: -1.1, level: 9, owner: "me", probes: 2260 },
          { x: -7.4, y: -2.9, level: 6, owner: "me", probes: 610 },
          { x: -6.5, y: 2.0, level: 8, owner: "me", probes: 1490 },
          { x: -5.9, y: -2.0, level: 10, owner: "me", probes: 3410 },
          { x: -5.0, y: 0.6, level: 7, owner: "me", probes: 870 },
          { x: -3.9, y: -3.5, level: 5, owner: "me", probes: 330 },
          { x: -9.1, y: 2.4, level: 4, owner: "me", probes: 210 },
          { x: -2.8, y: 2.2, level: 6, owner: "green", probes: 520 },
          { x: -5.4, y: 2.55, level: 5, owner: "green", probes: 360 },
          { x: -1.5, y: -4.0, level: 7, owner: "green", probes: 780 },
          { x: 4.9, y: -2.3, level: 9, owner: "crimson", probes: 2140 },
          { x: 6.6, y: 0.35, level: 8, owner: "crimson", probes: 1320 },
          { x: 8.2, y: -3.2, level: 7, owner: "crimson", probes: 900 },
          { x: 9.2, y: 1.5, level: 6, owner: "crimson", probes: 540 },
          { x: 3.8, y: 1.4, level: 8, owner: "crimson", probes: 1610 },
          { x: 5.9, y: 2.5, level: 5, owner: "crimson", probes: 300 },
          { x: 9.6, y: -1.0, level: 7, owner: "violet", probes: 820 },
          { x: 9.0, y: 2.5, level: 6, owner: "violet", probes: 470 },
          { x: 2.5, y: -3.7, level: 6, owner: "violet", probes: 640 },
          { x: -0.2, y: 3.1, level: 6, owner: "amber", probes: 560 },
          { x: 2.9, y: 3.4, level: 5, owner: "amber", probes: 340 },
          { x: 0.6, y: 0.85, level: 2, owner: null, probes: 45 },
          { x: -1.1, y: -1.9, level: 3, owner: null, probes: 80 },
          { x: 1.8, y: 2.1, level: 1, owner: null, probes: 20 },
          { x: -2.2, y: 1.05, level: 2, owner: null, probes: 38 },
          { x: 2.1, y: -0.9, level: 3, owner: null, probes: 72 },
        ],
        suns: [
          { x: -6.5, y: -3.4, owner: "me", probes: 96 },
          { x: 7.2, y: 2.6, owner: "crimson", probes: 133 },
        ],
        blackHole: { x: 0.2, y: -2.6, owner: "crimson", probes: 42 },
        launch: { every: [0.5, 1.6], minProbes: 120 },
        // As in the itch scene: both suns throw small super swarms at the black
        // hole between them, at 1:1 rather than the real 100:1, so the centre of
        // the frame keeps changing hands.
        superLaunch: { every: [9, 18], share: 0.12, min: 4, toBlackHole: true, raw: true },
        sunGrowth: 0.35,
        showSunRadius: true,
        reseed: "rival",
        span: { x: 21, y: 11 },
        center: { x: 0, y: -0.25 },
        drift: { x: 220, y: 90, zoom: 0.045 },
        zoom: [0.32, 0.9],
        warm: 9,
      };
    },

    // "Take the neutrals": one home planet eating the grey ones around it. Composed for
    // a tile, so the subject is a handful of large bodies rather than a whole cluster:
    // everything sits inside the 3.1 x 2.0 grid-unit frame the tiles resolve to.
    expand: function () {
      return {
        planets: [
          { x: -1.1, y: 0.08, level: 7, owner: "me", probes: 150 },
          { x: -1.3, y: -0.66, level: 4, owner: "me", probes: 50 },
          { x: -0.05, y: -0.6, level: 2, owner: null, probes: 16 },
          { x: 0.3, y: 0.55, level: 1, owner: null, probes: 9 },
          { x: 1.2, y: -0.2, level: 2, owner: null, probes: 22 },
          { x: 1.15, y: 0.7, level: 1, owner: null, probes: 12 },
        ],
        suns: [],
        blackHole: null,
        launch: { every: [0.3, 0.65], minProbes: 25 },
        production: 6,
        reseed: "neutral",
        span: { x: 3.1, y: 2.0 },
        center: { x: 0, y: 0 },
        drift: { x: 9, y: 5, zoom: 0.012 },
        zoom: [0.45, 1.1],
        warm: 3,
      };
    },

    // Holding a sun: four planets around one contested sun, close enough that the sun and
    // its halo are the middle of the frame.
    sun: function () {
      return {
        planets: [
          { x: -1.15, y: -0.5, level: 8, owner: "me", probes: 520 },
          { x: -1.2, y: 0.52, level: 7, owner: "me", probes: 380 },
          { x: 1.15, y: 0.5, level: 7, owner: "crimson", probes: 400 },
          { x: 1.2, y: -0.52, level: 6, owner: "crimson", probes: 260 },
        ],
        suns: [{ x: 0, y: 0, owner: "me", probes: 12 }],
        blackHole: null,
        launch: { every: [0.35, 0.7], minProbes: 110, atSuns: true },
        production: 7,
        reseed: "rival",
        cast: ["me", "crimson"],
        span: { x: 3.1, y: 2.0 },
        center: { x: 0, y: 0 },
        drift: { x: 8, y: 4, zoom: 0.01 },
        zoom: [0.45, 1.1],
        warm: 4,
      };
    },

    // Collapsing a galaxy: two suns relaying super-probes into the black hole between
    // them until it reaches 1,000 megaprobes, then the collapse and a reset. No planets,
    // so nothing competes with the event horizon for the middle of a tile.
    //
    // The garrisons are late-game sized on purpose: a black hole needs 100,000
    // super-probes to reach the real threshold, so these start where a galaxy about to
    // fall would.
    blackhole: function () {
      return {
        planets: [],
        suns: [
          { x: -1.32, y: -0.06, owner: "me", probes: 9000 },
          { x: 1.32, y: 0.06, owner: "me", probes: 7500 },
        ],
        blackHole: { x: 0, y: 0, owner: "me", probes: 880 },
        launch: { every: [4, 6], minProbes: 5000 },
        superLaunch: { every: [0.9, 1.7], share: 0.3, toBlackHole: true },
        reseed: null,
        collapseAt: 1000,
        span: { x: 3.1, y: 2.0 },
        center: { x: 0, y: 0 },
        drift: { x: 7, y: 4, zoom: 0.01 },
        zoom: [0.45, 1.1],
        warm: 5,
      };
    },

    // Two clanmates on one front. Swarms crossing into allied space reinforce.
    clan: function () {
      return {
        planets: [
          { x: -3.6, y: -1.8, level: 8, owner: "me", probes: 900 },
          { x: -2.4, y: 0.9, level: 7, owner: "me", probes: 520 },
          { x: -4.2, y: 1.6, level: 6, owner: "green", probes: 380 },
          { x: -1.4, y: 2.3, level: 7, owner: "green", probes: 610 },
          { x: -0.2, y: -2.4, level: 6, owner: "green", probes: 300 },
          { x: 2.6, y: -1.6, level: 9, owner: "crimson", probes: 1500 },
          { x: 3.9, y: 1.2, level: 8, owner: "crimson", probes: 980 },
          { x: 1.6, y: 2.2, level: 7, owner: "crimson", probes: 540 },
          { x: 0.7, y: 0.2, level: 3, owner: null, probes: 60 },
          { x: 2.0, y: -3.0, level: 2, owner: null, probes: 34 },
        ],
        suns: [],
        blackHole: null,
        allies: { me: ["green"], green: ["me"] },
        launch: { every: [0.6, 1.2], minProbes: 90 },
        production: 1.6,
        reseed: "rival",
        cast: ["me", "green", "crimson"],
        span: { x: 10, y: 7 },
        center: { x: 0, y: -0.1 },
        drift: { x: 24, y: 12, zoom: 0.02 },
        zoom: [0.4, 1.05],
        warm: 5,
      };
    },

    // A meteorite counting down in amber while two players race for it.
    meteorite: function () {
      return {
        planets: [
          { x: -2.6, y: -1.2, level: 7, owner: "me", probes: 420 },
          { x: -2.0, y: 1.6, level: 5, owner: "me", probes: 180 },
          { x: 2.7, y: 1.3, level: 6, owner: "crimson", probes: 280 },
          { x: 2.2, y: -1.7, level: 5, owner: "crimson", probes: 160 },
          { x: 0, y: 0, level: 1, owner: null, probes: 4, meteorite: true, life: 1 },
        ],
        suns: [],
        blackHole: null,
        launch: { every: [0.8, 1.6], minProbes: 60 },
        production: 3,
        reseed: "rival",
        cast: ["me", "crimson"],
        span: { x: 7.6, y: 5.2 },
        center: { x: 0, y: 0 },
        drift: { x: 16, y: 9, zoom: 0.015 },
        zoom: [0.5, 1.4],
        warm: 3,
      };
    },
  };

  // ── World ─────────────────────────────────────────────────────────────────

  function createWorld(spec, seed) {
    var rngState = (seed * 2654435761 + 0x2f6e2b1) & 0x7fffffff;
    function rnd() {
      rngState = (rngState * 1664525 + 1013904223) & 0x7fffffff;
      return rngState / 0x7fffffff;
    }
    function pick(list) {
      return list[Math.floor(rnd() * list.length) % list.length];
    }
    function between(range) {
      return range[0] + rnd() * (range[1] - range[0]);
    }

    var w = {
      spec: spec,
      planets: spec.planets.map(function (p) {
        return {
          x: p.x,
          y: p.y,
          level: p.level,
          owner: p.owner,
          probes: p.probes,
          meteorite: Boolean(p.meteorite),
          life: p.life != null ? p.life : null,
          // Production is already compressed for a promo loop; the small tiles
          // compress it further, since a tile with nothing in flight reads as
          // broken rather than quiet.
          cycle: Math.max(0.4, 3.2 - p.level * 0.26) / (spec.production || 1),
          arc: rnd(),
        };
      }),
      suns: spec.suns.map(function (s) {
        return { x: s.x, y: s.y, owner: s.owner, probes: s.probes, isSun: true, arc: rnd() };
      }),
      blackHole: spec.blackHole
        ? { x: spec.blackHole.x, y: spec.blackHole.y, owner: spec.blackHole.owner, probes: spec.blackHole.probes, isBlackHole: true }
        : null,
      swarms: [],
      impacts: [],
      flash: 0,
      launchTimer: 0.4,
      superTimer: 2,
      clock: 0,
    };

    var allies = spec.allies || {};
    function isAlly(a, b) {
      if (a === b) return true;
      var list = allies[a];
      return Boolean(list && list.indexOf(b) >= 0);
    }

    function dist(a, b) {
      var dx = a.x - b.x;
      var dy = a.y - b.y;
      return Math.sqrt(dx * dx + dy * dy);
    }

    function colorOf(body) {
      if (body && body.meteorite && body.owner == null) return METEOR_COLOR;
      var owner = body && body.owner !== undefined ? body.owner : body;
      return owner == null ? NEUTRAL_RING : hueToColor(PLAYERS[owner].hue);
    }
    w.colorOf = colorOf;
    w.ownerColor = function (owner) {
      return owner == null ? NEUTRAL_RING : hueToColor(PLAYERS[owner].hue);
    };

    function spawnImpact(x, y, r, color) {
      w.impacts.push({ x: x, y: y, r: r, color: color, t: 0 });
    }

    // Planets fire at planets, and at suns when the preset allows it. Targets are
    // scored by distance and weakness, so the front line stays where it is instead
    // of one player sniping across the whole map.
    function launch() {
      if (w.swarms.length >= 18) return;
      var senders = w.planets.filter(function (p) {
        return p.owner != null && !p.meteorite && p.probes > w.spec.launch.minProbes;
      });
      if (!senders.length) return;
      var from = pick(senders);
      var candidates = w.planets.slice();
      if (w.spec.launch.atSuns) candidates = candidates.concat(w.suns);
      var best = null;
      var bestScore = Infinity;
      for (var i = 0; i < candidates.length; i++) {
        var to = candidates[i];
        if (to === from) continue;
        if (to.owner != null && isAlly(from.owner, to.owner) && !to.isSun) continue;
        var convert = to.isSun ? 100 : 1;
        if (from.probes < convert) continue;
        var d = dist(from, to);
        var score = d * (0.6 + to.probes * convert / (from.probes + 1)) * (0.7 + rnd() * 0.6);
        if (score < bestScore) {
          bestScore = score;
          best = to;
        }
      }
      if (!best) return;
      var sent = Math.max(20, Math.floor(from.probes * (0.45 + rnd() * 0.35)));
      if (best.isSun) sent = Math.max(100, Math.floor(sent / 100) * 100);
      if (sent > from.probes) sent = from.probes;
      from.probes -= sent;
      w.swarms.push({
        sx: from.x,
        sy: from.y,
        target: best,
        owner: from.owner,
        probes: sent,
        convert: best.isSun ? 100 : 1,
        t: 0,
        age: 0,
        speed: SWARM_SPEED / (dist(from, best) * GRID_UNIT),
      });
    }

    // Suns relay super-probes: at a black hole in the same galaxy, or at the
    // rival sun on a contested border.
    function launchSuper() {
      if (!w.suns.length) return;
      var cfg = w.spec.superLaunch;
      var sun = pick(w.suns);
      if (sun.probes < 12) return;
      var target = cfg.toBlackHole ? w.blackHole : null;
      if (!target) {
        for (var i = 0; i < w.suns.length; i++) {
          if (!isAlly(sun.owner, w.suns[i].owner)) target = w.suns[i];
        }
        if (!target) target = w.blackHole;
      }
      if (!target) return;
      var convert = target.isBlackHole && !cfg.raw ? 100 : 1;
      var sent = Math.max(cfg.min || convert, Math.floor(sun.probes * cfg.share));
      if (convert > 1) sent = Math.floor(sent / convert) * convert;
      if (sent < convert || sent > sun.probes) return;
      sun.probes -= sent;
      w.swarms.push({
        sx: sun.x,
        sy: sun.y,
        target: target,
        owner: sun.owner,
        probes: sent,
        convert: convert,
        isSuper: true,
        t: 0,
        age: 0,
        speed: SUPER_SPEED / (dist(sun, target) * GRID_UNIT),
      });
    }

    function resolve(s) {
      var to = s.target;
      var r = to.isSun || to.isBlackHole ? SUN_BODY_RADIUS_PX : PLANET_RADIUS;
      spawnImpact(to.x, to.y, r, w.ownerColor(s.owner));
      var arriving = s.convert > 1 ? Math.floor(s.probes / s.convert) : s.probes;
      if (arriving <= 0) return;
      if (to.owner != null && isAlly(s.owner, to.owner)) {
        to.probes += arriving;
        return;
      }
      if (arriving > to.probes) {
        to.owner = s.owner;
        to.probes = arriving - to.probes;
      } else {
        to.probes -= arriving;
      }
    }

    // Keep the border contested. When one side runs away with the map, a rival
    // lands on a single weak planet (or a planet drops back to neutral), which
    // reads as any other capture, so nothing on screen jumps.
    //
    // The test is per alliance, not per player: two clanmates holding everything
    // between them leaves no legal target, and the scene would simply stop.
    function reseed() {
      var mode = w.spec.reseed;
      if (!mode) return;
      var owners = {};
      var owned = 0;
      for (var i = 0; i < w.planets.length; i++) {
        var pl = w.planets[i];
        if (pl.owner == null || pl.meteorite) continue;
        owners[pl.owner] = (owners[pl.owner] || 0) + 1;
        owned++;
      }
      var leader = null;
      for (var key in owners) {
        if (leader == null || owners[key] > owners[leader]) leader = key;
      }
      if (leader == null) return;
      var bloc = 0;
      for (var o in owners) if (isAlly(leader, o)) bloc += owners[o];
      var share = mode === "neutral" ? 0.8 : 0.65;
      if (bloc < owned * share || owned < w.planets.length * share) return;
      // Take from the whole bloc, so the planet that flips is the weakest one on
      // the winning side rather than the weakest one the leader happens to hold.
      var weakest = null;
      for (var j = 0; j < w.planets.length; j++) {
        var p = w.planets[j];
        if (p.owner == null || p.meteorite || !isAlly(leader, p.owner)) continue;
        if (weakest == null || p.probes < weakest.probes) weakest = p;
      }
      if (!weakest) return;
      if (mode === "neutral") {
        weakest.owner = null;
        weakest.probes = Math.max(10, Math.floor(20 * weakest.level * (0.5 + rnd())));
      } else {
        // From the preset's cast where it names one: a tile composed of two colours that
        // reseeds into a third stops matching the caption above it.
        var pool = w.spec.cast || Object.keys(PLAYERS);
        var rivals = pool.filter(function (k) {
          return !isAlly(leader, k);
        });
        if (!rivals.length) return;
        weakest.owner = pick(rivals);
        weakest.probes = Math.max(40, Math.floor(weakest.probes * 0.5));
      }
      spawnImpact(weakest.x, weakest.y, PLANET_RADIUS, colorOf(weakest));
    }

    // A collapse deletes the galaxy. Here it plays as one wide shockwave and a
    // white flash, then every body goes back to its starting garrison so the
    // climb toward the threshold can run again.
    function collapse() {
      var bh = w.blackHole;
      spawnImpact(bh.x, bh.y, SUN_BODY_RADIUS_PX * 3.4, "#ffffff");
      spawnImpact(bh.x, bh.y, SUN_BODY_RADIUS_PX * 2.2, w.ownerColor(bh.owner));
      w.flash = 1;
      w.swarms.length = 0;
      bh.probes = w.spec.blackHole.probes;
      for (var i = 0; i < w.suns.length; i++) w.suns[i].probes = w.spec.suns[i].probes;
      for (var j = 0; j < w.planets.length; j++) w.planets[j].probes = w.spec.planets[j].probes;
    }

    w.step = function (dt) {
      w.clock += dt;
      for (var i = 0; i < w.planets.length; i++) {
        var p = w.planets[i];
        if (p.owner == null || p.meteorite) continue;
        p.arc += dt / p.cycle;
        while (p.arc >= 1) {
          p.arc -= 1;
          p.probes += p.level;
        }
      }
      for (var m = 0; m < w.planets.length; m++) {
        var met = w.planets[m];
        if (!met.meteorite || met.life == null) continue;
        met.life -= dt / 26; // one on-screen hour compressed to 26 seconds
        if (met.life <= 0) {
          spawnImpact(met.x, met.y, PLANET_RADIUS, met.owner == null ? METEOR_COLOR : w.ownerColor(met.owner));
          met.life = 1;
          met.owner = null;
          met.probes = 4;
        }
      }
      // Suns produce nothing in the game: a garrison only ever grows from combat.
      // The frontline scene is the exception, so its two suns keep enough super-
      // probes to go on trading shots at the black hole between them.
      if (w.spec.sunGrowth) {
        for (var k = 0; k < w.suns.length; k++) w.suns[k].probes += dt * w.spec.sunGrowth;
      }
      if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 1.6);

      w.launchTimer -= dt;
      if (w.launchTimer <= 0) {
        w.launchTimer = between(w.spec.launch.every);
        launch();
        reseed();
      }
      if (w.spec.superLaunch) {
        w.superTimer -= dt;
        if (w.superTimer <= 0) {
          w.superTimer = between(w.spec.superLaunch.every);
          launchSuper();
        }
      }

      for (var s = w.swarms.length - 1; s >= 0; s--) {
        var sw = w.swarms[s];
        sw.age += dt;
        sw.t += sw.speed * dt;
        if (sw.t >= 1) {
          resolve(sw);
          w.swarms.splice(s, 1);
        }
      }
      if (w.spec.collapseAt && w.blackHole && w.blackHole.probes >= w.spec.collapseAt) collapse();

      for (var a = w.impacts.length - 1; a >= 0; a--) {
        w.impacts[a].t += dt / IMPACT_TIME;
        if (w.impacts[a].t >= 1) w.impacts.splice(a, 1);
      }
    };

    return w;
  }

  // ── Rendering, ported from the game canvas ────────────────────────────────

  function drawImpactBehind(ctx, a) {
    var x = a.x * GRID_UNIT;
    var y = a.y * GRID_UNIT;
    var r = a.r;
    var ease = 1 - (1 - a.t) * (1 - a.t);
    ctx.save();
    var flareR = r * (1.15 + 0.9 * ease);
    var g = ctx.createRadialGradient(x, y, r * 0.5, x, y, flareR);
    g.addColorStop(0, alphaOf(a.color, 0.85 * (1 - a.t * 0.6)));
    g.addColorStop(0.55, alphaOf(a.color, 0.3 * (1 - a.t * 0.6)));
    g.addColorStop(1, alphaOf(a.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, flareR, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.95 * (1 - ease * 0.5);
    ctx.beginPath();
    ctx.arc(x, y, r * (1.05 + 2.1 * ease), 0, Math.PI * 2);
    ctx.strokeStyle = a.color;
    ctx.lineWidth = 2 + 7 * (1 - ease);
    ctx.stroke();

    ctx.globalAlpha = 0.55 * (1 - ease);
    ctx.beginPath();
    ctx.arc(x, y, r * (1.05 + 2.1 * ease) - 2, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawImpactFront(ctx, a) {
    var x = a.x * GRID_UNIT;
    var y = a.y * GRID_UNIT;
    var r = a.r;
    var ease = 1 - (1 - a.t) * (1 - a.t);
    ctx.save();
    ctx.fillStyle = a.color;
    for (var i = 0; i < 22; i++) {
      var seed = i * 73.13;
      var angle = (seed % (Math.PI * 2)) + i * 0.29;
      var spread = 0.55 + ((seed * 0.37) % 1);
      var d = r * (1.1 + 2.4 * ease * spread);
      ctx.globalAlpha = Math.max(0, (1 - ease * spread) * 0.9);
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * d, y + Math.sin(angle) * d, 1 + 2.2 * (1 - ease), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function animOf(owner) {
    return owner == null ? ANIMATIONS[0] : ANIMATIONS[PLAYERS[owner].animation] || ANIMATIONS[0];
  }

  function drawSwarm(ctx, w, s, now) {
    var sx = s.sx * GRID_UNIT;
    var sy = s.sy * GRID_UNIT;
    var tx = s.target.x * GRID_UNIT;
    var ty = s.target.y * GRID_UNIT;
    var color = w.ownerColor(s.owner);
    var isSuper = Boolean(s.isSuper);
    // Ease the path in so a launch does not pop a full-length line on.
    var fade = Math.min(1, s.age / 0.45);

    ctx.globalAlpha = 0.2 * fade;
    ctx.strokeStyle = color;
    ctx.lineWidth = isSuper ? 3 : 1.75;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    var headX = sx + (tx - sx) * s.t;
    var headY = sy + (ty - sy) * s.t;
    ctx.globalAlpha = 0.5 * fade;
    ctx.lineWidth = isSuper ? 4.5 : 2.75;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(headX, headY);
    ctx.stroke();

    ctx.globalAlpha = fade;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(headX, headY, isSuper ? 4.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.6 * fade;
    ctx.font = (isSuper ? 13 : 11) + "px " + FONT_FAMILY;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(String(s.probes), headX, headY - (isSuper ? 9 : 7));
    ctx.globalAlpha = 1;

    var anim = animOf(s.owner);
    if (anim.drawTransit) {
      anim.drawTransit(ctx, headX, headY, s.probes, color, now, isSuper, Math.atan2(ty - sy, tx - sx));
    }
  }

  // A planet: dark disc, bright outline, production arc, garrison over its level.
  function drawPlanet(ctx, w, body, r, now) {
    var px = body.x * GRID_UNIT;
    var py = body.y * GRID_UNIT;
    var ring = w.colorOf(body);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = body.owner == null ? NEUTRAL_COLOR : body.owner === "me" ? "#0a1a2a" : "#1a0a1a";
    ctx.fill();
    ctx.strokeStyle = ring;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Level gauge, in the same colour as the two numbers below. Skipped on a meteorite,
    // which carries no level here.
    if (!body.meteorite) {
      drawGauge(ctx, px, py, body.level, body.owner == null ? NEUTRAL_TEXT : ring);
    }

    // Production arc for planets, countdown ring for meteorites.
    if (body.meteorite && body.life != null) {
      ctx.beginPath();
      ctx.arc(px, py, r + 4, -Math.PI / 2, -Math.PI / 2 + body.life * Math.PI * 2);
      ctx.strokeStyle = METEOR_COLOR;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.lineCap = "butt";
    } else if (body.owner != null && body.arc != null) {
      ctx.beginPath();
      ctx.arc(px, py, r + 4, -Math.PI / 2, -Math.PI / 2 + body.arc * Math.PI * 2);
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.lineCap = "butt";
    }

    ctx.fillStyle = body.owner == null && !body.meteorite ? NEUTRAL_TEXT : ring;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = probeFont(r);
    ctx.fillText(String(Math.floor(body.probes)), px, py);
    if (!body.meteorite) {
      ctx.globalAlpha = 0.65;
      ctx.font = levelPx(r) + "px " + FONT_FAMILY;
      ctx.fillText(String(body.level), px, py + probePx(r) / 2 + levelPx(r) / 3);
      ctx.globalAlpha = 1;
    }

    var anim = animOf(body.owner);
    if (body.owner != null && anim.drawBody) {
      anim.drawBody(ctx, px, py, r, body.probes, ring, now);
    }
  }

  // A sun: two halo rings breathing outside a disc filled in the owner colour, with the
  // super-probe count knocked out of the bright body.
  function drawSun(ctx, w, body, r, now) {
    var px = body.x * GRID_UNIT;
    var py = body.y * GRID_UNIT;
    var ring = w.colorOf(body);
    ctx.save();
    var halo = 0.5 + 0.5 * Math.sin(now * 0.0012);
    ctx.strokeStyle = ring;
    ctx.globalAlpha = 0.1 + 0.08 * halo;
    ctx.lineWidth = SUN_HALO_OUTER_W;
    ctx.beginPath();
    ctx.arc(px, py, SUN_HALO_OUTER_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.28 + 0.12 * halo;
    ctx.lineWidth = SUN_HALO_INNER_W;
    ctx.beginPath();
    ctx.arc(px, py, SUN_HALO_INNER_R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = ring;
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = BG_COLOR;
    ctx.font = probeFont(r);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(Math.floor(body.probes)), px, py);

    var anim = animOf(body.owner);
    if (body.owner != null && anim.drawBody) {
      anim.drawBody(ctx, px, py, SUN_HALO_OUTER_R, body.probes, ring, now);
    }
  }

  // A black hole: the grid goes dark around it, three broken arcs of infalling matter
  // turn at their own rates, and the event horizon sits inside them with an owner rim.
  function drawBlackHole(ctx, w, body, r, now) {
    var px = body.x * GRID_UNIT;
    var py = body.y * GRID_UNIT;
    var ring = w.colorOf(body);
    ctx.save();
    ctx.translate(px, py);
    var g = ctx.createRadialGradient(0, 0, r, 0, 0, r * BH_VOID_REACH);
    g.addColorStop(0, "rgba(0,0,0,0.92)");
    g.addColorStop(0.5, "rgba(0,0,0,0.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * BH_VOID_REACH, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(-px, -py);

    ctx.strokeStyle = ring;
    ctx.lineCap = "round";
    for (var i = 0; i < BH_ARCS.length; i++) {
      var a = BH_ARCS[i];
      // Wrapped: an unwrapped angle from a large clock lands where the canvas path
      // builder cannot separate start from start + span, and every arc becomes a dot.
      var start = (now * a.speed) % (Math.PI * 2);
      ctx.globalAlpha = a.alpha;
      ctx.lineWidth = a.width;
      ctx.beginPath();
      ctx.arc(px, py, r * a.radius, start, start + a.span);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "butt";

    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = "#000000";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = body.owner == null ? NEUTRAL_TEXT : ring;
    ctx.font = probeFont(r);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(Math.floor(body.probes)), px, py);
  }

  function render(ctx, W, H, cam, now, w) {
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    var left = cam.x - W / 2 / cam.zoom;
    var right = cam.x + W / 2 / cam.zoom;
    var top = cam.y - H / 2 / cam.zoom;
    var bottom = cam.y + H / 2 / cam.zoom;

    var gridSize = GRID_UNIT;
    while (gridSize * cam.zoom < 6) gridSize *= 2;
    ctx.strokeStyle = GRID_COLOR;
    ctx.lineWidth = 1 / cam.zoom;
    ctx.beginPath();
    for (var gx = Math.floor(left / gridSize) * gridSize; gx <= right; gx += gridSize) {
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, bottom);
    }
    for (var gy = Math.floor(top / gridSize) * gridSize; gy <= bottom; gy += gridSize) {
      ctx.moveTo(left, gy);
      ctx.lineTo(right, gy);
    }
    ctx.stroke();

    // Sun radius fields: the area where tech upgrades apply. Off for the close-in tiles,
    // where 8 grid units is wider than the frame and the circle reads as a flat tint.
    for (var i = 0; w.spec.showSunRadius && i < w.suns.length; i++) {
      ctx.save();
      ctx.globalAlpha = 0.11;
      ctx.fillStyle = w.colorOf(w.suns[i]);
      ctx.beginPath();
      ctx.arc(w.suns[i].x * GRID_UNIT, w.suns[i].y * GRID_UNIT, SUN_RADIUS_GU * GRID_UNIT, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // "Under attack" halo on every body a swarm is closing in on.
    for (var h = 0; h < w.swarms.length; h++) {
      var sw = w.swarms[h];
      var near = Math.min(1, Math.max(0, (sw.t - 0.3) / 0.3));
      if (near <= 0) continue;
      var t = sw.target;
      var hr = t.isSun || t.isBlackHole ? SUN_BODY_RADIUS_PX : PLANET_RADIUS;
      var hx = t.x * GRID_UNIT;
      var hy = t.y * GRID_UNIT;
      var pulse = near * (0.55 + 0.45 * Math.sin(now * 0.006));
      var hg = ctx.createRadialGradient(hx, hy, hr * 0.6, hx, hy, hr * 3.2);
      var hc = w.ownerColor(sw.owner);
      hg.addColorStop(0, alphaOf(hc, 0.34 * pulse));
      hg.addColorStop(0.45, alphaOf(hc, 0.12 * pulse));
      hg.addColorStop(1, alphaOf(hc, 0));
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (var b = 0; b < w.impacts.length; b++) drawImpactBehind(ctx, w.impacts[b]);

    if (w.blackHole) drawBlackHole(ctx, w, w.blackHole, SUN_BODY_RADIUS_PX, now);
    for (var p = 0; p < w.planets.length; p++) drawPlanet(ctx, w, w.planets[p], PLANET_RADIUS, now);
    for (var s = 0; s < w.swarms.length; s++) if (!w.swarms[s].isSuper) drawSwarm(ctx, w, w.swarms[s], now);
    for (var u = 0; u < w.suns.length; u++) drawSun(ctx, w, w.suns[u], SUN_BODY_RADIUS_PX, now);
    for (var v = 0; v < w.swarms.length; v++) if (w.swarms[v].isSuper) drawSwarm(ctx, w, w.swarms[v], now);
    for (var f = 0; f < w.impacts.length; f++) drawImpactFront(ctx, w.impacts[f]);

    ctx.restore();

    if (w.flash > 0) {
      ctx.fillStyle = "rgba(255,255,255," + (w.flash * 0.45).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ── Attachment and the shared frame loop ──────────────────────────────────

  var scenes = [];
  var running = false;
  var lastTs = 0;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seedCounter = 0;

  function measure(scene) {
    var canvas = scene.canvas;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    scene.W = canvas.clientWidth || 1;
    scene.H = canvas.clientHeight || 1;
    canvas.width = Math.round(scene.W * dpr);
    canvas.height = Math.round(scene.H * dpr);
    scene.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var spec = scene.world.spec;
    var cover = Math.max(scene.W / (spec.span.x * GRID_UNIT), scene.H / (spec.span.y * GRID_UNIT));
    // Every preset's zoom bounds are tuned for the wide hero/tile canvases this scene ships
    // on. A canvas can opt out of that clamp with data-zoom-override="min,max" (used by the
    // offline 9:16 video renderer, scripts/generate-tiktok-video.mjs, where the natural
    // cover value for a portrait frame falls well outside those bounds). Absent the
    // attribute, behaviour is unchanged.
    var bounds = spec.zoom;
    var override = canvas.dataset && canvas.dataset.zoomOverride;
    if (override) {
      var parts = override.split(",").map(Number);
      if (parts.length === 2 && parts.every(function (n) { return !isNaN(n); })) bounds = parts;
    }
    scene.zoom = Math.max(bounds[0], Math.min(bounds[1], cover));
  }

  function camOf(scene) {
    var spec = scene.world.spec;
    var t = scene.world.clock;
    var d = spec.drift || { x: 0, y: 0, zoom: 0 };
    return {
      x: spec.center.x * GRID_UNIT + Math.sin(t * 0.045) * d.x,
      y: spec.center.y * GRID_UNIT + Math.cos(t * 0.031) * d.y,
      zoom: scene.zoom * (1 + Math.sin(t * 0.024) * d.zoom),
    };
  }

  function paint(scene) {
    render(scene.ctx, scene.W, scene.H, camOf(scene), scene.world.clock * 1000, scene.world);
  }

  function frame(ts) {
    var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    var any = false;
    for (var i = 0; i < scenes.length; i++) {
      var scene = scenes[i];
      if (!scene.visible) continue;
      any = true;
      scene.world.step(dt);
      paint(scene);
    }
    // Idle once every scene is off-screen; the IntersectionObserver restarts the loop
    // when one scrolls back in. A scene with no observer is always visible, so it keeps
    // `any` true on its own.
    if (any) requestAnimationFrame(frame);
    else running = false;
  }

  /** Attach a scene to a canvas. Returns the scene handle. */
  function attach(canvas, presetName) {
    // Idempotent: two scenes drawing into one canvas would fight over the frame, and
    // a page that calls attachAll() as well as being auto-attached is easy to write.
    if (canvas.__swarmScene) return canvas.__swarmScene;
    var make = PRESETS[presetName] || PRESETS.frontline;
    var spec = make();
    var scene = {
      canvas: canvas,
      ctx: canvas.getContext("2d"),
      world: createWorld(spec, ++seedCounter),
      visible: false,
      W: 0,
      H: 0,
      zoom: 1,
    };
    measure(scene);
    canvas.__swarmScene = scene;

    // Open mid-battle: run the simulation forward before the first frame so there
    // is no quiet stretch while the first swarms are still building.
    for (var i = 0; i < spec.warm * 20; i++) scene.world.step(0.05);
    scene.world.impacts.length = 0;
    scene.world.flash = 0;

    scenes.push(scene);

    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        measure(scene);
        paint(scene);
      }).observe(canvas);
    } else {
      window.addEventListener("resize", function () {
        measure(scene);
        paint(scene);
      });
    }

    if (reduce) {
      // One settled frame, with swarms mid-flight but nothing moving.
      paint(scene);
      return scene;
    }

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        scene.visible = entries[0].isIntersecting;
        if (scene.visible && !running) {
          running = true;
          lastTs = 0;
          requestAnimationFrame(frame);
        }
      }, { rootMargin: "120px" }).observe(canvas);
    } else {
      scene.visible = true;
    }
    paint(scene);
    if (!running) {
      running = true;
      requestAnimationFrame(frame);
    }
    return scene;
  }

  /** Attach every canvas carrying data-scene="<preset>". */
  function attachAll(root) {
    var nodes = (root || document).querySelectorAll("canvas[data-scene]");
    for (var i = 0; i < nodes.length; i++) attach(nodes[i], nodes[i].getAttribute("data-scene"));
  }

  window.SwarmScene = { attach: attach, attachAll: attachAll, presets: Object.keys(PRESETS) };

  // Self-start. The landing page includes this file with `defer`, so the DOM is
  // parsed by the time it runs; the readyState check covers a plain include too.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      attachAll();
    });
  } else {
    attachAll();
  }
})();
