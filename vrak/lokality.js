// Seznam lokalit. Nová se přidá sem; co musí umět, je vidět na objektech lom a karolina.
import { lom } from './lom.js';
import { karolina } from './svet.js';
import { gautsch } from './gautsch.js';
import { jama } from './jama.js';
import { silfra } from './silfra.js';
import { thistle } from './thistle.js';
import { dahab } from './dahab.js';
export const LOKALITY = [lom, silfra, karolina, thistle, gautsch, dahab, jama];
export const lok = id => LOKALITY.find(l => l.id === id) ?? lom;
