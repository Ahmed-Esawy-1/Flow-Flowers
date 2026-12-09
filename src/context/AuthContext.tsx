'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { BOOTSTRAPPED_OWNER_EMAILS } from '../config/ownerEmails';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types';
import { sanitizeMultiline, sanitizePhone, sanitizeText, sanitizeUrl } from '../utils/sanitizer';

const BOOTSTRAPPED_OWNERS = BOOTSTRAPPED_OWNER_EMAILS;

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  hasPasswordProvider: boolean;
  getIdToken: () => Promise<string | null>;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  linkPasswordToAccount: (newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  updateMyProfile: (data: {
    displayName: string;
    phone: string;
    defaultAddress: string;
    photoURL?: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [providerIds, setProviderIds] = useState<string[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setProviderIds(user ? user.providerData.map((p) => p.providerId) : []);
      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const emailLower = (user.email || '').toLowerCase();
        const isBootOwner = user.emailVerified && BOOTSTRAPPED_OWNERS.includes(emailLower);

        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          const resolvedRole: UserRole = isBootOwner ? 'owner' : data.role;
          setProfile({ ...data, uid: user.uid, role: resolvedRole });
        } else {
          const initialRole: UserRole = isBootOwner ? 'owner' : 'user';
          const newProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: sanitizeText(user.displayName || user.email?.split('@')[0] || 'عميل Flow', 120),
            photoURL: sanitizeUrl(user.photoURL || '', 600),
            phone: '',
            defaultAddress: '',
            role: initialRole,
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(newProfile);
        }
      } catch (err) {
        console.error('Profile sync error:', err);
        const emailLower = (user.email || '').toLowerCase();
        const isBootOwner = user.emailVerified && BOOTSTRAPPED_OWNERS.includes(emailLower);
        setProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'عميل Flow',
          photoURL: user.photoURL || '',
          role: isBootOwner ? 'owner' : 'user',
        });
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cleanName = sanitizeText(name, 120);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const existingMethods = await fetchSignInMethodsForEmail(auth, normalizedEmail);
      if (existingMethods.includes('google.com') && !existingMethods.includes('password')) {
        throw new Error('AUTH_EXISTS_GOOGLE');
      }
      if (existingMethods.length > 0) {
        throw new Error('AUTH_EXISTS_EMAIL');
      }
    } catch (checkErr) {
      const checkMsg = checkErr instanceof Error ? checkErr.message : '';
      if (checkMsg === 'AUTH_EXISTS_GOOGLE' || checkMsg === 'AUTH_EXISTS_EMAIL') {
        throw checkErr;
      }
      // Continue if Firebase email-enumeration-protection blocks pre-lookup;
      // createUserWithEmailAndPassword enforces uniqueness server-side.
    }

    const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Ignore if email verification dispatch is throttled
    }
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const linkPasswordToAccount = async (newPassword: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error('يجب تسجيل الدخول أولاً');
    }
    const credential = EmailAuthProvider.credential(currentUser.email, newPassword);
    try {
      await linkWithCredential(currentUser, credential);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        await reauthenticateWithPopup(currentUser, googleProvider);
        await linkWithCredential(currentUser, credential);
      } else {
        throw err;
      }
    }
    setProviderIds(currentUser.providerData.map((p) => p.providerId));
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const getIdToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  const updateMyProfile = async (data: {
    displayName: string;
    phone: string;
    defaultAddress: string;
    photoURL?: string;
  }) => {
    if (!firebaseUser) throw new Error('يجب تسجيل الدخول أولاً');
    const cleanDisplayName = sanitizeText(data.displayName, 120);
    const cleanPhone = sanitizePhone(data.phone);
    const cleanAddress = sanitizeMultiline(data.defaultAddress, 400);
    const cleanPhoto =
      data.photoURL !== undefined ? sanitizeUrl(data.photoURL, 600) : profile?.photoURL || '';

    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: cleanDisplayName || profile?.displayName || 'عميل Flow',
        phone: cleanPhone,
        defaultAddress: cleanAddress,
        photoURL: cleanPhoto,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: cleanDisplayName || prev.displayName,
              phone: cleanPhone,
              defaultAddress: cleanAddress,
              photoURL: cleanPhoto,
            }
          : prev
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const isOwner = Boolean(
    firebaseUser?.emailVerified &&
      (profile?.role === 'owner' ||
        BOOTSTRAPPED_OWNERS.includes((firebaseUser?.email || '').toLowerCase()))
  );

  const isAdmin = Boolean(
    isOwner || (firebaseUser?.emailVerified && profile?.role === 'admin')
  );

  const hasPasswordProvider = providerIds.includes('password');

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        isOwner,
        isAdmin,
        hasPasswordProvider,
        getIdToken,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendPasswordReset,
        linkPasswordToAccount,
        resendVerificationEmail,
        logout,
        updateMyProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
