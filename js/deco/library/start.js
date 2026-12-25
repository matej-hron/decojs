/** Starts the WebAssembly of the Rust library and hands on its functions. */

import { initSync } from './deco_wasm.js';
import wasm from './wasm.js';

// A plain loop: Uint8Array.from is several times slower on a phone
const text = atob(wasm);
const bytes = new Uint8Array(text.length);
for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
initSync({ module: bytes });

export * from './deco_wasm.js';
