// src/ai/runAnalysisPipeline.ts

/**
 * Calls the Antigravity backend function `analyzeHandwrittenWorkHandler`
 * with the student's handwritten work and problem statement.
 *
 * This function is meant to be triggered from your React UI.
 * It sends the data to your backend and returns the full analysis result.
 */

export async function runAnalysisPipeline({
    photoDataUri,
    problemStatement,
  }: {
    photoDataUri: string;
    problemStatement: string;
  }) {
    try {
      const response = await fetch(
        "/api/analyzeHandwrittenWork", // <-- Your Antigravity route
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            photoDataUri,
            problemStatement,
          }),
        }
      );
  
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Unknown server error");
      }
  
      const result = await response.json();
      return result;
    } catch (err: any) {
      console.error("[Client] runAnalysisPipeline error:", err);
      throw err;
    }
  }