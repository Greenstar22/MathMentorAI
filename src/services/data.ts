'use client';

import { collection, doc, runTransaction, serverTimestamp, getDocs, query, where, documentId, getCountFromServer, Firestore, limit } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

interface TopicUpdateInfo {
  name: string;
  isNew: boolean;
  newAccuracy: number;
}

export interface GlobalStats {
    name: string;
    totalProblems: number;
    numberCorrect: number;
}

// Function to find the closest matching topic in the global database
export async function findClosestTopic(db: Firestore, topicName: string): Promise<string | null> {
    const statsCollectionRef = collection(db, 'global_topic_stats');
    const normalizedTopicName = topicName.toLowerCase();
    
    try {
        const q = query(statsCollectionRef, where('name', '>=', normalizedTopicName), where('name', '<=', normalizedTopicName + '\uf8ff'), limit(1));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
            const doc = querySnapshot.docs[0];
            const data = doc.data();
            if (data.name.toLowerCase() === normalizedTopicName) {
                return data.name;
            }
        }
        return null;
    } catch (error: any) {
        if (error.code === 'permission-denied') {
            const permissionError = new FirestorePermissionError({
                path: statsCollectionRef.path,
                operation: 'list',
            });
            errorEmitter.emit('permission-error', permissionError);
        }
        return null;
    }
}

// This function updates the global, anonymous statistics for each topic.
export async function updateGlobalTopicStats(
  db: Firestore,
  userId: string,
  topics: TopicUpdateInfo[],
  isCorrect: boolean
): Promise<void> {
  
  runTransaction(db, async (transaction) => {
    // 1. All READS must happen first.
    const docRefsAndSnapshots = await Promise.all(
      topics.map(async (topic) => {
        const docId = topic.name.toLowerCase().replace(/\s+/g, '-');
        const docRef = doc(collection(db, 'global_topic_stats'), docId);
        const snapshot = await transaction.get(docRef);
        return { topic, docRef, snapshot };
      })
    );

    // 2. Now, perform all WRITES.
    for (const { topic, docRef, snapshot } of docRefsAndSnapshots) {
      const userScoreRef = doc(collection(docRef, 'userScores'), userId);

      if (!snapshot.exists()) {
        const requestData = {
          name: topic.name,
          totalProblems: 1,
          numberCorrect: isCorrect ? 1 : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        transaction.set(docRef, requestData);
      } else {
        const requestData = {
          totalProblems: (snapshot.data().totalProblems || 0) + 1,
          numberCorrect: (snapshot.data().numberCorrect || 0) + (isCorrect ? 1 : 0),
          updatedAt: serverTimestamp(),
        };
        transaction.update(docRef, requestData);
      }

      const userScoreData = { accuracy: topic.newAccuracy, userId: userId };
      transaction.set(userScoreRef, userScoreData);
    }
  }).catch((error) => {
    if (error.code === 'permission-denied') {
      const permissionError = new FirestorePermissionError({
        path: 'global_topic_stats/{topicId}',
        operation: 'update',
        requestResourceData: {
            topics: topics.map(t => t.name),
            isCorrect
        },
      });
      errorEmitter.emit('permission-error', permissionError);
    } else {
      throw error;
    }
  });
}

// This function fetches the global statistics for a given list of topics.
export async function getGlobalTopicStats(db: Firestore, topicNames: string[]): Promise<Record<string, GlobalStats>> {
    const statsCollectionRef = collection(db, 'global_topic_stats');
    const results: Record<string, GlobalStats> = {};

    const docIds = topicNames.map(name => name.toLowerCase().replace(/\s+/g, '-')).filter(id => id);

    if (docIds.length === 0) {
        return {};
    }

    try {
        const q = query(statsCollectionRef, where(documentId(), 'in', docIds));
        const querySnapshot = await getDocs(q);

        querySnapshot.forEach((doc) => {
            const data = doc.data() as Omit<GlobalStats, 'name'> & { name: string };
            results[data.name] = {
                name: data.name,
                totalProblems: data.totalProblems,
                numberCorrect: data.numberCorrect,
            };
        });

        return results;
    } catch (error: any) {
        if (error.code === 'permission-denied') {
            const permissionError = new FirestorePermissionError({
                path: statsCollectionRef.path,
                operation: 'list',
            });
            errorEmitter.emit('permission-error', permissionError);
        }
        throw error;
    }
}


// Fetches the user's percentile for a given topic
export async function getTopicPercentile(db: Firestore, topicName: string, userAccuracy: number): Promise<number> {
    const docId = topicName.toLowerCase().replace(/\s+/g, '-');
    const userScoresRef = collection(db, 'global_topic_stats', docId, 'userScores');

    try {
        const totalCountSnapshot = await getCountFromServer(userScoresRef);
        const totalUsers = totalCountSnapshot.data().count;

        if (totalUsers <= 1) {
            return 100;
        }

        const q = query(userScoresRef, where('accuracy', '<', userAccuracy));
        const lowerCountSnapshot = await getCountFromServer(q);
        const usersWithLowerScore = lowerCountSnapshot.data().count;
        
        const percentile = Math.round((usersWithLowerScore / totalUsers) * 100);
        return percentile;

    } catch (error: any) {
        if (error.code === 'permission-denied') {
            const permissionError = new FirestorePermissionError({
                path: userScoresRef.path,
                operation: 'list',
            });
            errorEmitter.emit('permission-error', permissionError);
        }
        return 0;
    }
}