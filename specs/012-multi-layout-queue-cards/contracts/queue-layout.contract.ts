/**
 * Queue Layout Contract
 */

import { z } from 'zod';

export const QueueViewLayoutSchema = z.enum(['bento', 'row', 'ticket']);
export type QueueViewLayout = z.infer<typeof QueueViewLayoutSchema>;

export const QUEUE_VIEW_STORAGE_KEY = 'nutrishift_queue_view_layout';
