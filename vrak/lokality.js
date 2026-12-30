// Seznam lokalit. Nová se přidá sem; co musí umět, je vidět na objektech lom a karolina.
import { lom } from './lom.js';
import { karolina } from './svet.js';
export const LOKALITY = [lom, karolina];
export const lok = id => LOKALITY.find(l => l.id === id) ?? lom;
