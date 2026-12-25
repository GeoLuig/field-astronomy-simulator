// All instrument, screen and programme parameters in one place.
const RAD_AS = 206264.80624709636;
export const CFG = {
  // Screen: size of a CSS pixel and nominal viewing distance (eyepiece in true scale)
  pixelMm: 25.4 / 96, viewDistanceMm: 600,
  magnification: 30,            // one-second optical theodolite, erect image
  fieldDeg: 1.66,               // true field of view, 29 m at 1000 m (only its centre fits on a screen)
  wireStepPx: 0.25,             // arrow keys and buttons
  leadS: [8, 9],                // the star reaches the line this long after the eyepiece opens
  nextS: 5.2,                   // after a mark the line jumps ahead: the star reaches it again in about this time
  marks: 3,                     // marks per star (one for slow stars)
  slowRate: 1.5,                // "/s: below this the line is brought onto the star, which is not timed
  slowOffset: [50, 95],         // ": initial distance of the line for slow stars
  markLimit: 32,                // ": a mark further than this from the line does not count
  stepS: 660,                   // the clock moves on by this between two stars
  magHighlight: 3, altMin: 18, altMax: 74, sunLimit: -13,
  // Conditions: they act on visibility and trembling only, never on the measurements
  fog: { mag: 2.1, altMin: 25 }, windPx: 2.6, clouds: 5,
  // Night: shortest dark interval accepted
  minDarkMin: 60,
  drawFrom: '1972-01-01', drawTo: '1977-12-31', // "In the 1970s": nights drawn by lot
  dateMin: '1972-01-01', dateMax: '2050-12-31', // nights that can be chosen
  minLeftMin: 45,               // a chosen night starts at least this long before dawn
  latMin: -60, latMax: 66,      // towns of the game
  ownLatMin: -80, ownLatMax: 80, // place chosen by the user
  // Circle reading
  circleStep: .1,               // ": the automatic reading is rounded to this
  // Position
  townDeg: .75,                // a town is still possible within this distance from every circle
  roundSd: .1 / Math.sqrt(12),  // ": standard deviation of the rounding, smallest sigma zero used for the precision
  weakAxis: 6,                  // semi-major axis of the unit error ellipse above which geometry is weak
  earthR: 6371008.8,            // m, mean radius: 1" of arc = 30.89 m
};
export const REPORT_URL = 'https://docs.google.com/forms/d/e/1FAIpQLScOjV1HhlABgUwuvNxyGmOxo_8qxhIuR4T5cxkvzNe7bKFM_w/viewform'; // Google Form for problems and suggestions; empty: the button is not shown
export const AS_PER_PX = CFG.pixelMm / CFG.viewDistanceMm * RAD_AS / CFG.magnification; // about 3.03"/px
export const M_PER_AS = CFG.earthR / RAD_AS;
