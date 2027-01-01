/**
 * Dives saved in this browser: the sandbox's profile library and the dive it has open. Pages that use the
 * same dive editor (sandbox/index.html, lab/risk.html) share them, so a dive set up on one is ready on the other.
 */

const STORAGE_KEY = 'sandbox-profiles';
const CURRENT_PROFILE_KEY = 'sandbox-current-profile';

// Default profiles
const defaultProfiles = [
    {
        id: 'simple-30',
        name: 'Simple 30\u00a0m',
        description: 'Basic recreational dive',
        gases: [{ id: 'air', name: 'Air', o2: 0.21, n2: 0.79, he: 0, cylinderVolume: 12, startPressure: 200 }],
        gfLow: 100, gfHigh: 100,
        surfaceInterval: 5,
        dives: [{
            waypoints: [
                { time: 0, depth: 0 },
                { time: 2, depth: 30 },
                { time: 20, depth: 30 },
                { time: 23, depth: 5 },
                { time: 26, depth: 5 },
                { time: 27, depth: 0 }
            ]
        }]
    },
    {
        id: 'deco-40',
        name: 'Deco 40\u00a0m',
        description: 'Technical dive with deco',
        gases: [
            { id: 'air', name: 'Air', o2: 0.21, n2: 0.79, he: 0, cylinderVolume: 24, startPressure: 200 },
            { id: 'ean50', name: 'EAN50', o2: 0.50, n2: 0.50, he: 0, cylinderVolume: 7, startPressure: 200 }
        ],
        gfLow: 70, gfHigh: 85,
        surfaceInterval: 5,
        dives: [{
            waypoints: [
                { time: 0, depth: 0 },
                { time: 2, depth: 40, gasId: 'air' },
                { time: 25, depth: 40 },
                { time: 29, depth: 9 },
                { time: 32, depth: 9 },
                { time: 33, depth: 6, gasId: 'ean50' },
                { time: 38, depth: 6 },
                { time: 39, depth: 3 },
                { time: 44, depth: 3 },
                { time: 45, depth: 0 }
            ]
        }]
    }
];

export function loadProfiles() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            return JSON.parse(saved);
        }
    } catch (e) {
        console.warn('Failed to load profiles:', e);
    }
    return [...defaultProfiles];
}

export function saveProfiles(profiles) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    } catch (e) {
        console.warn('Failed to save profiles:', e);
    }
}

export function loadCurrentProfile() {
    try {
        const saved = localStorage.getItem(CURRENT_PROFILE_KEY);
        if (saved) {
            return JSON.parse(saved);
        }
    } catch (e) {
        console.warn('Failed to load current profile:', e);
    }
    return null;
}

export function saveCurrentProfile(setup) {
    try {
        localStorage.setItem(CURRENT_PROFILE_KEY, JSON.stringify(setup));
    } catch (e) {
        console.warn('Failed to save current profile:', e);
    }
}
