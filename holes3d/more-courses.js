// 3D dressing for The Short Loop, Copper Mesa, Cloudline Ridge and Blackwater Bend.
// Each hole gives its name, tip, light and landforms; build() turns them into terrain, trees and rocks that keep
// the green puttable, the tee and water level, and the playing areas clear.
(() => {
  const step = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // climb: yards the hole rises (+) or falls (-) from tee to green · roll: bump height · walls: height of the sides
  // hills: [along, off, radius, height] · trees: [kinds, spacing in yards, minimum offset]
  const LOOKS = {
    'The Short Loop': { roll: 0.8, walls: 2, trees: [['oak', 'birch', 'oak', 'pine'], 9, 30], rocks: 4 },
    'Copper Mesa': { roll: 1.6, walls: 9, trees: [['cactus'], 13, 27], rocks: 46 },
    'Cloudline Ridge': { roll: 1.7, walls: 8, trees: [['pine', 'pine', 'pine', 'birch'], 6.5, 29], rocks: 26 },
    'Blackwater Bend': { roll: 1, walls: 2.5, trees: [['birch', 'oak', 'birch', 'pine'], 8, 30], rocks: 8 },
  };
  const HOLES = {
    'The Short Loop': [
      ['Front Porch', 'A gentle opener. Any club that carries 95 yards will do. Miss right, away from the bunker.', 'morning', 0],
      ['The Birches', 'Slightly downhill, so take a little less club. The bunker waits short and right.', 'morning', -3, [[60, -40, 22, 4]]],
      ['Postage Stamp Hill', 'The green sits up on a rise with no sand at all. Take one extra club.', 'noon', 4],
      ['Duck Pond', 'The pond only guards the right side. Aim at the left half of the green.', 'noon', -1],
      ['Over the Bunker', 'One bunker sits dead center in front. Take enough club to carry it.', 'noon', 1],
      ['The Bowl', 'The ground around the green feeds the ball toward the middle.', 'noon', -2, [[85, -38, 20, 5], [85, 38, 20, 5]]],
      ['Pond Carry', 'It takes about 95 yards to clear the water, so commit to the swing.', 'evening', 0],
      ['Little One', 'The shortest hole here. A smooth chip or wedge is plenty.', 'evening', -4],
      ['Last Look', 'The longest of the loop. Short and straight beats long and left.', 'evening', 3, [[70, 42, 26, 5]]],
    ],
    'Copper Mesa': [
      ['Trailhead', 'Favor the right side off the tee for the shortest way in. The bunker left is deep.', 'morning', 3, [[170, -52, 45, 6]]],
      ['Split Rock', 'A bunker splits the fairway at 215. Lay up short of it or pick a side.', 'morning', -4],
      ['The Shelf', 'The green sits on a shelf well above the tee. Take one more club than the yardage says.', 'noon', 8],
      ['Long Wash', 'Three honest shots win here. Cut the corner only if you can carry the rocks on the right.', 'noon', -6, [[330, 48, 50, 7]]],
      ['Sidewinder', 'The fairway leans right, so start the drive down the left edge.', 'noon', 2, [[230, -50, 60, 8]]],
      ['Canyon Drop', 'A long way down to the green. The ball hangs, so take at least one less club.', 'noon', -13],
      ['Elbow', 'A sharp turn left. A 215-yard drive to the corner leaves a clear look.', 'evening', 4, [[190, -46, 34, 8]]],
      ['Dry Creek', 'The only water on the course crosses at 405. Lay up short unless you can carry it easily.', 'evening', -3],
      ['Sundown', 'Uphill all the way home between two bunkers. Take enough club to reach the middle.', 'evening', 9],
    ],
    'Cloudline Ridge': [
      ['First Light', 'A downhill start that adds yards to every drive. Keep it left of the bunker.', 'morning', -9],
      ['The Notch', 'Hit into a gap in the pines. Short left is the only sand.', 'morning', 3, [[120, -46, 30, 8], [120, 46, 30, 8]]],
      ['Switchback', 'A sharp right turn at 205. Position beats power from the tee.', 'morning', 7],
      ['Long Descent', 'Drops the whole way. A straight drive can run a very long distance.', 'noon', -15],
      ['Headwall', 'The hardest climb here. It plays two clubs longer than the card.', 'noon', 13],
      ['Meltwater', 'Carry the tarn, about 115 yards, to a generous green.', 'noon', -2],
      ['Hanging Valley', 'The fairway leans left toward the bend. Aim up the right side and let it feed down.', 'noon', 4, [[240, 50, 60, 9]]],
      ['Ridge Runner', 'A sweeping left turn. Two solid shots leave a short wedge in.', 'evening', 6],
      ['Basecamp', 'Downhill to a stream just short of the green. Lay up, or take enough club to clear it.', 'evening', -8],
    ],
    'Blackwater Bend': [
      ['Boathouse', 'Water runs down the right. The left side is safe and only a little longer.', 'morning', 1],
      ['Millstream', 'The stream crosses at 395. Lay up short, then it is a wedge to the green.', 'morning', -2],
      ['Island View', 'All carry. It takes about 125 yards to clear the water.', 'morning', 0],
      ['The Bend', 'The fairway follows the lake to the right. Bite off only as much as you can carry.', 'noon', 1],
      ['Narrow Crossing', 'Short, but a creek guards the front of the green. Leave yourself a full wedge.', 'noon', 2],
      ['High Ground', 'The one hole with no water. Swing freely and take the extra club uphill.', 'noon', 7, [[250, -48, 45, 5]]],
      ['Heron', 'The lake waits left. Aim for the right half of the green.', 'noon', -3],
      ['Long Shore', 'A lake lines the right of the landing area. Three easy shots beat two heroic ones.', 'evening', -2],
      ['Last Light', 'Bunker right, water left of the green. Play for the middle and take two putts.', 'evening', 2],
    ],
  };

  function build(course, num, [name, guide, time, climb, hills = []]) {
    const look = LOOKS[course], h = Courses.hole(course, num - 1), L = h.len, s0 = num * 1.7 + course.length;
    let seed = L * 131 + num * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const raw = (a, o) => {
      const ao = Math.abs(o);
      let z = climb * step(20, L - 12, a) + look.roll * (Math.sin(a / 41 + s0) + 0.6 * Math.sin(o / 24 + a / 73 + s0) + 0.35 * Math.sin(a / 19 - o / 27));
      z += look.walls * step(30, 78, ao) * (0.75 + 0.25 * Math.sin(a / 53 + s0 + Math.sign(o)));
      for (const [ha, ho, r, ht] of hills) z += ht * Math.exp(-((a - ha) ** 2 + (o - ho) ** 2) / (2 * (r / 1.6) ** 2));
      return z;
    };
    const zTee = raw(3, 0), zPin = raw(L, 0);
    const wet = h.water.map(([a, o, hl, hw]) => ({ a, o, hl, hw, z: raw(a, Math.abs(o) < 5 ? 0 : o - Math.sign(o) * hw) - 0.6 }));
    const green = (a, o) => 0.18 * Math.sin((a - L) / 9 + s0) + 0.14 * Math.sin(o / 8 - s0);     // soft breaks to read
    const elevation = (a, o) => {
      let z = raw(a, o);
      for (const w of wet) {                                                                    // level the banks around water
        const d = Math.hypot(Math.max(0, Math.abs(a - w.a) - w.hl), Math.max(0, Math.abs(o - w.o) - w.hw));
        z = mix(w.z, z, step(2, 24, d));
      }
      z = mix(zPin + green(a, o), z, step(15, 40, Math.hypot(a - L, o)));
      return mix(zTee, z, step(9, 30, Math.hypot(a - 3, o)));
    };
    const blocked = ['fairway', 'green', 'bunker', 'water', 'tee'];
    const free = (a, o, pad) => a > -19 && a < L + 39 && Math.abs(o) < 69.5 && [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]].every(([x, y]) => !blocked.includes(Courses.lieAt(h, Courses.fromLocal(h, a + x, o + y))));
    const r1 = v => +v.toFixed(1), trees = [], rocks = [], [kinds, gap, min] = look.trees, cactus = kinds[0] === 'cactus';
    const plant = (a, o) => { if (trees.length < 390 && free(a, o, 3)) trees.push([r1(a), r1(o), r1(cactus ? 5 + 5 * rnd() : 11 + rnd() * 13), kinds[rnd() * kinds.length | 0]]); };
    for (const side of [-1, 1]) for (let a = -16; a < L + 36; a += gap * (0.7 + 0.6 * rnd())) {
      if (Math.sin(a / 43 + side * 2 + s0) > 0.86) continue;                                     // gaps with a view
      plant(a, side * (min + 14 + rnd() * 24)); plant(a + gap / 2, side * (min + 20 + rnd() * 19));
      if (rnd() < 0.22) plant(a, side * (min + rnd() * 12));
    }
    for (let o = -38; o <= 38; o += gap) if (Math.abs(o) > 9 || !cactus) plant(L + 25 + rnd() * 12, o + rnd() * 4);
    for (let i = 0; i < look.rocks * 3 && rocks.length < Math.min(58, look.rocks); i++) {
      const a = rnd() * (L + 30), o = (rnd() < 0.5 ? -1 : 1) * (26 + rnd() * 42), size = 0.7 + rnd() ** 2 * (cactus ? 5 : 3);
      if (free(a, o, 3)) rocks.push([r1(a), r1(o), r1(size)]);
    }
    const side = num % 2 ? 1 : -1, path = Array.from({ length: Math.floor((L - 6) / 15) }, (_, i) => [r1(6 + i * 15), r1(side * (27 + 3 * Math.sin(i / 3 + s0)))]);
    return { name, guide, time, elevation, trees, rocks, path: h.water.length || h.bend ? [] : path };
  }
  for (const [course, holes] of Object.entries(HOLES)) holes.forEach((d, i) => Hole3D.register(course, i + 1, build(course, i + 1, d)));
})();
