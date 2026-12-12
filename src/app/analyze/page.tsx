'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { CheckCircle2, Loader2, RefreshCw, XCircle, ChevronLeft, ChevronRight, BrainCircuit, AlertTriangle } from 'lucide-react';

import { runAnalysisPipeline } from '@/ai/flows/runAnalysisPipeline'; // <-- UPDATED
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useState, useMemo, useEffect } from 'react';
import { Header } from '@/components/header';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useFirebase } from '@/hooks/use-firebase-context';
import { Button } from '@/components/ui/button';

type AnalyzeHandwrittenWorkOutput = {
  isCorrect: boolean;
  feedback: {
    judgment: "correct" | "correct_but_inefficient" | "incorrect";
    feedback: string;
    studentWorkSnippet: string;
    correctSolutionSnippet: string;
  }[];
  topics?: {
    broadTopic: string;
    specificTopics: string[];
  };
  misconception?: string;
  correctSolution: string;
  extractedText: string;
};

const formSchema = z.object({
  photo: z.custom<FileList>().refine((files) => files?.length > 0, 'An image of your work is required.'),
  problemStatement: z.string().min(3, 'Please provide the full problem statement.'),
});

function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedText({ text, highlight }: { text: string; highlight?: string }) {
  if (!highlight || !text.includes(highlight)) {
    return <>{text}</>;
  }
  const escapedHighlight = escapeRegExp(highlight);
  const parts = text.split(new RegExp(`(${escapedHighlight})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === highlight.toLowerCase() ? (
          <mark key={i} className="bg-primary/30 rounded-sm px-1">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export default function AnalyzePage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalyzeHandwrittenWorkOutput | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const { toast } = useToast();
  const { updateProgress } = useFirebase();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      problemStatement: '',
    },
  });

  useEffect(() => {
    if (result && result.topics) {
      updateProgress(result.topics, result.isCorrect);
    }
  }, [result]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (loading) return;

    setLoading(true);
    setResult(null);
    setCurrentStep(0);

    try {
      const photoDataUri = await fileToDataUri(values.photo[0]);

      // ⭐ UPDATED: Call Antigravity pipeline instead of Firebase function
      const response = await runAnalysisPipeline({
        photoDataUri,
        problemStatement: values.problemStatement,
      });

      setResult(response);
    } catch (error: any) {
      console.error('Analysis failed:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to analyze the document. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }

  const handleReset = () => {
    if (loading) return;
    setResult(null);
    setCurrentStep(0);
    form.reset();
  };

  const activeFeedback = useMemo(() => {
    if (!result || !result.feedback) return null;
    return result.feedback[currentStep];
  }, [result, currentStep]);

  const renderContent = () => {
    if (loading) {
      return (
        <Card className="max-w-4xl mx-auto">
          <CardHeader>
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center py-8">
              <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
              <p className="mt-4 text-muted-foreground">Analyzing your work... this may take a moment.</p>
            </div>
            <Skeleton className="h-40 w-full" />
          </CardContent>
        </Card>
      );
    }

    if (result && activeFeedback) {
      const { judgment } = activeFeedback;

      return (
        <div className="space-y-6 max-w-7xl mx-auto">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-2xl">{form.getValues('problemStatement')}</CardTitle>
                  {result.topics && (
                    <div className="flex gap-2 mt-2">
                      <Badge variant="secondary">{result.topics.broadTopic}</Badge>
                      {result.topics.specificTopics.map((st: string) => (
                        <Badge key={st} variant="outline">
                          {st}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <Button onClick={handleReset} variant="outline" disabled={loading}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Analyze Another
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.isCorrect ? (
                <Alert variant="default" className="bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800">
                  <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                  <AlertTitle className="text-green-800 dark:text-green-300">Great Job! Your final answer is correct.</AlertTitle>
                </Alert>
              ) : (
                <div className="space-y-4">
                  <Alert variant="destructive">
                    <XCircle className="h-5 w-5" />
                    <AlertTitle>Your Solution is Incorrect</AlertTitle>
                    <AlertDescription>Review the step-by-step analysis below to find the mistake and learn.</AlertDescription>
                  </Alert>
                  {result.misconception && (
                    <Alert variant="destructive">
                      <BrainCircuit className="h-5 w-5" />
                      <AlertTitle>Core Misconception Identified</AlertTitle>
                      <AlertDescription>{result.misconception}</AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Step-by-Step Analysis</CardTitle>
                <Badge variant="outline" className="shrink-0">
                  Step {currentStep + 1} of {result.feedback.length}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                className={`p-4 rounded-lg border ${
                  judgment === 'correct'
                    ? 'bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800'
                    : judgment === 'incorrect'
                    ? 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800'
                    : 'bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800'
                }`}
              >
                <div className="flex items-start gap-3">
                  {judgment === 'correct' && <CheckCircle2 className="h-5 w-5 mt-1 text-green-600 dark:text-green-400 shrink-0" />}
                  {judgment === 'incorrect' && <XCircle className="h-5 w-5 mt-1 text-destructive shrink-0" />}
                  {judgment === 'correct_but_inefficient' && <AlertTriangle className="h-5 w-5 mt-1 text-yellow-600 dark:text-yellow-400 shrink-0" />}

                  <p
                    className={`text-sm ${
                      judgment === 'correct'
                        ? 'text-green-800 dark:text-green-300'
                        : judgment === 'incorrect'
                        ? 'text-red-800 dark:text-red-300'
                        : 'text-yellow-800 dark:text-yellow-300'
                    }`}
                  >
                    {activeFeedback.feedback}
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h3 className="font-semibold text-center">Your Work</h3>
                  <div className="h-64 overflow-y-auto p-3 border rounded-md bg-muted/50 font-code text-sm">
                    <pre className="whitespace-pre-wrap">
                      <HighlightedText text={result.extractedText} highlight={activeFeedback.studentWorkSnippet} />
                    </pre>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-semibold text-center">Correct Solution</h3>
                  <div className="h-64 overflow-y-auto p-3 border rounded-md bg-muted/50 font-code text-sm">
                    {result.correctSolution.split('\n').map((line: string, index: number) => (
                      <div key={index} className="whitespace-pre-wrap py-0.5">
                        <HighlightedText text={line} highlight={activeFeedback.correctSolutionSnippet} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4">
                <Button variant="outline" onClick={() => setCurrentStep(currentStep - 1)} disabled={currentStep === 0}>
                  <ChevronLeft className="mr-2 h-4 w-4" /> Previous
                </Button>
                <Button onClick={() => setCurrentStep(currentStep + 1)} disabled={currentStep === result.feedback.length - 1}>
                  Next Step <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>Analyze Your Work</CardTitle>
          <CardDescription>Upload a photo of your handwritten work and provide the original problem statement.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="photo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Handwritten Work</FormLabel>
                    <FormControl>
                      <Input type="file" accept="image/*" onChange={(e) => field.onChange(e.target.files)} disabled={loading} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="problemStatement"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Problem Statement</FormLabel>
                    <FormControl>
                      <Textarea placeholder="e.g., 'Solve for x in the equation 2x + 5 = 15'" {...field} disabled={loading} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  'Submit for Analysis'
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <Header title="Analyze Work" />
      <main className="flex-1 p-4 md:p-6">{renderContent()}</main>
    </div>
  );
}