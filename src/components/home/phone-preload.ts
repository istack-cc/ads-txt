/* Kept outside phone-story.tsx (a client module) so the server page can inline the string. */
/**
 * Inline script for the page <head>/body start: preloads the GLB and Draco decoder while the HTML is still parsing,
 * but skips data-saver and weak devices (same rule as pickRender), which keep the poster and never need them.
 */
export const PHONE_PRELOAD_SCRIPT = `(function(){try{var n=navigator,c=n.connection;if(c&&c.saveData)return;if((n.hardwareConcurrency||8)<=4&&(n.deviceMemory||8)<=4)return;["/models/phone.glb","/draco/draco_wasm_wrapper.js","/draco/draco_decoder.wasm"].forEach(function(h){var l=document.createElement("link");l.rel="preload";l.as="fetch";l.crossOrigin="anonymous";l.href=h;document.head.appendChild(l)})}catch(e){}})()`;
