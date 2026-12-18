import type { SiteAdapter } from '../types';
import { amazon } from './amazon';
import { ebay } from './ebay';
import { etsy } from './etsy';
import { noon } from './noon';

/** All built-in adapters. To add one, see CONTRIBUTING.md. */
export const ADAPTERS: readonly SiteAdapter[] = [amazon, noon, ebay, etsy];
