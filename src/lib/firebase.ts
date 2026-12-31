import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Language, ProjectCategory, ProjectItem } from '@/src/types';

const app = initializeApp(firebaseConfig);
// Pass explicit firestoreDatabaseId so we always connect to the provisioned Enterprise database.
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export function safeId(prefix = 'cx'): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

// Auth wrappers
export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim().slice(0, 120) });
  }
  return cred;
}

export async function resetPassword(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function logOutUser() {
  return signOut(auth);
}

// User profile persistence
export async function upsertUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  language?: Language;
  theme?: 'dark' | 'light';
  photoURL?: string;
}) {
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: params.uid,
        email: params.email.slice(0, 200),
        displayName: (params.displayName || 'Creator').slice(0, 120),
        language: params.language ?? 'en',
        theme: params.theme ?? 'dark',
        photoURL: (params.photoURL || '').slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const updates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (params.language) updates.language = params.language;
      if (params.theme) updates.theme = params.theme;
      if (params.displayName) updates.displayName = params.displayName.slice(0, 120);
      await updateDoc(ref, updates);
    }
  } catch (error) {
    // Non-blocking warning if user is unverified email account
    console.warn('Profile sync skipped or failed:', error);
  }
}

export async function getUserProfile(uid: string): Promise<{ language?: Language; theme?: 'dark' | 'light' } | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as { language?: Language; theme?: 'dark' | 'light' };
    return data;
  } catch (error) {
    console.warn('Could not read user profile:', error);
    return null;
  }
}

export async function saveUserLanguagePref(uid: string, language: Language) {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, { language, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// Projects CRUD (strictly user-owned)
function mapProjectDoc(id: string, data: Record<string, unknown>): ProjectItem {
  const toIso = (val: unknown) => {
    if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate().toISOString();
    }
    if (typeof val === 'string') return val;
    return new Date().toISOString();
  };

  return {
    id,
    userId: String(data.userId || ''),
    title: String(data.title || 'Untitled Project'),
    category: (data.category as ProjectCategory) || 'website',
    language: (data.language as Language) || 'en',
    prompt: String(data.prompt || ''),
    favorite: Boolean(data.favorite),
    thumbnailUrl: data.thumbnailUrl ? String(data.thumbnailUrl) : undefined,
    summary: data.summary ? String(data.summary) : undefined,
    payloadJson: String(data.payloadJson || '{}'),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function listMyProjects(uid: string): Promise<ProjectItem[]> {
  const path = 'projects';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapProjectDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    // Fallback without orderBy if index isn't ready yet
    try {
      const q2 = query(collection(db, path), where('userId', '==', uid), limit(100));
      const snap = await getDocs(q2);
      return snap.docs
        .map((d) => mapProjectDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, path);
    }
  }
}

export async function saveProjectToFirestore(params: {
  id?: string;
  userId: string;
  title: string;
  category: ProjectCategory;
  language: Language;
  prompt: string;
  favorite?: boolean;
  thumbnailUrl?: string;
  summary?: string;
  payload: unknown;
}): Promise<ProjectItem> {
  const id = params.id && ID_REGEX.test(params.id) ? params.id.slice(0, 128) : safeId(params.category.slice(0, 4));
  const payloadJson = JSON.stringify(params.payload ?? {}).slice(0, 580000);
  const path = `projects/${id}`;
  const ref = doc(db, 'projects', id);
  const nowIso = new Date().toISOString();

  const docData = {
    id,
    userId: params.userId,
    title: (params.title || 'Untitled Project').trim().slice(0, 160),
    category: params.category,
    language: params.language,
    prompt: (params.prompt || '').slice(0, 4000),
    favorite: Boolean(params.favorite),
    thumbnailUrl: (params.thumbnailUrl || '').slice(0, 500),
    summary: (params.summary || '').slice(0, 600),
    payloadJson,
  };

  try {
    if (params.id) {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, {
          title: docData.title,
          language: docData.language,
          prompt: docData.prompt,
          favorite: docData.favorite,
          thumbnailUrl: docData.thumbnailUrl,
          summary: docData.summary,
          payloadJson: docData.payloadJson,
          updatedAt: serverTimestamp(),
        });
        return {
          ...docData,
          createdAt: String((existing.data() as { createdAt?: string }).createdAt || nowIso),
          updatedAt: nowIso,
        };
      }
    }
    await setDoc(ref, {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...docData,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, params.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function renameProjectInFirestore(id: string, title: string) {
  const path = `projects/${id}`;
  try {
    await updateDoc(doc(db, 'projects', id), {
      title: title.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFavoriteInFirestore(id: string, favorite: boolean) {
  const path = `projects/${id}`;
  try {
    await updateDoc(doc(db, 'projects', id), {
      favorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectFromFirestore(id: string) {
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logGenerationHistory(params: {
  userId: string;
  tool: string;
  language: Language;
  prompt: string;
  status: 'success' | 'failed';
}) {
  const id = safeId('hist');
  try {
    await setDoc(doc(db, 'generationHistory', id), {
      userId: params.userId,
      tool: params.tool.slice(0, 64),
      language: params.language,
      prompt: params.prompt.slice(0, 1900),
      status: params.status,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Generation history write skipped:', error);
  }
}
