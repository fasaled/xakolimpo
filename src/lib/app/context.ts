import { createContext } from 'svelte';
import type { AppController } from './controller.svelte';

/** The app's controller, set once by the root layout and read by every screen. */
export const [getController, setController] = createContext<AppController>();
