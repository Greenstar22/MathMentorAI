import { config } from 'dotenv';
config({ path: '.env' });

import '@/ai/flows/analyze-handwritten-work';
import '@/ai/tools/wolfram.ts';