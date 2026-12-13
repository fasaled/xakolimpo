// The app runs in the browser (PLAN.md §3, v2.0): each screen is prerendered as a shell that
// boots the app on the device. What search engines read of it is written into that shell's head
// by src/hooks.server.ts (PLAN.md §7 quater).
export const ssr = false;
