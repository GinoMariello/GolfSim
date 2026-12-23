// Courses: compact hole specs → geometry, lies, and shot results. Pure, no DOM.
// Units: yards. World: x right, y up the hole from the tee at (0,0).
// Hazards are placed in hole-local coords: `along` the center line, `off` to the right (+) / left (-).
const Courses = (() => {
  // bend: [yards from tee, degrees right(+)/left(-)]  bunkers: [along, off, radius]  water: [along, off, halfLength, halfWidth]
  const COURSES = {
    'Pine Hollow': { fw: 17, holes: [
      { par: 4, len: 380, bend: [230, 15], bunkers: [[240, -20, 8], [370, 14, 6]] },
      { par: 3, len: 165, bunkers: [[150, -15, 6], [160, 15, 6]] },
      { par: 5, len: 510, bend: [260, -20], bunkers: [[270, 22, 9], [490, -14, 6]], water: [[420, 0, 12, 40]] },
      { par: 4, len: 410, bunkers: [[250, 18, 9], [395, -15, 6]] },
      { par: 4, len: 345, bend: [210, -30], bunkers: [[215, 25, 10]] },
      { par: 3, len: 190, water: [[100, 0, 45, 35]], bunkers: [[195, 14, 6]] },
      { par: 5, len: 535, bend: [300, 20], bunkers: [[290, -24, 9], [515, 14, 6]] },
      { par: 4, len: 430, bunkers: [[260, -18, 8], [265, 18, 8]] },
      { par: 4, len: 400, bend: [240, 10], water: [[280, 30, 60, 12]], bunkers: [[385, -15, 7]] },
      // back nine
      { par: 4, len: 390, bend: [235, -12], bunkers: [[245, 20, 8]] },
      { par: 4, len: 350, bunkers: [[220, -20, 7], [336, 14, 6]] },
      { par: 3, len: 175, water: [[120, -36, 40, 13]], bunkers: [[165, 14, 6]] },
      { par: 5, len: 525, bend: [280, 18], bunkers: [[290, -21, 8], [510, -14, 6]] },
      { par: 4, len: 405, bunkers: [[255, 20, 8], [390, -15, 6]] },
      { par: 4, len: 335, bend: [205, -26], bunkers: [[210, 21, 8]] },
      { par: 3, len: 155, water: [[88, 0, 26, 36]] },
      { par: 4, len: 425, bend: [250, 10] },
      { par: 5, len: 515, bend: [270, -15], water: [[420, 0, 12, 40]], bunkers: [[502, 15, 6]] },
    ] },
    'Saltmarsh Links': { fw: 22, style: 'links', holes: [
      { par: 4, len: 360, bunkers: [[220, -14, 6], [230, 12, 6]] },
      { par: 5, len: 500, bend: [280, -15], water: [[150, 32, 120, 10]] },
      { par: 3, len: 145, bunkers: [[135, -13, 5], [140, 13, 5], [152, 0, 5]] },
      { par: 4, len: 420, bend: [250, 25], water: [[250, -35, 80, 15]] },
      { par: 4, len: 315, bunkers: [[200, 0, 8], [240, -15, 7], [300, 13, 6]] },
      { par: 3, len: 205, water: [[110, 0, 50, 40]] },
      { par: 4, len: 445, bunkers: [[270, 16, 9]] },
      { par: 5, len: 545, bend: [320, -20], water: [[460, 0, 12, 45]] },
      { par: 4, len: 390, bend: [230, -15], bunkers: [[235, 20, 8], [375, -14, 6], [378, 14, 6]] },
      // back nine
      { par: 4, len: 385, bunkers: [[235, 26, 7], [370, -14, 5]] },
      { par: 3, len: 165, bunkers: [[152, -12, 5], [155, 12, 5]] },
      { par: 5, len: 530, bend: [285, 15], water: [[290, -42, 90, 12]] },
      { par: 4, len: 400, bend: [240, -18], bunkers: [[250, 27, 8]] },
      { par: 4, len: 330, bunkers: [[205, -8, 6], [235, 9, 6], [318, 14, 5]] },
      { par: 3, len: 195, water: [[105, 0, 40, 40]] },
      { par: 4, len: 440, bunkers: [[265, -27, 8]] },
      { par: 4, len: 370, bend: [225, 20], bunkers: [[356, -14, 6]] },
      { par: 5, len: 520, bend: [280, -12], water: [[430, 0, 12, 45]], bunkers: [[506, 14, 6]] },
    ] },
    // Classic template holes: century-old design ideas architects reuse everywhere (no single real course copied).
    'The Templates': { fw: 20, holes: [
      { par: 4, len: 370, template: 'Leven', bend: [220, -10], bunkers: [[205, -22, 12], [350, -14, 6]] },
      { par: 3, len: 190, template: 'Redan', bunkers: [[176, -13, 7], [207, 11, 5]] },
      { par: 4, len: 400, template: 'Cape', bend: [200, 30], water: [[180, 30, 50, 20]], bunkers: [[385, -15, 6]] },
      { par: 5, len: 560, template: 'Long', bend: [300, 10], bunkers: [[330, 0, 10], [440, -18, 7], [545, 14, 6]] },
      { par: 3, len: 135, template: 'Short', bunkers: [[121, -11, 5], [123, 11, 5], [147, -9, 4], [147, 9, 4]] },
      { par: 4, len: 410, template: 'Alps', bunkers: [[372, 0, 7], [250, 19, 8]] },
      { par: 4, len: 360, template: 'Punchbowl', bunkers: [[230, 18, 8], [215, -20, 7]] },
      { par: 3, len: 215, template: 'Biarritz', bunkers: [[205, -16, 5], [205, 16, 5]] },
      { par: 5, len: 520, template: 'Double Plateau', bend: [270, -15], bunkers: [[280, 22, 9], [505, -15, 6], [505, 15, 6]] },
      // back nine
      { par: 4, len: 375, bunkers: [[240, 23, 8]] },
      { par: 3, len: 170, bunkers: [[158, -12, 6], [160, 12, 6], [185, -7, 4]] },
      { par: 4, len: 395, bunkers: [[235, -18, 8], [255, 18, 8]] },
      { par: 4, len: 430, bend: [240, 22], bunkers: [[418, -13, 6]] },
      { par: 5, len: 540, bunkers: [[300, -24, 8], [300, 24, 8], [525, 14, 6]] },
      { par: 4, len: 320, bunkers: [[306, -14, 6]] },
      { par: 3, len: 180, bunkers: [[150, 0, 10], [158, -15, 6]] },
      { par: 4, len: 365, bunkers: [[215, -23, 7], [240, 23, 7], [350, 14, 6]] },
      { par: 5, len: 510, bend: [265, 28], water: [[400, 0, 12, 42]], bunkers: [[270, -24, 9], [495, -14, 6]] },
    ] },
    // pack: these courses' 3D dressing lives together in holes3d/<pack>.js
    'The Short Loop': { fw: 17, pack: 'more-courses', holes: [
      { par: 3, len: 95, bunkers: [[88, -16, 5]] },
      { par: 3, len: 120, bunkers: [[112, 15, 5]] },
      { par: 3, len: 75 },
      { par: 3, len: 140, water: [[118, 34, 24, 13]] },
      { par: 3, len: 105, bunkers: [[91, 0, 5]] },
      { par: 3, len: 85, bunkers: [[86, -16, 5], [82, 15, 4]] },
      { par: 3, len: 130, water: [[72, 0, 18, 38]] },
      { par: 3, len: 65, bunkers: [[66, 16, 4]] },
      { par: 3, len: 150, bunkers: [[138, -14, 6], [152, 16, 5]] },
      // back nine
      { par: 3, len: 100 },
      { par: 3, len: 125, bunkers: [[113, -15, 5]] },
      { par: 3, len: 80, water: [[50, 0, 12, 30]] },
      { par: 3, len: 145, bunkers: [[135, 16, 5], [148, -16, 5]] },
      { par: 3, len: 90 },
      { par: 3, len: 110, water: [[100, 34, 22, 13]] },
      { par: 3, len: 70, bunkers: [[56, 0, 4]] },
      { par: 3, len: 135 },
      { par: 3, len: 160, water: [[92, 0, 20, 38]], bunkers: [[163, 16, 5]] },
    ] },
    'Copper Mesa': { fw: 21, style: 'desert', pack: 'more-courses', holes: [
      { par: 4, len: 375, bend: [225, 12], bunkers: [[235, -22, 8], [360, 15, 6]] },
      { par: 4, len: 330, bunkers: [[215, 0, 7], [316, -14, 6]] },
      { par: 3, len: 170, bunkers: [[156, 10, 6], [172, -16, 5]] },
      { par: 5, len: 530, bend: [280, 25], bunkers: [[265, -24, 9], [420, 20, 7], [515, -15, 6]] },
      { par: 4, len: 415, bend: [250, -12], bunkers: [[255, 23, 8]] },
      { par: 3, len: 200, bunkers: [[190, -15, 7], [204, 15, 5]] },
      { par: 4, len: 390, bend: [215, -28], bunkers: [[220, 26, 9], [376, 14, 6]] },
      { par: 5, len: 505, bend: [270, -10], water: [[405, 0, 13, 42]], bunkers: [[490, 15, 6]] },
      { par: 4, len: 425, bunkers: [[265, 20, 8], [410, -15, 6], [412, 15, 6]] },
      // back nine
      { par: 4, len: 400, bend: [245, 16], bunkers: [[255, -25, 8]] },
      { par: 3, len: 155, bunkers: [[145, -14, 6], [158, 16, 5]] },
      { par: 4, len: 345, bunkers: [[210, -10, 7], [330, 14, 6]] },
      { par: 5, len: 545, bend: [290, -20], bunkers: [[300, 25, 9], [530, 14, 6]] },
      { par: 4, len: 420, bunkers: [[260, -25, 8], [405, 15, 6]] },
      { par: 4, len: 365, bend: [215, 24], bunkers: [[222, -25, 8]] },
      { par: 3, len: 210, bunkers: [[196, 14, 6]] },
      { par: 4, len: 380, bunkers: [[235, 25, 8], [240, -25, 8]] },
      { par: 5, len: 515, bend: [275, 12], bunkers: [[285, -25, 9], [500, -15, 6]] },
    ] },
    'Cloudline Ridge': { fw: 18, style: 'alpine', pack: 'more-courses', holes: [
      { par: 4, len: 395, bend: [235, -14], bunkers: [[245, 21, 8]] },
      { par: 3, len: 180, bunkers: [[168, -14, 6]] },
      { par: 4, len: 355, bend: [205, 26], bunkers: [[212, -22, 8], [342, -13, 5]] },
      { par: 5, len: 540, bend: [290, 14], bunkers: [[300, -21, 8], [525, 14, 6]] },
      { par: 4, len: 425, bunkers: [[255, -19, 7]] },
      { par: 3, len: 155, water: [[88, 0, 22, 40]], bunkers: [[160, 15, 5]] },
      { par: 4, len: 405, bend: [240, -20], bunkers: [[250, 22, 8], [392, 14, 6]] },
      { par: 5, len: 515, bend: [275, -22], bunkers: [[285, 23, 9], [500, -15, 6]] },
      { par: 4, len: 380, bend: [225, 8], water: [[325, 0, 11, 40]] },
      // back nine
      { par: 4, len: 375, bend: [220, 12], bunkers: [[230, -22, 8]] },
      { par: 5, len: 520, water: [[410, 0, 12, 40]], bunkers: [[505, 15, 6]] },
      { par: 3, len: 165, bunkers: [[148, 0, 6]] },
      { par: 4, len: 410, bend: [245, -16], bunkers: [[255, 22, 8]] },
      { par: 4, len: 340, bunkers: [[215, 22, 7], [326, -14, 6]] },
      { par: 3, len: 195 },
      { par: 4, len: 430, bend: [255, 14] },
      { par: 4, len: 385, water: [[345, 35, 38, 11]], bunkers: [[235, -22, 8]] },
      { par: 5, len: 535, bend: [285, -18], bunkers: [[295, 23, 9], [520, -14, 6]] },
    ] },
    'Blackwater Bend': { fw: 19, pack: 'more-courses', holes: [
      { par: 4, len: 365, bend: [220, -12], water: [[255, 38, 70, 13]] },
      { par: 5, len: 495, bend: [265, 18], water: [[395, 0, 12, 42]], bunkers: [[270, -23, 8]] },
      { par: 3, len: 160, water: [[90, 0, 32, 38]], bunkers: [[162, -16, 5]] },
      { par: 4, len: 400, bend: [240, 22], water: [[225, 42, 60, 15]], bunkers: [[388, -15, 6]] },
      { par: 4, len: 340, water: [[285, 0, 10, 40]], bunkers: [[225, 21, 7]] },
      { par: 4, len: 435, bend: [260, -8], bunkers: [[270, 21, 8], [420, 15, 6]] },
      { par: 3, len: 185, water: [[150, -36, 45, 14]], bunkers: [[188, 16, 5]] },
      { par: 5, len: 525, bend: [285, -24], water: [[290, 41, 75, 14]], bunkers: [[510, -15, 6]] },
      { par: 4, len: 385, bend: [230, 15], water: [[340, -36, 40, 13]], bunkers: [[372, 15, 6]] },
      // back nine
      { par: 4, len: 380, bend: [225, 14], water: [[255, -41, 65, 14]] },
      { par: 3, len: 170, water: [[95, 0, 34, 38]] },
      { par: 4, len: 350, water: [[290, 0, 10, 40]], bunkers: [[215, -22, 7]] },
      { par: 5, len: 510, bend: [275, -16], water: [[285, 41, 75, 14]], bunkers: [[495, -15, 6]] },
      { par: 4, len: 415, water: [[245, -41, 60, 14]], bunkers: [[400, 15, 6]] },
      { par: 3, len: 150, water: [[135, 36, 40, 13]], bunkers: [[152, -16, 5]] },
      { par: 4, len: 395, bend: [235, 20], water: [[335, 0, 11, 41]] },
      { par: 4, len: 360, bend: [220, -12], water: [[250, 40, 55, 13]] },
      { par: 5, len: 530, bend: [285, 10], water: [[420, 0, 12, 42], [500, -38, 40, 13]] },
    ] },
    'Coral Cay': { fw: 21, style: 'tropical', pack: 'more-courses', holes: [
      { par: 4, len: 350, bend: [215, 10], bunkers: [[225, -21, 8]] },
      { par: 3, len: 150, water: [[85, 0, 28, 40]], bunkers: [[153, 15, 5]] },
      { par: 5, len: 500, bend: [265, -18], water: [[280, 41, 70, 14]], bunkers: [[485, -15, 6]] },
      { par: 4, len: 310, bunkers: [[205, -10, 6], [225, 10, 6], [296, 14, 6]] },
      { par: 4, len: 405, bend: [240, 20], water: [[235, -41, 65, 14]] },
      { par: 3, len: 190, water: [[172, -36, 40, 14]], bunkers: [[190, 16, 5]] },
      { par: 4, len: 380, bend: [225, -25], bunkers: [[230, 24, 9], [366, 14, 6]] },
      { par: 5, len: 520, bend: [280, 15], water: [[415, 0, 12, 42]], bunkers: [[290, -23, 8]] },
      { par: 4, len: 395, water: [[345, 38, 45, 13]], bunkers: [[381, -15, 6]] },
      // back nine
      { par: 4, len: 370, bunkers: [[230, -25, 8]] },
      { par: 4, len: 390, bend: [235, -16], water: [[240, 42, 65, 14]] },
      { par: 3, len: 140, water: [[122, -36, 35, 14]], bunkers: [[143, 16, 5]] },
      { par: 5, len: 515, bend: [275, 12], bunkers: [[285, -25, 8], [500, 14, 6]] },
      { par: 4, len: 325, water: [[265, 0, 10, 42]] },
      { par: 3, len: 180, water: [[100, 0, 35, 40]] },
      { par: 4, len: 415, bend: [245, 10], bunkers: [[255, -25, 8], [400, -15, 6]] },
      { par: 4, len: 355, bend: [215, 22], bunkers: [[222, -25, 8]] },
      { par: 5, len: 505, bend: [270, -10], water: [[410, 0, 12, 42]], bunkers: [[490, 15, 6]] },
    ] },
    'Ember Woods': { fw: 19, style: 'autumn', pack: 'more-courses', holes: [
      { par: 4, len: 385, bend: [230, 14], bunkers: [[240, -21, 8]] },
      { par: 5, len: 510, bend: [270, -16], water: [[400, 0, 12, 42]], bunkers: [[495, 14, 6]] },
      { par: 4, len: 325, bunkers: [[210, 0, 7], [311, -14, 6]] },
      { par: 3, len: 175, bunkers: [[163, -13, 6], [178, 16, 5]] },
      { par: 4, len: 430, bend: [255, -10], bunkers: [[262, 21, 8]] },
      { par: 4, len: 360, bend: [210, 27], bunkers: [[215, -24, 9]] },
      { par: 3, len: 145, water: [[126, -36, 30, 14]], bunkers: [[148, 16, 5]] },
      { par: 5, len: 530, bend: [285, 20], bunkers: [[295, -23, 9], [430, 19, 7], [515, -15, 6]] },
      { par: 4, len: 405, bend: [240, -12], water: [[350, 38, 40, 13]] },
      // back nine
      { par: 4, len: 375, bunkers: [[235, 22, 8]] },
      { par: 3, len: 160, water: [[92, 0, 26, 38]] },
      { par: 4, len: 420, bend: [250, 14], bunkers: [[260, -23, 8], [405, -14, 6]] },
      { par: 5, len: 525, bend: [280, -20], bunkers: [[290, 24, 9], [510, 14, 6]] },
      { par: 4, len: 330, bunkers: [[205, -9, 6], [316, 14, 6]] },
      { par: 3, len: 190, bunkers: [[177, 14, 6]] },
      { par: 4, len: 400, bend: [240, -18], water: [[245, 41, 60, 14]] },
      { par: 4, len: 350, bend: [210, 20], bunkers: [[217, -23, 8]] },
      { par: 5, len: 520, water: [[415, 0, 12, 42]], bunkers: [[505, -15, 6]] },
    ] },
    'Frostpine': { fw: 20, style: 'winter', pack: 'more-courses', holes: [
      { par: 4, len: 370, bend: [220, -10], bunkers: [[230, 21, 8]] },
      { par: 4, len: 400, bunkers: [[250, -19, 8], [255, 19, 8]] },
      { par: 3, len: 160, water: [[95, 0, 25, 38]] },
      { par: 5, len: 515, bend: [275, 20], bunkers: [[285, -23, 9], [500, 14, 6]] },
      { par: 4, len: 345, bend: [205, -24], bunkers: [[331, -14, 6]] },
      { par: 3, len: 185, bunkers: [[171, 12, 6], [188, -16, 5]] },
      { par: 4, len: 420, bend: [250, 10] },
      { par: 4, len: 375, water: [[318, 0, 11, 40]], bunkers: [[362, 15, 6]] },
      { par: 5, len: 535, bend: [295, -16], bunkers: [[305, 23, 9], [440, -19, 7], [520, 15, 6]] },
      // back nine
      { par: 4, len: 380, bend: [230, 12], bunkers: [[240, -24, 8]] },
      { par: 4, len: 345, bunkers: [[215, 0, 7]] },
      { par: 3, len: 170, bunkers: [[158, -14, 6], [173, 16, 5]] },
      { par: 5, len: 530, bend: [285, -16], water: [[425, 0, 12, 42]] },
      { par: 4, len: 410, bunkers: [[255, 24, 8]] },
      { par: 3, len: 150, water: [[132, 36, 35, 14]] },
      { par: 4, len: 360, bend: [215, 22], bunkers: [[222, -24, 8]] },
      { par: 4, len: 395, bunkers: [[245, -24, 8], [380, 14, 6]] },
      { par: 5, len: 510, bend: [270, 14], bunkers: [[280, -24, 9], [495, -14, 6]] },
    ] },
  };
  // The driving range: one wide field with target greens. Kept out of COURSES because it isn't a course to score.
  // targets: [yards, degrees right(+)/left(-) of straight, green radius]
  const RANGE = 'Driving Range';
  const FIELD = { par: 4, len: 330, targets: [[50, -9, 7], [100, 7, 9], [150, -6, 10], [200, 5, 11], [250, -3, 13]] };
  const targetSpot = ([yd, deg]) => [yd * Math.sin(deg * Math.PI / 180), yd * Math.cos(deg * Math.PI / 180)];
  const GREEN_R = 13, ROUGH = 45, OB = 70, CUT = 2.5, CUP = 0.06;   // CUP: 4.25-inch hole radius in yards
  // Next shot's ball speed multiplier by lie. ponytail: flat factors; real sims vary spin and launch too.
  const LIE_SPEED = { tee: 1, fairway: 1, cut: 0.97, green: 1, rough: 0.88, bunker: 0.75, trees: 0.55 };

  function hole(courseName, i) {
    const c = courseName === RANGE ? { fw: 48, holes: [FIELD] } : COURSES[courseName], s = c.holes[i];
    const line = [[0, 0]];
    if (s.bend) {
      const [at, deg] = s.bend, r = deg * Math.PI / 180;
      line.push([0, at], [Math.sin(r) * (s.len - at), at + Math.cos(r) * (s.len - at)]);
    } else line.push([0, s.len]);
    return { ...s, num: i + 1, fw: c.fw, style: c.style || 'parkland', seed: s.len * 31 + (i + 1) * 7 + s.par,
      line, pin: line[line.length - 1], bunkers: s.bunkers || [], water: s.water || [] };
  }

  // Organic shapes, deterministic per hole. Each returns a radius / half-width at an angle or distance.
  const fwEdge = (h, along, side) => {                          // fairway half-width on one side (-1 left, +1 right)
    const s = h.seed + (side > 0 ? 17 : 0);
    return h.fw * (0.86 + 0.08 * Math.sin(along / 37 + s) + 0.06 * Math.sin(along / 13 + s * 1.7));
  };
  const greenR = (h, th) => GREEN_R * (0.9 + 0.08 * Math.sin(2 * th + h.seed) + 0.05 * Math.sin(3 * th + 2 * h.seed));
  const bunkerR = (h, b, th) => b[2] * (0.92 + 0.12 * Math.sin(3 * th + b[0] + h.seed) + 0.06 * Math.sin(5 * th + 2 * b[1]));

  // How deep inside the nearest bunker a local point is: < 1 inside (0 = center), used for lie and the sand dish.
  function bunkerQ(h, along, off) {
    let q = Infinity;
    for (const b of h.bunkers) {
      const da = along - b[0], dO = off - b[1];
      q = Math.min(q, Math.hypot(da, dO) / bunkerR(h, b, Math.atan2(dO, da)));
    }
    return q;
  }

  // Natural shorelines inside each hazard's box. Wide-across ones are winding creeks, the rest are rounded ponds.
  const creek = w => w[3] > 2.2 * w[2];
  const creekAt = (h, w, v) => { const o = v * w[3], s = h.seed + w[0]; return { mid: w[0] + w[2] * 0.3 * Math.sin(o / 10 + s), half: w[2] * (0.64 + 0.06 * Math.sin(o / 6 + 2 * s)) * Math.sqrt(Math.max(0, 1 - v ** 8)) }; };
  const pondR = (h, w, th) => 0.94 + 0.04 * Math.sin(3 * th + h.seed + w[0]) + 0.02 * Math.sin(5 * th + w[1]);
  // < 1 inside the water (0 = middle)
  function waterQ(h, w, along, off) {
    const u = (along - w[0]) / w[2], v = (off - w[1]) / w[3];
    if (Math.abs(u) >= 1 || Math.abs(v) >= 1) return Infinity;
    if (creek(w)) { const c = creekAt(h, w, v); return c.half ? Math.abs(along - c.mid) / c.half : Infinity; }
    return (Math.abs(u) ** 2.8 + Math.abs(v) ** 2.8) ** (1 / 2.8) / pondR(h, w, Math.atan2(v, u));
  }
  function waterOutline(h, w) {
    const pts = [];
    if (creek(w)) for (const side of [-1, 1]) for (let i = 0; i <= 40; i++) { const v = side * (i / 20 - 1), c = creekAt(h, w, v); pts.push(fromLocal(h, c.mid + side * c.half, w[1] + v * w[3])); }
    else for (let i = 0; i < 56; i++) {
      const th = i / 56 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), r = pondR(h, w, th) / (Math.abs(c) ** 2.8 + Math.abs(s) ** 2.8) ** (1 / 2.8);
      pts.push(fromLocal(h, w[0] + c * r * w[2], w[1] + s * r * w[3]));
    }
    return pts;
  }

  function toLocal(h, p) {
    let best = null, acc = 0;
    for (let i = 0; i < h.line.length - 1; i++) {
      const a = h.line[i], b = h.line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      const t = Math.max(i ? 0 : -1e9, Math.min(i === h.line.length - 2 ? 1e9 : L, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
      const q = [a[0] + dx / L * t, a[1] + dy / L * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      const off = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L; // + = right of travel
      if (!best || d < best.d) best = { d, along: acc + t, off };
      acc += L;
    }
    return best;
  }

  function fromLocal(h, along, off) {
    let acc = 0;
    for (let i = 0; i < h.line.length - 1; i++) {
      const a = h.line[i], b = h.line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (along <= acc + L || i === h.line.length - 2) {
        const t = along - acc, ux = dx / L, uy = dy / L;
        return [a[0] + ux * t + uy * off, a[1] + uy * t - ux * off];
      }
      acc += L;
    }
  }

  function lieAt(h, p) {
    if (h.targets) {
      if (h.targets.some(t => dist(p, targetSpot(t)) < t[2])) return 'green';
      if (h.targets.some(t => dist(p, targetSpot(t)) < t[2] + CUT)) return 'cut';
      if (Math.abs(p[0]) < 14 && Math.abs(p[1]) < 5) return 'tee';
      return Math.abs(p[0]) < h.fw && p[1] > 0 ? 'fairway' : Math.abs(p[0]) < 62 ? 'rough' : 'trees';
    }
    const dx = p[0] - h.pin[0], dy = p[1] - h.pin[1], dp = Math.hypot(dx, dy), gr = greenR(h, Math.atan2(dy, dx));
    const { along, off } = toLocal(h, p);
    if (bunkerQ(h, along, off) < 1) return 'bunker';                                  // greenside bunkers bite into the green
    if (dp <= gr) return 'green';
    if (Math.abs(off) > OB || along > h.len + 45 || along < -25) return 'ob';
    for (const w of h.water) if (waterQ(h, w, along, off) < 1) return 'water';
    if (dp <= gr + CUT) return 'cut';                                                 // collar around the green
    if (along < 8 && Math.abs(off) < 6) return 'tee';
    if (Math.abs(off) > ROUGH || along > h.len + 35) return 'trees';
    if (h.par > 3 && along > 150 && along < h.len - GREEN_R) {
      const e = fwEdge(h, along, Math.sign(off) || 1);
      if (Math.abs(off) < e) return 'fairway';
      if (Math.abs(off) < e + CUT) return 'cut';                                      // first cut of rough
    }
    return 'rough';
  }

  // Outlines (world polygons) for drawing.
  function outlines(h) {
    const ring = (f, n = 40) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2));
    const green = ring(th => { const r = greenR(h, th); return [h.pin[0] + Math.cos(th) * r, h.pin[1] + Math.sin(th) * r]; });
    const bunkers = h.bunkers.map(b => ring(th => fromLocal(h, b[0] + Math.cos(th) * bunkerR(h, b, th), b[1] + Math.sin(th) * bunkerR(h, b, th))));
    let fairway = [];
    if (h.par > 3) {
      const L = [], R = [];
      for (let a = 150; a <= h.len - GREEN_R; a += 5) { L.push(fromLocal(h, a, -fwEdge(h, a, -1))); R.push(fromLocal(h, a, fwEdge(h, a, 1))); }
      fairway = L.concat(R.reverse());
    }
    return { green, bunkers, fairway };
  }

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // A fresh hole: ball on the tee.
  function start(courseName, i, ground) {
    return { course: courseName, h: hole(courseName, i), ball: [0, 0], lie: 'tee', strokes: 0, shots: [], done: false, ground: ground || (() => 0) };
  }

  // Terrain in the shot's own frame (x right of aim, y along aim), relative to the ball's height — what Sim.fly takes.
  function shotGround(st, aimDeg) {
    const r = aimDeg * Math.PI / 180, b = st.ball, z0 = st.ground(...b);
    return (x, y) => st.ground(b[0] + x * Math.cos(r) + y * Math.sin(r), b[1] - x * Math.sin(r) + y * Math.cos(r)) - z0;
  }

  // Plays-like distance: each yard of rise adds about a yard, each yard of drop takes one off.
  const elevationTo = (st, p) => st.ground(...p) - st.ground(...st.ball);

  // Rolling on the real terrain. Grass slows the ball; slopes pull it downhill and kick it sideways off humps.
  // ponytail: point-mass rolling with per-lie deceleration. Green 0.6 yd/s² ≈ stimp 10.
  const DECEL = { tee: 1.6, fairway: 1.6, cut: 2.4, green: 0.6, rough: 4.5, trees: 7, bunker: Infinity, water: Infinity, ob: 7 }; // yd/s²
  const KEEP = { tee: 1, fairway: 1, cut: 0.8, green: 0.45, rough: 0.55, trees: 0.3, bunker: 0, water: 0, ob: 0.3 };            // landing speed kept
  const G = 10.73 * 5 / 7;                                                                                     // rolling-ball gravity, yd/s²
  function rollFrom(st, start, dirDeg, speed) {
    const h = st.h, path = [start.slice()];
    if (!speed) return { rest: start, path, holed: false };
    const r = dirDeg * Math.PI / 180, e = 0.3;
    let v = [Math.sin(r) * speed, Math.cos(r) * speed], p = start.slice(), holed = false, rec = 0;
    for (let t = 0; t < 30;) {
      const lie = lieAt(h, p);
      if (lie === 'bunker' || lie === 'water') break;
      const gx = (st.ground(p[0] + e, p[1]) - st.ground(p[0] - e, p[1])) / (2 * e);
      const gy = (st.ground(p[0], p[1] + e) - st.ground(p[0], p[1] - e)) / (2 * e);
      const sp = Math.hypot(...v), slopeA = G * Math.hypot(gx, gy), dec = DECEL[lie];
      if (sp < 0.05 && slopeA < dec) break;                                             // at rest and the slope can't move it
      const dt = Math.min(0.05, 0.02 / Math.max(sp, 0.1));                              // small steps so the ball can't skip the cup
      const fr = sp > 1e-6 ? [v[0] / sp, v[1] / sp] : [0, 0];
      v = [v[0] + (-G * gx - dec * fr[0]) * dt, v[1] + (-G * gy - dec * fr[1]) * dt];
      if (sp > 1e-6 && v[0] * fr[0] + v[1] * fr[1] < 0 && slopeA < dec) break;           // friction stopped it this step
      const q = [p[0] + v[0] * dt, p[1] + v[1] * dt];
      // into the cup: passes over it slowly enough (≈ 1.6 m/s max capture speed)
      const sx = q[0] - p[0], sy = q[1] - p[1], L2 = sx * sx + sy * sy || 1e-12;
      const u = Math.max(0, Math.min(1, ((h.pin[0] - p[0]) * sx + (h.pin[1] - p[1]) * sy) / L2));
      if (Math.hypot(p[0] + sx * u - h.pin[0], p[1] + sy * u - h.pin[1]) < CUP && Math.hypot(...v) < 1.75) { p = h.pin.slice(); holed = true; break; }
      p = q; t += dt;
      if (t - rec >= 0.05) { path.push(p.slice()); rec = t; }
    }
    path.push(p.slice());
    return { rest: p, path, holed };
  }
  // Bounces after touchdown.
  // Hop height: vertical restitution falls with impact speed (Penner's turf fit), scaled by how firm the surface is.
  // How far it runs: calibrated so the total bounce + roll on flat fairway matches a USGA field test
  // (Philadelphia Cricket Club, bentgrass fairway): feet ≈ 314 − 5.82·angle° + 0.28·speed(ft/s) − 0.22·spin(rev/s) − 13.4·hole,
  // i.e. ~2 yd less per degree of landing angle. Greens, first cut and rough are scaled down from that.
  const G0 = 10.73, DT = 0.01;
  const FIRM = { tee: 2.5, fairway: 2.5, cut: 2.1, green: 1.45, rough: 1.25, trees: 1.0, ob: 1.0 };            // restitution multiplier
  const RUN = { tee: 0.75, fairway: 0.75, cut: 0.5, green: 0.33, rough: 0.2, trees: 0.12, ob: 0.12 };          // share of the USGA run
  const AFTER = { tee: 0.8, fairway: 0.8, cut: 0.7, green: 0.75, rough: 0.5, trees: 0.4, ob: 0.4 };             // speed kept on later hops
  function targetRun(lie, v, spin) {
    const vh = Math.hypot(v[0], v[1]), ang = Math.atan2(-v[2], vh) * 180 / Math.PI, fps = Math.hypot(...v) * 3;
    const ft = 307.3 - 5.82 * ang + 0.28 * fps - 0.22 * spin / 60;                       // hole term averaged (−6.7 ft)
    return Math.max(0.2, ft / 3) * (RUN[lie] ?? 0.2);
  }
  function restitution(lie, vn) {                                                         // vn: impact speed into the ground, yd/s
    const m = vn * 0.9144, e = 0.51 - 0.0375 * m + 0.000903 * m * m;
    return Math.min(0.55, Math.max(0.08, m < 20 ? e : 0.12) * (FIRM[lie] ?? 1));
  }
  function bounceFrom(st, start, v, spin, firstKeep) {
    const h = st.h, path = [];
    let p = [start[0], start[1], st.ground(...start)], vel = v.slice(), t = 0, rec = 0;
    for (let hop = 0; hop < 8; hop++) {
      const lie = lieAt(h, p);
      if (lie === 'bunker' || lie === 'water') return { pos: [p[0], p[1]], vh: [0, 0], path };   // plugs in sand / splashes
      const e = 0.3, gx = (st.ground(p[0] + e, p[1]) - st.ground(p[0] - e, p[1])) / (2 * e), gy = (st.ground(p[0], p[1] + e) - st.ground(p[0], p[1] - e)) / (2 * e);
      const nl = Math.hypot(gx, gy, 1), n = [-gx / nl, -gy / nl, 1 / nl];                     // ground normal (slopes kick the ball)
      const vn = vel[0] * n[0] + vel[1] * n[1] + vel[2] * n[2], vt = [vel[0] - n[0] * vn, vel[1] - n[1] * vn, vel[2] - n[2] * vn];
      const rest = restitution(lie, -vn), keep = hop === 0 ? firstKeep : AFTER[lie] ?? 0.5;
      vel = [vt[0] * keep - n[0] * vn * rest, vt[1] * keep - n[1] * vn * rest, vt[2] * keep - n[2] * vn * rest];
      if (vel[0] * n[0] + vel[1] * n[1] + vel[2] * n[2] < 1.2) break;                         // too little bounce left: rolls from here
      do {
        vel[2] -= G0 * DT; p = [p[0] + vel[0] * DT, p[1] + vel[1] * DT, p[2] + vel[2] * DT]; t += DT;
        if (t - rec >= 0.05) { path.push(p.slice()); rec = t; }
      } while (p[2] > st.ground(p[0], p[1]) && t < 20);
      p[2] = st.ground(p[0], p[1]); path.push(p.slice());
    }
    return { pos: [p[0], p[1]], vh: [vel[0], vel[1]], path };
  }
  // Touchdown → bounces → roll, with the first-impact grip chosen so the run matches the measured distance for this landing.
  function runOut(st, land, v, spin) {
    const lie = lieAt(st.h, land), want = targetRun(lie, v, spin);
    const sim = k => { const b = bounceFrom(st, land, v, spin, k), r = rollFrom(st, b.pos, Math.atan2(b.vh[0], b.vh[1]) * 180 / Math.PI, Math.hypot(...b.vh)); return { b, r }; };
    const fps = Math.hypot(...v) * 3, ang = Math.atan2(-v[2], Math.hypot(v[0], v[1])) * 180 / Math.PI;
    if (fps < 70 && ang < 45) { const s = sim(Math.max(0, (AFTER[lie] ?? 0.5) - Math.min(0.5, spin / 12000))); return { hops: s.b.path, rolled: s.r }; }   // chips & pitches: outside the test's range, let the physics run it
    let lo = 0, hi = 1, best = sim(0.5);
    for (let i = 0; i < 14; i++) {
      const k = (lo + hi) / 2, s = sim(k);
      best = s;
      if (dist(s.r.rest, land) < want) lo = k; else hi = k;
    }
    return { hops: best.b.path, rolled: best.r };
  }

  // Roll-out after a full shot; flatRoll is the flat-ground roll estimate from the flight model.
  const roll = (st, land, dirDeg, flatRoll) => rollFrom(st, land, dirDeg, Math.sqrt(2 * DECEL.fairway * flatRoll) * KEEP[lieAt(st.h, land)]);

  // Shared end of a stroke: penalties, bookkeeping, message.
  function finish(st, from, rest, pts, holed, extra = 0) {
    const h = st.h;
    let lie = lieAt(h, rest), note = '';
    const penalty = lie === 'ob' || lie === 'water' ? 1 : 0;
    if (lie === 'ob') {                                                               // stroke and distance: replay from where it was hit
      rest = from.slice(); lie = st.lie; note = 'Out of bounds, stroke and distance. ';
    } else if (lie === 'water') {                                                     // penalty drop beside the hazard
      const loc = toLocal(h, rest), w = h.water.find(w => waterQ(h, w, loc.along, loc.off) < 1);
      const side = Math.sign(loc.off - w[1]) || 1;
      rest = loc.along > w[0] + w[2] - 10 || Math.abs(w[1]) < 5 && w[3] > 30
        ? fromLocal(h, w[0] - w[2] - 3, 0)                                            // water across the hole: drop short of it
        : fromLocal(h, loc.along, w[1] + side * (w[3] + 3));
      lie = lieAt(h, rest); note = 'Water, penalty stroke. ';
    }
    st.shots.push({ from, pts, rest, penalty: penalty + extra, holed });
    st.strokes = st.shots.reduce((sum, shot) => sum + 1 + shot.penalty, 0);
    st.ball = rest; st.lie = lie;
    if (holed) { st.done = true; return note + 'In the hole!'; }
    if (st.strokes >= h.par + 5) { st.done = true; return note + 'Picked up.'; }
    const to = dist(rest, h.pin), label = { cut: 'First cut', ob: 'Out of bounds' }[lie] || lie[0].toUpperCase() + lie.slice(1);
    return note + `${label}, ${lie === 'green' ? Math.round(to * 3) + ' ft' : Math.round(to) + ' yd'} to the pin`;
  }

  // flight: Sim.fly result flown with shotGround(st, aimDeg). aimDeg: 0 = straight up the world y axis, + = right.
  function applyShot(st, flight, aimDeg) {
    if (st.done) return 'Hole complete.';
    const r = aimDeg * Math.PI / 180, b = st.ball, z0 = st.ground(...b);
    const W = ([x, y]) => [b[0] + x * Math.cos(r) + y * Math.sin(r), b[1] - x * Math.sin(r) + y * Math.cos(r)];
    const Wv = ([x, y]) => [x * Math.cos(r) + y * Math.sin(r), -x * Math.sin(r) + y * Math.cos(r)];
    let rolled, hops = [];
    if (flight.vLand) {                                   // touchdown → bounces → roll
      const vh = Wv(flight.vLand), ro = runOut(st, W(flight.land), [vh[0], vh[1], flight.vLand[2]], flight.spinLand);
      rolled = ro.rolled; hops = ro.hops;
    } else rolled = roll(st, W(flight.land), aimDeg + flight.landDir, flight.roll);
    // [x, y, height above the launch spot], one point per 0.05 s through flight, bounces and roll
    const pts = flight.pts.map(p => [...W([p[0], p[1]]), p[2]])
      .concat(hops.map(q => [q[0], q[1], q[2] - z0]), rolled.path.map(q => [q[0], q[1], st.ground(...q) - z0]));
    return finish(st, b, rolled.rest, pts, rolled.holed);
  }

  // ---------- putting ----------
  // Best line and pace: simulate putts on the real green and correct aim/speed until one drops (dies ~1 ft past).
  function readPutt(st) {
    const b = st.ball, d = dist(b, st.h.pin);
    let aim = Math.atan2(st.h.pin[0] - b[0], st.h.pin[1] - b[1]) * 180 / Math.PI;
    let speed = Math.sqrt(2 * DECEL.green * (d + 0.33));
    for (let i = 0; i < 25; i++) {
      const r = rollFrom(st, b, aim, speed);
      if (r.holed) break;
      // closest pass to the cup → aim correction (left/right) and pace correction (short/long)
      let best = r.path[0];
      for (const p of r.path) if (dist(p, st.h.pin) < dist(best, st.h.pin)) best = p;
      const ra = aim * Math.PI / 180, ux = Math.sin(ra), uy = Math.cos(ra);
      const side = (best[0] - st.h.pin[0]) * uy - (best[1] - st.h.pin[1]) * ux;          // + = passed right of the hole
      const past = (r.rest[0] - st.h.pin[0]) * ux + (r.rest[1] - st.h.pin[1]) * uy;      // + = finished past
      aim -= Math.atan2(side, d) * 180 / Math.PI * 0.8;
      speed *= Math.sqrt(Math.max(0.3, (d + 0.33) / Math.max(0.3, d + past)));
    }
    return { aim, speed };
  }

  // One putt with a given aim and speed (for a real stroke speed, once a sensor reads one).
  function putt(st, aimDeg, speed) {
    if (st.done) return 'Hole complete.';
    const b = st.ball, z0 = st.ground(...b), r = rollFrom(st, b, aimDeg, speed);
    return finish(st, b, r.rest, r.path.map(q => [q[0], q[1], st.ground(...q) - z0]), r.holed);
  }

  // How many putts a distance is worth: a tap-in is 1, close is 1 or 2, and past 20 feet is 2 or 3.
  // more: the chance of the higher number. It climbs with distance, so 10 feet drops about 4 times in 10 and the edge three-putts about half the time.
  function puttOdds(yd) {
    const ft = yd * 3;
    if (ft <= 3) return { low: 1, high: 1, more: 0 };
    return ft <= 20 ? { low: 1, high: 2, more: 1 - 0.9 * Math.exp(-(ft - 3) / 8) } : { low: 2, high: 3, more: Math.min(0.5, 0.1 + (ft - 20) / 45) };
  }
  // Finish the hole from here. The putts are drawn as one path: each miss rolls by or stops short, and the last one drops.
  // They are stored as a single shot whose extra putts count like penalty strokes, so saving, undo and the TV need nothing new.
  function puttOut(st, rand = Math.random) {
    if (st.done) return 'Hole complete.';
    const from = st.ball, z0 = st.ground(...from), odds = puttOdds(dist(from, st.h.pin));
    const putts = Math.min(rand() < odds.more ? odds.high : odds.low, Math.max(1, st.h.par + 5 - st.strokes));
    const g = () => { let s = 0; for (let i = 0; i < 6; i++) s += rand(); return (s - 3) / Math.sqrt(0.5); };   // ~N(0,1)
    const path = [];
    let ball = from;
    for (let left = putts; left > 0; left--) {
      const here = { ...st, ball }, read = readPutt(here), d = dist(ball, st.h.pin);
      let roll = null;
      if (left > 1) for (let i = 0; i < 40; i++) {                  // a miss that leaves a shorter putt
        const r = rollFrom(here, ball, read.aim + g() * 3, read.speed * (1 + g() * 0.1)), rest = dist(r.rest, st.h.pin);
        if (!r.holed && lieAt(st.h, r.rest) === 'green' && rest < d * 0.9 && (!roll || rest < dist(roll.rest, st.h.pin))) { roll = r; if (rest < Math.max(1, d * 0.15)) break; }
      }
      // No natural roll found (a steep slope): roll straight, slowing down, into the cup or just short of it.
      const glide = short => { const p = st.h.pin, k = 1 - short / d, n = Math.ceil(d * 4) + 4; return Array.from({ length: n + 1 }, (_, i) => { const u = k * (1 - (1 - i / n) ** 2); return [ball[0] + (p[0] - ball[0]) * u, ball[1] + (p[1] - ball[1]) * u]; }); };
      if (!roll && left > 1) { const line = glide(Math.min(d / 2, Math.max(0.4, d * 0.08))); roll = { rest: line.at(-1), path: line }; }
      if (!roll) { roll = rollFrom(here, ball, read.aim, read.speed); if (!roll.holed) roll = { rest: st.h.pin, path: glide(0) }; }
      path.push(...roll.path);
      if (left > 1) { ball = roll.rest; for (let i = 0; i < 12; i++) path.push(ball.slice()); }      // a beat before the next putt
    }
    path.push(st.h.pin.slice());
    const msg = finish(st, from, st.h.pin.slice(), path.map(q => [q[0], q[1], st.ground(...q) - z0]), true, putts - 1);
    return (putts === 1 ? 'One putt. ' : putts + ' putts. ') + msg;
  }

  // Where to aim by default: the pin if it's in range, else the center line at this club's carry.
  function defaultAim(st, carry) {
    const h = st.h, b = st.ball;
    let t = h.pin;
    if (dist(b, h.pin) > carry * 1.05) t = fromLocal(h, Math.min(h.len, toLocal(h, b).along + carry), 0);
    return Math.atan2(t[0] - b[0], t[1] - b[1]) * 180 / Math.PI;
  }

  // What you can play of a course: [first hole index, number of holes]
  const PARTS = { full: [0, 18], front: [0, 9], back: [9, 9] };
  const holesOf = (name, part = 'full') => COURSES[name].holes.slice(PARTS[part][0], PARTS[part][0] + PARTS[part][1]);
  const par = (name, part) => holesOf(name, part).reduce((s, h) => s + h.par, 0);
  const yards = (name, part) => holesOf(name, part).reduce((s, h) => s + h.len, 0);

  return { PARTS, holesOf, COURSES, RANGE, targetSpot, GREEN_R, ROUGH, OB, LIE_SPEED, hole, toLocal, fromLocal, lieAt, bunkerQ, waterQ, waterOutline, outlines, start, shotGround,
    elevationTo, roll, rollFrom, bounceFrom, runOut, targetRun, applyShot, puttOdds, puttOut, readPutt, putt, defaultAim, par, yards, dist };
})();
if (typeof module !== 'undefined') module.exports = Courses;
