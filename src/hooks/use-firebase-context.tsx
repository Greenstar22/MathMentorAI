'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  signInAnonymously,
  User,
} from 'firebase/auth';
import { initializeApp, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import {
  updateGlobalTopicStats,
  getGlobalTopicStats,
  type GlobalStats,
  getTopicPercentile,
  findClosestTopic,
} from '@/services/data';
import { firebaseConfig } from '@/lib/firebase';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

// --- Singleton Firebase Initialization ---
let app: FirebaseApp;
let auth: Auth;
let db: Firestore;

try {
  app = getApp();
} catch (e) {
  app = initializeApp(firebaseConfig);
}
auth = getAuth(app);
db = getFirestore(app);

// --- Data Structures ---

export interface SpecificTopicProgress {
  name: string;
  totalProblems: number;
  numberCorrect: number;
}

export interface BroadTopicProgress {
  name: string;
  specificTopics: SpecificTopicProgress[];
}

export type ProgressData = BroadTopicProgress[];

export { type GlobalStats };


// --- Context Definition ---

interface FirebaseContextType {
  // Auth
  user: User | null;
  authLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;

  // Progress
  progress: ProgressData;
  progressLoading: boolean;
  updateProgress: (
    topics: { broadTopic: string; specificTopics: string[] } | undefined,
    isCorrect: boolean
  ) => Promise<void>;
  getProgress: () => ProgressData;
  fetchGlobalStats: (
    topicNames: string[]
  ) => Promise<Record<string, GlobalStats>>;
  fetchUserPercentile: (
    topicName: string,
    userAccuracy: number
  ) => Promise<number>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(
  undefined
);


// --- Provider Component ---

export function FirebaseProvider({ children }: { children: ReactNode }) {
  // --- Auth State ---
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development' && auth.config.authDomain) {
      const domain = auth.config.authDomain;
      if (domain && !domain.includes(location.hostname)) {
          // @ts-ignore
          auth.config.authorizedDomains = [...(auth.config.authorizedDomains || []), location.hostname];
      }
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
      } else {
        signInAnonymously(auth).catch(() => {});
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error('Error signing in with Google', error);
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error('Error signing out', error);
    }
  };

  // --- Progress State ---
  const [progress, setProgress] = useState<ProgressData>([]);
  const [progressLoading, setProgressLoading] = useState(true);

  const getProgressStorageKey = useCallback(() => {
    if (!user || user.isAnonymous) return null;
    return `mathMentorProgress_${user.uid}`;
  }, [user]);

  const getProgress = useCallback(() => {
    const storageKey = getProgressStorageKey();
    if (!storageKey) {
        setProgress([]);
        setProgressLoading(false);
        return [];
    };

    try {
      const item = window.localStorage.getItem(storageKey);
      const data = item ? JSON.parse(item) : [];
      setProgress(data);
      setProgressLoading(false);
      return data;
    } catch (error) {
      setProgressLoading(false);
      return [];
    }
  }, [getProgressStorageKey]);

  useEffect(() => {
    if (user) {
      setProgressLoading(true);
      getProgress();
    } else {
      setProgress([]);
      setProgressLoading(false);
    }
  }, [user, getProgress]);

  const saveProgress = (data: ProgressData) => {
    const storageKey = getProgressStorageKey();
    if (!storageKey) return;
    try {
      const dataString = JSON.stringify(data);
      window.localStorage.setItem(storageKey, dataString);
      setProgress(data);
    } catch (error) {
      console.error('Failed to save progress data to localStorage', error);
    }
  };

  const updateProgress = useCallback(
    async (
      topics: { broadTopic: string; specificTopics: string[] } | undefined,
      isCorrect: boolean
    ) => {
      const userId = user?.uid;
      if (!userId || user.isAnonymous || !topics) {
        return;
      }

      let currentProgress = getProgress();
      const { broadTopic, specificTopics } = topics;

      let broadTopicMatch = currentProgress.find(
        (bt) => bt.name.toLowerCase() === broadTopic.toLowerCase()
      );

      if (!broadTopicMatch) {
        broadTopicMatch = { name: broadTopic, specificTopics: [] };
        currentProgress.push(broadTopicMatch);
      }

      const topicsToUpdateInDb: {
        name: string;
        isNew: boolean;
        newAccuracy: number;
      }[] = [];

      for (const specificTopicName of specificTopics) {
        let specificTopicMatch = broadTopicMatch!.specificTopics.find(
          (st) => st.name.toLowerCase() === specificTopicName.toLowerCase()
        );

        if (!specificTopicMatch) {
          const closestTopic = await findClosestTopic(db, specificTopicName);
          const finalTopicName = closestTopic || specificTopicName;

          specificTopicMatch = {
            name: finalTopicName,
            totalProblems: 0,
            numberCorrect: 0,
          };
          broadTopicMatch!.specificTopics.push(specificTopicMatch);

          topicsToUpdateInDb.push({
            name: finalTopicName,
            isNew: !closestTopic,
            newAccuracy: 0,
          });
        } else {
          topicsToUpdateInDb.push({
            name: specificTopicMatch.name,
            isNew: false,
            newAccuracy: 0,
          });
        }

        specificTopicMatch.totalProblems += 1;
        if (isCorrect) {
          specificTopicMatch.numberCorrect += 1;
        }

        const topicInDbUpdate = topicsToUpdateInDb.find(
          (t) => t.name === specificTopicMatch!.name
        );
        if (topicInDbUpdate) {
          topicInDbUpdate.newAccuracy =
            (specificTopicMatch.numberCorrect /
              specificTopicMatch.totalProblems) *
            100;
        }
      }

      saveProgress(currentProgress);
      updateGlobalTopicStats(db, userId, topicsToUpdateInDb, isCorrect);
    },
    [user, getProgress]
  );

  const fetchGlobalStats = useCallback(
    async (topicNames: string[]): Promise<Record<string, GlobalStats>> => {
      const uniqueTopicNames = [...new Set(topicNames)];
      if (uniqueTopicNames.length === 0) {
        return {};
      }
      return await getGlobalTopicStats(db, uniqueTopicNames);
    },
    []
  );

  const fetchUserPercentile = useCallback(
    async (topicName: string, userAccuracy: number): Promise<number> => {
      return await getTopicPercentile(db, topicName, userAccuracy);
    },
    []
  );

  const value: FirebaseContextType = {
    user,
    authLoading,
    signInWithGoogle,
    signOut,
    progress,
    progressLoading,
    updateProgress,
    getProgress,
    fetchGlobalStats,
    fetchUserPercentile,
  };

  return (
    <FirebaseContext.Provider value={value}>
      {children}
      <FirebaseErrorListener />
    </FirebaseContext.Provider>
  );
}


export function useFirebase() {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return context;
}