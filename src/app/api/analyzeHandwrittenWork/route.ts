import { analyzeHandwrittenWorkHandler } from "@/ai/flows/analyze-handwritten-work"; 

export async function POST(req: Request) {
  try {
    const body = await req.json();

    let statusCode = 200;
    let jsonBody: any = null;

    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: any) {
        jsonBody = payload;
      },
    };

    // Correctly call the named export analyzeHandwrittenWorkHandler
    await analyzeHandwrittenWorkHandler({ body }, res);

    return new Response(JSON.stringify(jsonBody), {
      status: statusCode,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("[API ERROR]", err);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: err.message,
      }),
      { status: 500 }
    );
  }
}
