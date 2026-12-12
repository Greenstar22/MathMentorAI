'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Header } from '@/components/header';
import { useFirebase } from '@/hooks/use-firebase-context';
import { Skeleton } from '@/components/ui/skeleton';
import { LogIn, CheckCircle2, XCircle, Calculator, Target } from 'lucide-react';
import { useMemo } from 'react';

export default function AccountPage() {
  const { user, authLoading, signInWithGoogle, signOut, progress } = useFirebase();

  const stats = useMemo(() => {
    const totalProblems = progress.reduce(
      (acc, broad) =>
        acc +
        broad.specificTopics.reduce((sAcc, spec) => sAcc + spec.totalProblems, 0),
      0
    );
    const totalCorrect = progress.reduce(
      (acc, broad) =>
        acc +
        broad.specificTopics.reduce((sAcc, spec) => sAcc + spec.numberCorrect, 0),
      0
    );
    const totalWrong = totalProblems - totalCorrect;
    const accuracy =
      totalProblems > 0 ? Math.round((totalCorrect / totalProblems) * 100) : 0;

    return { totalProblems, totalCorrect, totalWrong, accuracy };
  }, [progress]);

  const renderContent = () => {
    if (authLoading) {
      return (
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      );
    }

    if (!user || user.isAnonymous) {
      return (
        <Card className="max-w-md mx-auto">
          <CardHeader className="text-center">
            <CardTitle>Welcome!</CardTitle>
            <CardDescription>
              Sign in with a permanent account to save your progress and access
              your profile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={signInWithGoogle} className="w-full">
              <LogIn className="mr-2 h-4 w-4" />
              Sign in with Google
            </Button>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>
              Your personal details from your Google account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20">
                <AvatarImage src={user.photoURL || ''} />
                <AvatarFallback>
                  {user.displayName?.charAt(0) || user.email?.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold text-lg">{user.displayName}</p>
                <p className="text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <Button onClick={signOut} variant="outline" className="w-full sm:w-auto">
              Sign Out
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>My Learning Statistics</CardTitle>
            <CardDescription>
              Overview of your activity and performance.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center p-4 border rounded-lg bg-muted/30">
                <Calculator className="h-5 w-5 mb-2 text-primary" />
                <span className="text-2xl font-bold">{stats.totalProblems}</span>
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                  Scanned
                </span>
              </div>
              <div className="flex flex-col items-center p-4 border rounded-lg bg-muted/30">
                <Target className="h-5 w-5 mb-2 text-accent-foreground" />
                <span className="text-2xl font-bold">{stats.accuracy}%</span>
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                  Accuracy
                </span>
              </div>
              <div className="flex flex-col items-center p-4 border rounded-lg bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800">
                <CheckCircle2 className="h-5 w-5 mb-2 text-green-600 dark:text-green-400" />
                <span className="text-2xl font-bold text-green-700 dark:text-green-300">
                  {stats.totalCorrect}
                </span>
                <span className="text-xs text-green-600/70 dark:text-green-400/70 uppercase tracking-wider font-medium">
                  Correct
                </span>
              </div>
              <div className="flex flex-col items-center p-4 border rounded-lg bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800">
                <XCircle className="h-5 w-5 mb-2 text-destructive" />
                <span className="text-2xl font-bold text-destructive">
                  {stats.totalWrong}
                </span>
                <span className="text-xs text-destructive/70 uppercase tracking-wider font-medium">
                  Incorrect
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <Header title="Account" />
      <main className="flex-1 p-4 md:p-6 space-y-6">{renderContent()}</main>
    </div>
  );
}
