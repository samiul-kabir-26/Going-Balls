export const LEVELS = [
  {
    id: 1,
    name: 'Skyway Warmup',
    skyTop: 0x0284c7,
    skyBottom: 0xbae6fd,
    theme: { trackColor: 0xfff7ed, accentColor: 0xf97316 },
    build(b) {
      b.straight({ length: 18, width: 5.2, rails: true, coins: { count: 6, from: 4, to: 15 } })
        .turn({ angleDeg: -45, radius: 9, steps: 6, rails: true, coins: { offset: 0 } })
        .straight({
          length: 16,
          width: 4.8,
          rails: true,
          crates: [{ at: 7, offset: -1 }, { at: 7, offset: 1 }, { at: 12, offset: 0 }],
        })
        .checkpoint()
        .ramp({ length: 10, deltaY: -2.2, width: 4.8, rails: true, coins: { count: 4 } })
        .straight({ length: 16, width: 4.8, boostPads: [{ at: 6 }] })
        .finishRunway();
    },
  },
  {
    id: 2,
    name: 'Sunny Ramps',
    skyTop: 0x0ea5e9,
    skyBottom: 0xe0f2fe,
    theme: { trackColor: 0xfef3c7, accentColor: 0x10b981 },
    build(b) {
      b.straight({ length: 14, width: 4.8, rails: true, coins: { count: 5 } })
        .ramp({ length: 10, deltaY: 2.8, width: 4.6, boostPads: [{ at: 4, speed: 24 }] })
        .gap({ distance: 2.6, coinsArc: true })
        .straight({ length: 14, width: 5.0, crates: [{ at: 5, offset: 0 }] })
        .checkpoint()
        .turn({ angleDeg: 90, radius: 8.5, steps: 8, width: 4.8, coins: { offset: 0 } })
        .straight({
          length: 18,
          width: 4.4,
          coins: { count: 5, offset: 1.2 },
          crates: [{ at: 9, offset: -1.1 }, { at: 13, offset: 1.1 }],
        })
        .finishRunway();
    },
  },
  {
    id: 3,
    name: 'Moving Bridges',
    skyTop: 0x2563eb,
    skyBottom: 0x93c5fd,
    theme: { trackColor: 0xf1f5f9, accentColor: 0x38bdf8 },
    build(b) {
      b.straight({ length: 14, width: 4.8, coins: { count: 4 } })
        .movingPlatform({ length: 6, width: 4.0, moveAxis: 'x', amplitude: 2.8, speed: 1.5 })
        .straight({ length: 12, width: 4.6, coins: { count: 4 } })
        .checkpoint()
        .straight({ length: 14, narrow: true, coins: { count: 6, from: 2, to: 12 } })
        .movingPlatform({ length: 6, width: 4.0, moveAxis: 'y', amplitude: 1.6, speed: 1.7 })
        .straight({ length: 14, width: 4.8, boostPads: [{ at: 5 }] })
        .finishRunway();
    },
  },
  {
    id: 4,
    name: 'Pendulum Alley',
    skyTop: 0xea580c,
    skyBottom: 0xfed7aa,
    theme: { trackColor: 0xfffbeb, accentColor: 0xe11d48 },
    build(b) {
      b.straight({
        length: 22,
        width: 5.0,
        coins: { count: 6 },
        pendulums: [{ at: 10, speed: 2.1, phase: 0 }, { at: 17, speed: 2.1, phase: Math.PI }],
      })
        .checkpoint()
        .turn({ angleDeg: -90, radius: 8.5, steps: 8, width: 4.8, coins: { offset: 0 } })
        .ramp({ length: 12, deltaY: -3.2, width: 4.8, boostPads: [{ at: 5, speed: 27 }] })
        .straight({
          length: 18,
          width: 4.6,
          crates: [{ at: 6, offset: -1.1 }, { at: 6, offset: 1.1 }, { at: 12, offset: 0 }],
          pendulums: [{ at: 14, speed: 2.5 }],
        })
        .finishRunway();
    },
  },
  {
    id: 5,
    name: 'Tightrope Sky',
    skyTop: 0x0f766e,
    skyBottom: 0x99f6e4,
    theme: { trackColor: 0xecfeff, accentColor: 0x14b8a6 },
    build(b) {
      b.straight({ length: 12, width: 4.6, coins: { count: 4 } })
        .straight({ length: 16, narrow: true, coins: { count: 7 } })
        .straight({ length: 10, width: 4.8 })
        .checkpoint()
        .turn({ angleDeg: 65, radius: 8, steps: 7, width: 4.4, coins: { offset: 0 } })
        .turn({ angleDeg: -65, radius: 8, steps: 7, width: 4.4, coins: { offset: 0 } })
        .ramp({ length: 9, deltaY: 2.4, width: 4.4, boostPads: [{ at: 4, speed: 26 }] })
        .gap({ distance: 3.4, coinsArc: true })
        .straight({ length: 12, width: 5.0 })
        .finishRunway();
    },
  },
  {
    id: 6,
    name: 'Sweeper Gauntlet',
    skyTop: 0x7c3aed,
    skyBottom: 0xddd6fe,
    theme: { trackColor: 0xfaf5ff, accentColor: 0xa855f7 },
    build(b) {
      b.straight({
        length: 22,
        width: 5.2,
        coins: { count: 5 },
        sweepers: [{ at: 9, speed: 2.0 }, { at: 17, speed: -2.3 }],
      })
        .checkpoint()
        .straight({
          length: 20,
          width: 4.8,
          pistons: [{ at: 8, speed: 2.2 }, { at: 15, speed: 2.5, phase: Math.PI }],
          coins: { count: 5 },
        })
        .movingPlatform({ length: 6, width: 4.2, moveAxis: 'x', amplitude: 3.4, speed: 1.8 })
        .straight({ length: 14, width: 5.0, boostPads: [{ at: 5 }] })
        .finishRunway();
    },
  },
  {
    id: 7,
    name: 'Seesaw Canyon',
    skyTop: 0xc2410c,
    skyBottom: 0xfde68a,
    theme: { trackColor: 0xfff7ed, accentColor: 0xf59e0b },
    build(b) {
      b.straight({ length: 12, width: 4.6, coins: { count: 4 } })
        .seesaw({ length: 9, width: 4.2 })
        .straight({
          length: 14,
          width: 5.0,
          bumpers: [{ at: 6, offset: -1.1 }, { at: 9, offset: 1.1 }],
        })
        .checkpoint()
        .seesaw({ length: 9.5, width: 4.0 })
        .turn({ angleDeg: -90, radius: 9, steps: 8, width: 4.6, coins: { offset: 0 } })
        .straight({ length: 16, width: 4.8, pins: [{ at: 8, rows: 3 }] })
        .finishRunway();
    },
  },
  {
    id: 8,
    name: 'Neon Nightfall',
    skyTop: 0x090d16,
    skyBottom: 0x1e293b,
    theme: { trackColor: 0x1e293b, accentColor: 0x22d3ee },
    build(b) {
      b.straight({ length: 14, width: 4.6, boostPads: [{ at: 7, speed: 28 }], coins: { count: 5 } })
        .ramp({ length: 14, deltaY: -4.2, width: 4.8, rails: true, coins: { count: 5 } })
        .gap({ distance: 3.8, coinsArc: true })
        .straight({ length: 14, width: 5.2, crates: [{ at: 7, offset: 0 }] })
        .checkpoint()
        .movingPlatform({ length: 6, width: 4.0, moveAxis: 'x', amplitude: 3.5, speed: 2.0 })
        .straight({
          length: 20,
          width: 4.6,
          pendulums: [{ at: 8, speed: 2.6 }, { at: 15, speed: 2.6, phase: 2.1 }],
        })
        .finishRunway();
    },
  },
  {
    id: 9,
    name: 'Pinball Fortress',
    skyTop: 0xbe123c,
    skyBottom: 0xfecdd3,
    theme: { trackColor: 0xfff1f2, accentColor: 0xf43f5e },
    build(b) {
      b.straight({
        length: 20,
        width: 5.4,
        bumpers: [
          { at: 6, offset: -1.3 },
          { at: 10, offset: 1.2 },
          { at: 14, offset: -1.1 },
          { at: 17, offset: 1.3 },
        ],
        coins: { count: 6 },
      })
        .checkpoint()
        .straight({ length: 15, narrow: true, coins: { count: 6 } })
        .straight({
          length: 20,
          width: 5.0,
          sweepers: [{ at: 7, speed: 2.5 }],
          pistons: [{ at: 14, speed: 2.8 }],
        })
        .checkpoint()
        .ramp({ length: 10, deltaY: 2.6, width: 4.8, boostPads: [{ at: 5, speed: 27 }] })
        .gap({ distance: 3.2, coinsArc: true })
        .straight({ length: 12, width: 5.2 })
        .finishRunway();
    },
  },
  {
    id: 10,
    name: 'Grand Finale',
    skyTop: 0x1d4ed8,
    skyBottom: 0xfde047,
    theme: { trackColor: 0xfefce8, accentColor: 0xeab308 },
    build(b) {
      b.straight({ length: 14, width: 4.8, boostPads: [{ at: 7, speed: 27 }], coins: { count: 5 } })
        .seesaw({ length: 9, width: 4.0 })
        .straight({
          length: 18,
          width: 4.8,
          pendulums: [{ at: 7, speed: 2.6 }, { at: 13, speed: 2.8, phase: 2.4 }],
        })
        .checkpoint()
        .turn({ angleDeg: 90, radius: 8.5, steps: 8, width: 4.6, coins: { offset: 0 } })
        .straight({ length: 15, narrow: true, coins: { count: 6 } })
        .movingPlatform({ length: 6, width: 4.0, moveAxis: 'x', amplitude: 3.6, speed: 2.1 })
        .checkpoint()
        .straight({
          length: 22,
          width: 5.2,
          sweepers: [{ at: 6, speed: 2.6 }],
          pistons: [{ at: 12, speed: 2.7 }],
          crates: [{ at: 17, offset: -1.1 }, { at: 17, offset: 1.1 }],
        })
        .ramp({ length: 10, deltaY: -2.4, width: 5.2, boostPads: [{ at: 4, speed: 29 }] })
        .finishRunway();
    },
  },
];
