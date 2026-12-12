'use server';
/**
 * @fileOverview A Genkit tool for fetching solutions from the WolframAlpha API.
 *
 * - getWolframAlphaSolution - A tool that queries WolframAlpha for a given problem statement.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const wolframAppId = process.env.WOLFRAM_ALPHA_APP_ID;

if (!wolframAppId) {
  console.warn(
    'WOLFRAM_ALPHA_APP_ID environment variable not set. The app will not function as expected.'
  );
}

export const getWolframAlphaSolution = ai.defineTool(
  {
    name: 'getWolframAlphaSolution',
    description:
      'Gets the step-by-step solution for a given math problem statement. This should be treated as the ground truth for the correct answer and steps.',
    inputSchema: z.object({
      problemStatement: z
        .string()
        .describe('The mathematical problem to solve, e.g., "solve 2x + 5 = 15".'),
    }),
    outputSchema: z.string().describe('The full step-by-step solution text.'),
  },
  async (input) => {
    if (!wolframAppId) {
        throw new Error('WolframAlpha API is not configured. Please set the WOLFRAM_ALPHA_APP_ID environment variable.');
    }
    
    const url = new URL('https://api.wolframalpha.com/v2/query');
    url.searchParams.append('appid', wolframAppId);
    url.searchParams.append('input', input.problemStatement);
    url.searchParams.append('podstate', 'Step-by-step solution');
    url.searchParams.append('podstate', 'Show all steps');
    url.searchParams.append('format', 'plaintext');
    url.searchParams.append('output', 'json');

    const response = await fetch(url.toString());
    if (!response.ok) {
        throw new Error(`WolframAlpha API request failed with status ${response.status}`);
    }
    const result = await response.json();

    // Check if WolframAlpha returned an error explicitly
    if (result.queryresult.error) {
       const errorCode = result.queryresult.error.code || 'unknown';
       const errorMsg = result.queryresult.error.msg || 'No specific error message provided.';
       throw new Error(`WolframAlpha Error (${errorCode}): ${errorMsg}`);
    }

    if (result.queryresult.success) {
        // These titles are common keys WolframAlpha uses for primary step-by-step results.
        const possiblePodTitles = ["Step-by-step solution", "Indefinite integral", "Definite integral", "Solution", "Step-by-step"];
        let solutionText = '';

        for (const title of possiblePodTitles) {
            const pod = result.queryresult.pods?.find((p: any) => p.title === title || p.id === title);
            if (pod?.subpods?.[0]?.plaintext) {
                solutionText = pod.subpods[0].plaintext;
                break; 
            }
        }

        if (solutionText) {
            return solutionText;
        }
    }
    
    // Check for general "Result" pod if steps aren't found
    const resultPod = result.queryresult.pods?.find((pod: any) => pod.title === 'Result' || pod.id === 'Result');
    if (resultPod?.subpods?.[0]?.plaintext) {
        return `Solution: ${resultPod.subpods[0].plaintext}`;
    }

    // If we get here, Wolfram might have understood the query but couldn't solve it.
    if (result.queryresult.nopod) {
        throw new Error(`WolframAlpha could not find any results for: "${input.problemStatement}". Please check your math syntax.`);
    }

    throw new Error('WolframAlpha could not find a step-by-step solution for this problem. It might be too complex or ambiguously phrased.');
  }
);