'use client';

import { useState, useEffect } from 'react';
import { Header } from '@/components/header';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useFirebase, type BroadTopicProgress, type GlobalStats } from '@/hooks/use-firebase-context';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Info, Users, User, Target } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function ProgressPage() {
  const { user, authLoading, progress, getProgress, fetchGlobalStats, fetchUserPercentile } = useFirebase();
  const [isClient, setIsClient] = useState(false);
  const [globalStats, setGlobalStats] = useState<Record<string, GlobalStats>>({});
  const [percentiles, setPercentiles] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const isAnonymous = !user || user.isAnonymous;

  useEffect(() => {
    if (isAnonymous || !isClient) {
        if (!authLoading) setLoading(false);
        return;
    };

    const userProgress = getProgress();
    if (userProgress.length > 0) {
      const topicNames = userProgress.flatMap(p => p.specificTopics.map(st => st.name));
      
      const fetchAllData = async () => {
        setLoading(true);
        try {
            const stats = await fetchGlobalStats(topicNames);
            setGlobalStats(stats);

            const percentileData: Record<string, number> = {};
            for(const broadTopic of userProgress) {
                for(const specificTopic of broadTopic.specificTopics) {
                    const accuracy = calculateAccuracy(specificTopic.totalProblems, specificTopic.numberCorrect);
                    const percentile = await fetchUserPercentile(specificTopic.name, accuracy);
                    percentileData[specificTopic.name] = percentile;
                }
            }
            setPercentiles(percentileData);

        } catch (err) {
            console.error("Failed to fetch page data:", err);
        } finally {
            setLoading(false);
        }
      }
      
      fetchAllData();

    } else {
        setLoading(false);
    }
  }, [user, isClient, getProgress, fetchGlobalStats, fetchUserPercentile, authLoading, isAnonymous]);

  if (!isClient || authLoading) {
     return (
      <div className="flex flex-col h-full">
        <Header title="My Progress" />
        <main className="flex-1 p-4 md:p-6 space-y-6">
           <Skeleton className="h-24 w-full" />
           <Skeleton className="h-48 w-full" />
        </main>
      </div>
    )
  }
  
  const calculateAccuracy = (total: number, correct: number) => {
    if (total === 0) return 0;
    return Math.round((correct / total) * 100);
  };

  const getOverallAccuracy = (broadTopic: BroadTopicProgress) => {
    const totalProblems = broadTopic.specificTopics.reduce((sum, t) => sum + t.totalProblems, 0);
    const numberCorrect = broadTopic.specificTopics.reduce((sum, t) => sum + t.numberCorrect, 0);
    return calculateAccuracy(totalProblems, numberCorrect);
  };

  const renderContent = () => {
    if (loading) {
         return (
          <div className="space-y-6">
             <Skeleton className="h-24 w-full" />
             <Skeleton className="h-48 w-full" />
          </div>
        )
    }
      
    if (isAnonymous) {
      return (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Sign in to Track Your Progress</AlertTitle>
          <AlertDescription>
            You need to be signed in with a permanent account to view and save your progress.
            <Button asChild variant="link" className="p-1 h-auto">
              <Link href="/account">Go to the Account page to sign in.</Link>
            </Button>
          </AlertDescription>
        </Alert>
      );
    }

    if (progress.length === 0) {
      return (
        <Alert>
         <Info className="h-4 w-4" />
         <AlertTitle>No Progress Yet</AlertTitle>
         <AlertDescription>
           Analyze some of your handwritten work on the 'Analyze' page to start tracking your progress here.
         </AlertDescription>
       </Alert>
      );
    }

    return (
      <Accordion type="single" collapsible className="w-full space-y-4">
        {progress.map((broadTopic) => (
          <AccordionItem value={broadTopic.name} key={broadTopic.name} className="border-b-0">
            <Card>
              <AccordionTrigger className="p-6 hover:no-underline">
                <div className="w-full text-left">
                  <CardTitle className="text-xl">{broadTopic.name}</CardTitle>
                  <div className="flex items-center gap-4 mt-2">
                      <Progress value={getOverallAccuracy(broadTopic)} className="w-full" />
                      <span className="text-lg font-bold text-primary-foreground/90 w-24 text-right">
                          {getOverallAccuracy(broadTopic)}%
                      </span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="p-6 pt-0 space-y-4">
                  <p className="text-muted-foreground">
                    Specific topic breakdown for {broadTopic.name}:
                  </p>
                  {broadTopic.specificTopics.map((specificTopic) => {
                    const userAccuracy = calculateAccuracy(specificTopic.totalProblems, specificTopic.numberCorrect);
                    const globalStat = globalStats[specificTopic.name];
                    const globalAccuracy = globalStat ? calculateAccuracy(globalStat.totalProblems, globalStat.numberCorrect) : null;
                    const userPercentile = percentiles[specificTopic.name];

                    return (
                      <div key={specificTopic.name} className="ml-4 p-4 border-l-2 space-y-3">
                         <h4 className="font-semibold">{specificTopic.name}</h4>
                          <div className="flex items-center gap-4">
                            <Progress value={userAccuracy} aria-label={`${specificTopic.name} progress`} />
                            <span className="font-bold text-primary-foreground/80 w-20 text-right">
                              {userAccuracy}%
                            </span>
                          </div>
                         <p className="text-xs text-muted-foreground">
                            {specificTopic.numberCorrect} / {specificTopic.totalProblems} problems correct
                          </p>
                          {(globalAccuracy !== null || userPercentile !== undefined) && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
                              <div className="flex items-center gap-2 rounded-md bg-muted/50 p-2">
                                  <User className="h-4 w-4 text-blue-500" />
                                  <span>Your Accuracy: <strong>{userAccuracy}%</strong></span>
                              </div>
                              {globalAccuracy !== null && (
                                <div className="flex items-center gap-2 rounded-md bg-muted/50 p-2">
                                    <Users className="h-4 w-4 text-green-500" />
                                    <span>Global Accuracy: <strong>{globalAccuracy}%</strong></span>
                                </div>
                              )}
                              {userPercentile !== undefined && (
                                 <div className="flex items-center gap-2 rounded-md bg-muted/50 p-2">
                                    <Target className="h-4 w-4 text-primary" />
                                    <span>You are in the <strong>Top {100 - userPercentile}%</strong></span>
                                </div>
                              )}
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              </AccordionContent>
            </Card>
          </AccordionItem>
        ))}
      </Accordion>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <Header title="My Progress" />
      <main className="flex-1 p-4 md:p-6 space-y-6">
        {renderContent()}
      </main>
    </div>
  );
}
