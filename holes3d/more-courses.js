// 3D dressing for The Short Loop, Copper Mesa, Cloudline Ridge, Blackwater Bend, Coral Cay, Ember Woods and Frostpine,
// and for holes 10 to 18 of every course.
// Each hole gives its name, tip, light and landforms; build() turns them into terrain, trees and rocks that keep
// the green puttable, the tee and water level, and the playing areas clear.
(() => {
  const step = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // climb: yards the hole rises (+) or falls (-) from tee to green · roll: bump height · walls: height of the sides
  // hills: [along, off, radius, height] · trees: [kinds, spacing in yards, minimum offset]
  const LOOKS = {
    'Pine Hollow': { roll: 1.4, walls: 6.5, trees: [['pine', 'pine', 'oak', 'birch'], 7, 29], rocks: 12 },
    'Saltmarsh Links': { roll: 1.9, walls: 4, trees: [['pine', 'oak'], 48, 36], rocks: 5 },
    'The Templates': { roll: 1.1, walls: 3, trees: [['oak', 'oak', 'pine', 'birch'], 9, 31], rocks: 5 },
    'The Short Loop': { roll: 0.8, walls: 2, trees: [['oak', 'birch', 'oak', 'pine'], 9, 30], rocks: 4 },
    'Copper Mesa': { roll: 1.6, walls: 9, trees: [['cactus'], 13, 27], rocks: 46 },
    'Cloudline Ridge': { roll: 1.7, walls: 8, trees: [['pine', 'pine', 'pine', 'birch'], 6.5, 29], rocks: 26 },
    'Blackwater Bend': { roll: 1, walls: 2.5, trees: [['birch', 'oak', 'birch', 'pine'], 8, 30], rocks: 8 },
    'Coral Cay': { roll: 0.9, walls: 1.5, trees: [['palm'], 10, 29], rocks: 10 },
    'Ember Woods': { roll: 1.4, walls: 5, trees: [['oak', 'birch', 'oak', 'birch', 'pine'], 7, 29], rocks: 16 },
    'Frostpine': { roll: 1.3, walls: 6, trees: [['pine'], 7, 29], rocks: 14 },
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
      ['Last Look', 'The longest of the front nine. Short and straight beats long and left.', 'evening', 3, [[70, 42, 26, 5]]],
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
    'Coral Cay': [
      ['Beach Walk', 'A relaxed opener bending gently right. Keep the drive right of the bunker.', 'morning', -2],
      ['Lagoon', 'All carry over the lagoon, about 115 yards. Take one extra club and swing easy.', 'morning', 1],
      ['Castaway', 'Water guards the right side of the landing area. Favor the left all the way.', 'morning', -1],
      ['Two Shells', 'Short enough to be tempting. Lay up at 190, or thread the drive past two bunkers.', 'noon', 2],
      ['Reef Turn', 'Bends right around the reef. The water is left, so a drive down the right side is safe.', 'noon', 0],
      ['Tide Pool', 'Water left, sand right. Take enough club to reach the middle of the green.', 'noon', -3],
      ['Palm Corner', 'A sharp left turn at 225. Hit it to the corner and the green opens up.', 'noon', 3, [[200, -50, 36, 5]]],
      ['Low Bridge', 'An inlet crosses at 405. Lay up short of it, then it is a wedge home.', 'evening', -1],
      ['Sunset Point', 'Water lines the right near the green and a bunker waits left. Aim for the middle.', 'evening', 1],
    ],
    'Ember Woods': [
      ['First Leaf', 'The hole bends right. Start the drive down the right half, away from the bunker.', 'morning', -3],
      ['Cider Creek', 'The creek crosses at 390. Lay up short unless you can carry it easily.', 'morning', -4],
      ['The Stump', 'A bunker sits dead center at 210. Stay short of it or pick a side.', 'morning', 3],
      ['Amber Gate', 'The green sits between two bunkers. Aim for the middle and take enough club.', 'noon', 2, [[130, -46, 30, 6], [130, 46, 30, 6]]],
      ['Long Shadow', 'The longest par 4 here. Two solid shots left of center get you home.', 'noon', 5],
      ['Fox Run', 'A sharp right turn at 210. Position matters more than distance.', 'noon', -5, [[190, 50, 34, 7]]],
      ['Mirror Pond', 'The pond is all left. Aim at the right half of the green.', 'evening', -2],
      ['Bonfire', 'Three steady shots beat the bunkers. The second shot wants to stay left.', 'evening', 6],
      ['Harvest Home', 'Water right of the approach. Favor the left side the whole way in.', 'evening', -3],
    ],
    'Frostpine': [
      ['First Tracks', 'A gentle left bend. Keep the drive left of the bunker.', 'morning', -4],
      ['Snowgate', 'Two bunkers pinch the fairway at 250. Lay back, or be very straight.', 'morning', 3],
      ['Frozen Pond', 'Carry the pond, about 120 yards. Long is fine because there is no sand.', 'morning', 0],
      ['Sleigh Ride', 'Downhill all the way, so drives run out. The second half turns right.', 'noon', -12],
      ['Cabin Corner', 'A left turn at 205. A shorter club off the tee sets up an easy second.', 'noon', 4],
      ['Icicle', 'The green is up the hill with a bunker short right. Take one more club.', 'noon', 6],
      ['Quiet Mile', 'No sand and no water, just length. Swing freely.', 'noon', 2, [[260, -52, 50, 7]]],
      ['Thin Ice', 'A frozen stream crosses 45 yards short of the green. Lay up or clear it with plenty of club.', 'evening', -3],
      ['Lantern Lane', 'The long way home, bending left. Three easy shots avoid all the bunkers.', 'evening', 5],
    ],
  };

  // Holes 10 to 18: name, tip, climb
  const BACK = {
    'Pine Hollow': [
      ['Second Wind', 'Bends left at 235. Keep the drive left of the bunker.', -4],
      ['Owl’s Perch', 'Short but uphill. Stay right off the tee, then take one more club to the raised green.', 6],
      ['Cattail', 'Pond left, bunker short right. The middle of the green is the target.', 0],
      ['Long Timber', 'Bends right through the pines. The sand is all left, so favor the right side.', 3],
      ['Split Rail', 'Straightaway. The bunkers are right off the tee and left at the green.', 2],
      ['Shortcut', 'A sharp left turn at 205. A shorter club to the corner leaves a wedge.', -3],
      ['Kettle Pond', 'Carry the pond, about 115 yards. There is no sand, so long is fine.', -5],
      ['Deep Woods', 'Long, with no sand at all. Two solid shots get you home.', 4],
      ['Hearthside', 'The creek crosses at about 410. Lay up short, then it is a wedge home.', -2],
    ],
    'Saltmarsh Links': [
      ['Dune Gate', 'One bunker right off the tee, another left of the green. Straight beats long.', 2],
      ['Pot Luck', 'Two small bunkers pinch the front. Take enough club to fly past them.', 0],
      ['Tideline', 'Marsh runs down the left. The hole bends right, so favor that side.', 1],
      ['Windward', 'Bends left at 240. The bunker waits on the outside of the turn.', 3],
      ['Crab Pots', 'Short, but bunkers sit in the fairway at 205 and 235. Laying up to 190 is smart.', -1],
      ['Sea Crossing', 'Carry the marsh, about 145 yards. There is no sand, so long is fine.', 0],
      ['The Long Mile', 'Long and straight. Stay right of the bunker and let the ball run.', -4],
      ['Lighthouse', 'Bends right at 225. Aim for the right half of the green, away from the bunker.', 4],
      ['Harbor Home', 'A channel crosses at about 420. Lay up short, then pitch on.', 1],
    ],
    'The Templates': [
      ['Valley', 'An old idea: a high tee over a low fairway. Stay left of the bunker.', -8],
      ['Eden', 'Deep bunkers guard both front corners. Land it past them, but not over the back.', 2],
      ['Bottle', 'The fairway squeezes like a bottle neck around 245. Lay back or be very straight.', 1],
      ['Road', 'Cut the corner on the right as much as you dare. A deep bunker guards the green’s left.', 0],
      ['Hog’s Back', 'Two bunkers flank the fairway at 300. Play straight down the middle.', 3],
      ['Knoll', 'Short, but the green sits up on a knoll. Take one more club for the second shot.', 7],
      ['Sahara', 'A sea of sand covers the front. Take enough club to carry 165.', 0],
      ['Narrows', 'Sand on both sides. Accuracy matters more than distance here.', -2],
      ['Prize Dogleg', 'A big turn right at 265, then a creek at about 390. Plan all three shots.', 2],
    ],
    'The Short Loop': [
      ['Halfway Hut', 'No trouble anywhere. Aim at the flag and swing easy.', 0],
      ['Left Pocket', 'The only bunker is short left. Favor the right side.', 2],
      ['Puddle Jump', 'A little pond to clear, about 60 yards. A smooth wedge does it.', -1],
      ['Twin Traps', 'A bunker on each side. The middle is wide open.', 1],
      ['The Step', 'The green sits up a step. Take a little more club than usual.', 5],
      ['Willow Water', 'Water on the right only. Miss left and you have an easy chip.', -2],
      ['Thimble', 'One tiny bunker sits in front. Fly it all the way to the green.', 0],
      ['Downhill Run', 'Well downhill, so take one less club and let it float.', -6],
      ['Grand Finale', 'The longest of all eighteen. Carry the pond, about 110 yards, and stay left of the sand.', 2],
    ],
    'Copper Mesa': [
      ['Red Gate', 'Bends right at 245. Keep the drive right of the bunker.', -3],
      ['Lizard Rock', 'Sand left and right. Hit the middle and move on.', 4],
      ['Prickly Pair', 'A bunker sits in the left half of the fairway at 210. Favor the right side.', 2],
      ['Caravan', 'The longest hole on the course. Follow the turn left and take three shots.', -5],
      ['Dust Devil', 'Bunker left off the tee and right at the green. Straight is best.', 0],
      ['Rattlesnake', 'A sharp right turn at 215. Play to the corner for a clear look.', 3],
      ['Echo Canyon', 'Long, but it drops a long way. Take at least one less club and favor the left.', -12],
      ['Arroyo', 'Two bunkers pinch the landing area at 235. Be straight or stay short.', 1],
      ['Campfire', 'Bends gently right and climbs home. Stay right and the sand is out of play.', 8],
    ],
    'Cloudline Ridge': [
      ['Timberline', 'Climbs and bends right. Stay right of the bunker and take extra club in.', 8],
      ['Glacier Creek', 'Downhill to a creek at about 400. Lay up, then it is a wedge.', -10],
      ['Cairn', 'A bunker guards the front. Take enough club to clear it.', 4],
      ['Alpenglow', 'Bends left at 245. The bunker catches drives that drift right.', 2],
      ['Goat Path', 'Short and steep. Stay left off the tee and take one more club up to the green.', 10],
      ['Eagle Drop', 'A huge drop to the green. Take at least one less club and enjoy the view.', -14],
      ['Treeline', 'Long, with no sand. Follow the bend right with two solid shots.', -3],
      ['Mirror Tarn', 'Bunker left off the tee, water right at the green. Finish on the left side.', 0],
      ['Summit', 'Bends left and climbs home. Three good shots beat two big ones.', 9],
    ],
    'Blackwater Bend': [
      ['Reed Bank', 'Water down the left, and the hole bends right. Favor the right side.', 0],
      ['Long Cast', 'Carry the lake, about 130 yards. There is no sand, so long is fine.', 1],
      ['Footbridge', 'A creek crosses at 280. Lay back, then hit a full wedge over it.', 2],
      ['Otter Slide', 'A lake lines the right of the landing area. The hole turns left, so favor that side.', -3],
      ['Still Water', 'Water left off the tee, sand right at the green. Start right, finish left.', 2],
      ['Dragonfly', 'Water right, bunker left. Aim for the middle.', -2],
      ['Stepping Stones', 'Bends right at 235, then a creek at about 325. Reach the corner and you can carry it.', 1],
      ['Moonrise', 'Water on the right. A drive down the left is safe and leaves a shorter second.', -1],
      ['Homeward', 'Water crosses at about 410 and waits left of the green. Lay up, then aim right.', 2],
    ],
    'Coral Cay': [
      ['Coconut Row', 'Straight and friendly. The only bunker is left.', 1],
      ['Turquoise', 'Water on the right, and the hole turns left. Favor the left side.', 0],
      ['Pelican', 'Water left, bunker right. Aim for the middle of the green.', -1],
      ['Trade Winds', 'Bends gently right. Stay right of the first bunker and left of the last one.', 2],
      ['Hidden Inlet', 'Short, but an inlet crosses at 255. Lay up to 235 and pitch over it.', -2],
      ['Blue Hole', 'Carry the water, about 135 yards. There is no sand, so take plenty of club.', 2],
      ['Driftwood', 'All the sand is left. Favor the right side the whole way.', -1],
      ['Lookout', 'Bends right at 215 and climbs. Take one more club for the second shot.', 5],
      ['Homeport', 'An inlet crosses at about 400. Lay up, then it is a wedge home.', -2],
    ],
    'Ember Woods': [
      ['Maple Row', 'Straight through the trees. Stay left of the bunker.', -2],
      ['Acorn Pond', 'Carry the pond, about 120 yards. There is no sand, so long is fine.', 0],
      ['Old Mill', 'The sand is all left and the hole bends right. Favor the right side twice.', 3],
      ['Leaf Pile', 'Turns left at 280. Both bunkers are right, so favor the left.', -6],
      ['Squirrel’s Gap', 'A bunker sits in the left half of the fairway at 205. Favor the right side.', 4],
      ['Red Oak', 'Downhill, so take one less club. The bunker is short right.', -7],
      ['Lantern Lake', 'Water on the right, and the hole turns left. Favor the left side.', 1],
      ['Woodsmoke', 'Bends right at 210. A shorter club to the corner leaves an easy second.', 2],
      ['Last Ember', 'A stream crosses at about 405. Lay up short and finish with a wedge.', -3],
    ],
    'Frostpine': [
      ['Fresh Powder', 'Bends right at 230. Keep the drive right of the bunker.', -3],
      ['Snowman', 'A bunker sits in the middle at 215. Lay up short of it or pick a side.', 2],
      ['Mittens', 'A bunker on each side. The middle of the green is wide open.', 1],
      ['Frozen Creek', 'Bends left, then a creek crosses at about 415. Lay up and wedge it on.', -5],
      ['North Wind', 'Long and uphill. Stay left of the bunker and take extra club in.', 7],
      ['Skating Pond', 'The pond is right. Miss left and you are fine.', 0],
      ['Ski Turn', 'A sharp right turn at 215. Play to the corner, then a short iron in.', -4],
      ['Evergreen', 'Bunker left off the tee and right at the green. Straight is best.', 3],
      ['Fireside', 'A downhill finish with all the sand on the left. Favor the right side.', -9],
    ],
  };
  const TIMES = ['morning', 'noon', 'evening'];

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
  for (const [course, holes] of Object.entries(BACK)) holes.forEach(([name, tip, climb], i) => Hole3D.register(course, i + 10, build(course, i + 10, [name, tip, TIMES[i / 3 | 0], climb])));
  for (const [course, holes] of Object.entries(HOLES)) holes.forEach((d, i) => Hole3D.register(course, i + 1, build(course, i + 1, d)));
})();
