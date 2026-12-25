/**
 * Bühlmann ZH-L16 Tissue Compartments
 * 
 * Each compartment represents a theoretical tissue group with a specific
 * nitrogen half-time. Fast compartments (low half-time) represent well-perfused
 * tissues like brain and blood. Slow compartments represent tissues like fat and bone.
 * 
 * M-Value coefficients (a, b) define the maximum tolerable inert gas pressure:
 *   P_tissue_tolerated = a + P_ambient / b
 * 
 * - 'a' coefficient (bar): The y-intercept of the M-value line
 * - 'b' coefficient (dimensionless): Related to the slope of the M-value line
 * 
 * Three variants exist:
 * - ZH-L16A: Original experimental values (least conservative, 4.0 min TC1)
 * - ZH-L16B: Modified for printed dive tables (more conservative a for TC 5-8, 13)
 * - ZH-L16C: Modified for dive computers (most conservative a for TC 5-15)
 *
 * All variants share the same b coefficients.
 * Half-times are shared except compartment 1: ZH-L16A uses original 4.0 min,
 * B/C variants use modified 5.0 min.
 * 
 * Sources:
 * - Bühlmann, A.A.; Völlm, E.B.; Nussberger, P. (2002). Tauchmedizin. Springer-Verlag.
 * - https://en.wikipedia.org/wiki/Bühlmann_decompression_algorithm
 */

import { compartments } from './deco/library/start.js';

/**
 * Available ZH-L16 algorithm variants
 */
export const ZHL16_VARIANTS = {
    A: 'ZH-L16A',
    B: 'ZH-L16B', 
    C: 'ZH-L16C'
};

/**
 * Current active variant (can be changed at runtime)
 */
let currentVariant = ZHL16_VARIANTS.C;

/**
 * How the compartments are named and drawn. Their half-times and coefficients come from the Rust library.
 */
const BASE_COMPARTMENTS = [
    // Group 1: Reds/Oranges (Fast - tissues 1-4)
    { id: 1, label: "1 - Blood, well-perfused organs", color: "#e74c3c" },  // Red
    { id: 2, label: "2 - Blood, well-perfused organs", color: "#c0392b" },  // Dark red
    { id: 3, label: "3 - Blood, well-perfused organs", color: "#e67e22" },  // Orange
    { id: 4, label: "4 - Muscles, skin",              color: "#d35400" },  // Burnt orange
    
    // Group 2: Greens (Medium-fast - tissues 5-8)
    { id: 5, label: "5 - Muscles, skin",              color: "#27ae60" },  // Green
    { id: 6, label: "6 - Muscles, skin",              color: "#1e8449" },  // Dark green
    { id: 7, label: "7 - Muscles, skin",              color: "#2ecc71" },  // Light green
    { id: 8, label: "8 - Muscles, skin",              color: "#16a085" },  // Teal
    
    // Group 3: Blues (Medium-slow - tissues 9-12)
    { id: 9, label: "9 - Fat, tendons, cartilage, some bone regions",  color: "#3498db" },  // Blue
    { id: 10, label: "10 - Fat, tendons, cartilage, some bone regions", color: "#1a5276" },  // Dark blue
    { id: 11, label: "11 - Fat, tendons, cartilage, some bone regions", color: "#5dade2" },  // Light blue
    { id: 12, label: "12 - Fat, tendons, cartilage, some bone regions", color: "#2980b9" },  // Medium blue
    
    // Group 4: Purples/Magentas (Slow - tissues 13-16)
    { id: 13, label: "13 - Fat, tendons, cartilage, some bone regions", color: "#9b59b6" },  // Purple
    { id: 14, label: "14 - Fat, tendons, cartilage, some bone regions", color: "#6c3483" },  // Dark purple
    { id: 15, label: "15 - Fat, tendons, cartilage, some bone regions", color: "#d770ad" },  // Pink
    { id: 16, label: "16 - Fat, tendons, cartilage, some bone regions", color: "#8e44ad" }   // Violet
];

/**
 * Build compartments array for a given variant
 * @param {string} variant - One of ZHL16_VARIANTS values
 * @returns {Array} Compartments with aN2 values and variant-specific half-times
 */
function buildCompartments(variant) {
    const parameters = compartments(variant.at(-1));
    return BASE_COMPARTMENTS.map((comp, i) => ({
        ...comp,
        halfTime: parameters[i].halfTime,
        bN2: parameters[i].b,
        aN2: parameters[i].a
    }));
}

/**
 * Get the current ZH-L16 variant
 * @returns {string} Current variant name
 */
export function getZHL16Variant() {
    return currentVariant;
}

/**
 * Set the ZH-L16 variant and rebuild compartments
 * @param {string} variant - One of ZHL16_VARIANTS values
 */
export function setZHL16Variant(variant) {
    if (!Object.values(ZHL16_VARIANTS).includes(variant)) {
        console.warn(`Unknown ZH-L16 variant: ${variant}, defaulting to ZH-L16C`);
        variant = ZHL16_VARIANTS.C;
    }
    currentVariant = variant;
    // Rebuild the COMPARTMENTS array in place
    const newCompartments = buildCompartments(variant);
    COMPARTMENTS.length = 0;
    COMPARTMENTS.push(...newCompartments);
}

/**
 * Get compartments for a specific variant without changing the current setting
 * @param {string} variant - One of ZHL16_VARIANTS values
 * @returns {Array} Compartments for the specified variant
 */
export function getCompartmentsForVariant(variant) {
    return buildCompartments(variant);
}

/**
 * The active compartments array - defaults to ZH-L16C (dive computer variant)
 * This array is rebuilt when setZHL16Variant() is called.
 */
export const COMPARTMENTS = buildCompartments(currentVariant);

/**
 * Get the rate constant k for a compartment
 * k = ln(2) / halfTime
 * 
 * @param {number} halfTime - Half-time in minutes
 * @returns {number} Rate constant k (per minute)
 */
export function getRateConstant(halfTime) {
    return Math.LN2 / halfTime;
}

/**
 * Get descriptive category for a compartment based on half-time
 * @param {number} halfTime - Half-time in minutes
 * @returns {string} Category description
 */
export function getCompartmentCategory(halfTime) {
    if (halfTime <= 12.5) return "Fast";
    if (halfTime <= 77) return "Medium";
    return "Slow";
}
