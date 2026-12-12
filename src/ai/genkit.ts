import { genkit, z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { openAI } from 'genkitx-openai';

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: process.env.GEMINI_API_KEY,
    }),
    openAI({
      apiKey: process.env.OPENAI_API_KEY,
    }),
  ],
});

/**
 * Explicit Model Registration for the fine-tuned OpenAI model.
 * This proxies the 'fine-tuned-analysis' nickname to the specific fine-tuned ID.
 */
ai.defineModel(
  {
    name: 'fine-tuned-analysis',
    label: 'OpenAI Fine-tuned Analysis Model',
  },
  async (input) => {
    // Fetch the model ID from env or fallback to the provided ID
    const modelId = process.env.FINE_TUNED_MODEL_ID || 'ft:gpt-4o-mini-2024-07-18:personal:analysis:CVWRy0wx';
    
    // Log the actual model ID being used for verification in real-time
    console.log(`[Genkit Proxy] Routing request to OpenAI Model ID: ${modelId}`);

    // We delegate the call to the OpenAI provider. 
    // Fine-tuned gpt-4o-mini models use the Chat Completions endpoint.
    return await ai.generate({
      ...input,
      model: 'openai/gpt-4o-mini',
      config: {
        ...input.config,
        // @ts-ignore - The OpenAI plugin uses this to set the specific model ID
        model: modelId,
      },
    } as any);
  }
);

export { z };
