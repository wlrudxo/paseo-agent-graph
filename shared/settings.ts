import {defineSettings} from '@getpaseo/plugin';
import {z} from 'zod';
import {displayDefaults as d} from './profile.js';

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const graphSettings = defineSettings({
  id: 'display', scope: 'host', version: 1,
  schema: z.object({
    featured: z.string().min(1).max(48).default(d.featured),
    branch: z.string().min(1).max(48).default(d.branch),
    leaf: z.string().min(1).max(48).default(d.leaf),
    prefix: z.string().max(80).default(d.prefix),
    word: z.string().max(80).default(d.word),
    colored: z.boolean().default(d.colored),
    claude: color.default(d.claude), gpt: color.default(d.gpt),
    gemini: color.default(d.gemini), other: color.default(d.other),
    center: z.number().min(0).max(4).optional(), repulsionV2: z.number().min(.1).max(4).optional(),
    link: z.number().min(.1).max(3).optional(), distance: z.number().min(30).max(240).optional(),
  }),
});
