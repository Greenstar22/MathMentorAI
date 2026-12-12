'use server';
/**
 * @fileOverview A math work analysis flow.
 *
 * - analyzeHandwrittenWorkFlow - The main Genkit flow for analysis.
 * - analyzeHandwrittenWorkHandler - Express-compatible handler for the API route.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { getWolframAlphaSolution } from '../tools/wolfram';

const AnalyzeHandwrittenWorkInputSchema = z.object({
  photoDataUri: z
    .string()
    .describe(
      "A photo of handwritten math work, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'"
    ),
  problemStatement: z
    .string()
    .min(3, 'The problem statement or question the student was trying to answer.'),
});
export type AnalyzeHandwrittenWorkInput = z.infer<typeof AnalyzeHandwrittenWorkInputSchema>;

const FeedbackStepSchema = z.object({
  judgment: z
    .enum(['correct', 'correct_but_inefficient', 'incorrect'])
    .describe("Judgment of the step."),
  feedback: z.string().describe("Explanation for the judgment."),
  studentWorkSnippet: z.string().describe("Exact snippet from the student's work."),
  correctSolutionSnippet: z.string().describe("Corresponding snippet from WolframAlpha."),
});

const AnalysisOutputSchema = z.object({
  isCorrect: z.boolean().describe('Overall correctness.'),
  feedback: z.array(FeedbackStepSchema).describe('Step-by-step comparison.'),
  topics: z.object({
    broadTopic: z.string(),
    specificTopics: z.array(z.string()),
  }).optional(),
  misconception: z.string().optional().describe('Summary of the primary error.'),
});

const AnalyzeHandwrittenWorkOutputSchema = AnalysisOutputSchema.extend({
  correctSolution: z.string(),
  extractedText: z.string(),
});
export type AnalyzeHandwrittenWorkOutput = z.infer<typeof AnalyzeHandwrittenWorkOutputSchema>;

const ocrPrompt = ai.definePrompt({
  name: 'ocrPrompt',
  model: 'googleai/gemini-2.5-flash',
  input: { schema: z.object({ photoDataUri: z.string() }) },
  output: { schema: z.object({ extractedText: z.string() }) },
  prompt: `Extract all handwritten text and mathematical notations from this image. Convert expressions into ASCII math notation. Return a JSON object with a single key 'extractedText'.
  
  Image: {{media url=photoDataUri}}`,
});

const analysisPrompt = ai.definePrompt({
  name: 'analysisPrompt',
  model: 'fine-tuned-analysis',
  input: {
    schema: z.object({
      problemStatement: z.string(),
      correctSolution: z.string(),
      extractedText: z.string(),
    }),
  },
  output: { schema: AnalysisOutputSchema },
  prompt: `You are an expert AI math tutor. Analyze the student's work by comparing it to the WolframAlpha solution.
  
  Problem: {{{problemStatement}}}
  Wolfram Solution: {{{correctSolution}}}
  Student Extracted Text: {{{extractedText}}}
  
  Produce a granular JSON analysis based on the output schema provided.`,
});

export const analyzeHandwrittenWorkFlow = ai.defineFlow(
  {
    name: 'analyzeHandwrittenWorkFlow',
    inputSchema: AnalyzeHandwrittenWorkInputSchema,
    outputSchema: AnalyzeHandwrittenWorkOutputSchema,
  },
  async (input) => {
    console.log(`[Flow] Starting analysis...`);

    // 1. OCR
    const ocrResult = await ocrPrompt({ photoDataUri: input.photoDataUri });
    const extractedText = ocrResult.output?.extractedText || 'OCR failed.';

    // 2. Ground Truth
    const correctSolution = await getWolframAlphaSolution({
      problemStatement: input.problemStatement,
    });

    // 3. Expert Analysis (proxied to fine-tuned model via ai.defineModel)
    const analysis = await analysisPrompt({
      problemStatement: input.problemStatement,
      correctSolution,
      extractedText,
    });

    if (!analysis.output) throw new Error('Analysis model failed to return output.');

    return {
      ...analysis.output,
      correctSolution,
      extractedText,
    };
  }
);

/**
 * Express-compatible handler for API route.
 */
export async function analyzeHandwrittenWorkHandler(req: any, res: any) {
  try {
    const input = req.body;
    const result = await analyzeHandwrittenWorkFlow(input);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error('[Flow Error]', error);
    return res.status(500).json({
      error: error.message || 'Internal server error',
    });
  }
}
