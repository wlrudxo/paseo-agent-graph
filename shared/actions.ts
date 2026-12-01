import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';
export const archiveNode = defineRpc({
  name: 'archive-node',
  input: z.object({id:z.string().uuid(), mode:z.enum(['inspect','single','move','all']), confirmedRunning:z.boolean().optional()}),
  output: z.object({protected:z.boolean(),children:z.number(),running:z.boolean(),removed:z.array(z.string())}),
});
