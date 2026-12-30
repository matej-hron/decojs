// Seznam lokalit. Nová se přidá sem; co musí umět, je vidět na objektech lom a karolina.
import { lom } from './lom.js';
import { karolina } from './svet.js';
import { gautsch } from './gautsch.js';
export const LOKALITY = [lom, karolina, gautsch];
export const lok = id => LOKALITY.find(l => l.id === id) ?? lom;
