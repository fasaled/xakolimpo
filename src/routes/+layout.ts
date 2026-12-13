// The whole app runs in the browser (PLAN.md §3, v2.0): each screen is prerendered as an empty
// shell that any static host serves, and the app starts on the device.
export const ssr = false;
export const prerender = true;
// /setup/ is setup/index.html: a directory index, which every static host serves.
export const trailingSlash = 'always';
