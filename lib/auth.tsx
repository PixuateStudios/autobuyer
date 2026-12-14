import { GUEST_STORAGE_KEY } from "@/lib/guest";

export const SETUP_BUDGET_KEY = "carloop.setupBudget";
import { auth } from "@/lib/firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type AuthContextValue = {
  user: User | null;
  guest: boolean;
  ready: boolean;
  canBrowse: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (firstName: string, lastName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  enterGuest: () => Promise<void>;
  exitGuest: () => Promise<void>;
  needsBudgetSetup: boolean;
  clearBudgetSetup: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

let guestFlag = false;
let setupFlag = false;

export function peekGuest() {
  return guestFlag;
}

export function peekBudgetSetup() {
  return setupFlag;
}

let notifyBudgetSetup: (() => void) | null = null;

export async function markBudgetSetup() {
  setupFlag = true;
  await AsyncStorage.setItem(SETUP_BUDGET_KEY, "1");
  notifyBudgetSetup?.();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [guest, setGuest] = useState(false);
  const [needsBudgetSetup, setNeedsBudgetSetup] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    notifyBudgetSetup = () => setNeedsBudgetSetup(true);
    return () => {
      notifyBudgetSetup = null;
    };
  }, []);

  useEffect(() => {
    let generation = 0;
    const unsub = onAuthStateChanged(auth, (next) => {
      const ticket = ++generation;
      void (async () => {
        if (next) {
          guestFlag = false;
          await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
          if (ticket !== generation) return;
          setGuest(false);
          const pending = await AsyncStorage.getItem(SETUP_BUDGET_KEY);
          if (ticket !== generation) return;
          setupFlag = pending === "1" || setupFlag;
          setNeedsBudgetSetup(setupFlag);
          setUser(next);
        } else {
          const stored = await AsyncStorage.getItem(GUEST_STORAGE_KEY);
          if (ticket !== generation) return;
          guestFlag = stored === "1";
          setGuest(guestFlag);
          setupFlag = false;
          setNeedsBudgetSetup(false);
          setUser(null);
        }
        if (ticket === generation) setReady(true);
      })();
    });
    return unsub;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      guest,
      ready,
      needsBudgetSetup: needsBudgetSetup || setupFlag,
      canBrowse: !!user || guest || guestFlag,
      login: async (email, password) => {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      },
      register: async (firstName, lastName, email, password) => {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const trimmed = `${firstName.trim()} ${lastName.trim()}`.trim();
        if (trimmed) {
          await updateProfile(cred.user, { displayName: trimmed });
          await cred.user.reload();
        }
        setupFlag = true;
        await AsyncStorage.setItem(SETUP_BUDGET_KEY, "1");
        setNeedsBudgetSetup(true);
        setUser(auth.currentUser);
      },
      logout: async () => {
        guestFlag = false;
        await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
        setGuest(false);
        await signOut(auth);
      },
      enterGuest: async () => {
        guestFlag = true;
        setGuest(true);
        await AsyncStorage.setItem(GUEST_STORAGE_KEY, "1");
      },
      exitGuest: async () => {
        guestFlag = false;
        await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
        setGuest(false);
      },
      clearBudgetSetup: async () => {
        setupFlag = false;
        await AsyncStorage.removeItem(SETUP_BUDGET_KEY);
        setNeedsBudgetSetup(false);
      },
    }),
    [user, guest, ready, needsBudgetSetup]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}

export function displayNameFor(user: User | null) {
  if (!user) {
    return "Buyer";
  }
  if (user.displayName?.trim()) {
    return user.displayName.trim();
  }
  if (user.email) {
    return user.email.split("@")[0];
  }
  return "Buyer";
}
