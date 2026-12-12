import { Button } from '@/components/ui/button';
import { Header } from '@/components/header';
import Link from 'next/link';
import Image from 'next/image';

export default function Home() {
  return (
    <div className="flex flex-col h-full">
      <Header title="Home" />
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <h1 className="text-4xl md:text-5xl font-bold font-headline tracking-tight text-primary-foreground/90">
              Unlock Your Math Potential with AI
            </h1>
            <p className="text-lg text-muted-foreground">
              Welcome to MathMentor AI. Snap a picture of your handwritten math
              work, and our intelligent tutor will analyze it, provide scores on
              key topics, and help you understand your strengths and weaknesses.
            </p>
            <Button asChild size="lg" className="mt-4">
              <Link href="/analyze">Analyze Your Work</Link>
            </Button>
          </div>
          <div>
            <Image
              src="https://placehold.co/600x400.png"
              alt="Illustration of a person studying math"
              width={600}
              height={400}
              className="rounded-lg shadow-2xl"
              data-ai-hint="math learning"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
