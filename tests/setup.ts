import { afterEach } from 'vitest';
import { restoreCheckoutMode } from './helpers/server';

// Tests may switch the checkout mode; never let one leak into the next.
afterEach(restoreCheckoutMode);
