// Reading of the vertical circle. Automatic in this version: the zenith distance of the horizontal wire, rounded to 0.1".
// Kept on its own so that a manual reading can replace it: input and output are arcseconds of zenith distance.
import { CFG } from './config.js';
export const readCircle = zd => Math.round(zd / CFG.circleStep) / Math.round(1 / CFG.circleStep);
