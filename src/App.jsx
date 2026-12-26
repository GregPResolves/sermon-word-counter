import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection,
} from 'firebase/firestore';
import {
  QrCode,
  Users,
  Play,
  Square,
  RotateCcw,
  Trophy,
  Eye,
  EyeOff,
  Plus,
  Minus,
  CheckCircle2,
  Lock,
  Sparkles,
  BookOpen,
  Settings,
  Monitor,
  Smartphone,
  Trash2,
  UserPlus,
  Award,
  AlertCircle,
  ChevronRight,
  Copy,
  Check,
  Sliders,
} from 'lucide-react';

// ==========================================
// FIREBASE INITIALIZATION (MANDATORY PATTERN)
// ==========================================
const firebaseConfig = {
  apiKey: 'AIzaSyDx7oa9kpsQYKOgpGoOAaU6tjZ7UokN-qc',
  authDomain: 'sermon-word-counter.firebaseapp.com',
  projectId: 'sermon-word-counter',
  storageBucket: 'sermon-word-counter.firebasestorage.app',
  messagingSenderId: '9472731955',
  appId: '1:9472731955:web:b80f47420ab378091aec46',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'sermon-word-counter';

// Default initial sermon words if no session exists yet
const DEFAULT_SERMON_WORDS = [
  { id: 'w1', text: 'Grace', officialCount: 8 },
  { id: 'w2', text: 'Faith', officialCount: 12 },
  { id: 'w3', text: 'Covenant', officialCount: 5 },
  { id: 'w4', text: 'Redemption', officialCount: 4 },
  { id: 'w5', text: 'Love', officialCount: 15 },
];

const FIRST_NAMES = [
  'Sarah',
  'David',
  'Hannah',
  'Michael',
  'Rachel',
  'Joshua',
  'Esther',
  'Daniel',
  'Ruth',
  'Matthew',
  'Lydia',
  'Andrew',
  'Miriam',
  'Joseph',
  'rebecca',
  'Samuel',
  'Naomi',
  'Caleb',
  'Abigail',
  'Nathan',
  'Deborah',
  'Luke',
  'Martha',
  'Mark',
  ' Chloe',
];
const LAST_NAMES = [
  'Miller',
  'Davis',
  'Wilson',
  'Taylor',
  'Anderson',
  'Thomas',
  'Jackson',
  'White',
  'Harris',
  'Martin',
  'Thompson',
  'Garcia',
  'Martinez',
  'Robinson',
  'Clark',
  'Lewis',
  'Walker',
  'Hall',
  'Allen',
  'Young',
  'King',
  'Wright',
  'Scott',
  'Green',
  'Baker',
];

export default function App() {
  // Auth & User State
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Navigation Role: 'landing' | 'player' | 'admin' | 'stage'
  const [role, setRole] = useState('landing');

  // Shared Firestore Session State
  const [session, setSession] = useState({
    sessionName: 'Sabbath Morning Service',
    roomCode: 'SABBATH',
    status: 'waiting', // 'waiting' | 'live' | 'ended'
    scoringMode: 'total', // 'total' (closest sum) | 'exact' (sum of differences per word)
    words: DEFAULT_SERMON_WORDS,
    revealWinnersOnStage: false,
    updatedAt: Date.now(),
  });

  // All registered players from Firestore
  const [players, setPlayers] = useState([]);

  // Local Player Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [enteredCode, setEnteredCode] = useState('SABBATH');
  const [registrationError, setRegistrationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Admin UI Controls
  const [newWordText, setNewWordText] = useState('');
  const [newWordCount, setNewWordCount] = useState(5);
  const [showPrivateRoster, setShowPrivateRoster] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmResetModal, setConfirmResetModal] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [lastTappedWord, setLastTappedWord] = useState(null);

  // Check URL parameters on mount to auto-route scanning congregation members
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'player') {
        setRole('player');
      }
      if (params.get('room')) {
        setEnteredCode(params.get('room').toUpperCase());
      }
    } catch (e) {
      // Ignore URL parsing issues in restricted environments
    }
  }, []);

  // 1. One-time Firebase Auth Initialization
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (
          typeof __initial_auth_token !== 'undefined' &&
          __initial_auth_token
        ) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Authentication error:', err);
      } finally {
        setAuthLoading(false);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Real-time Firestore Listeners (Session Config + Players Roster)
  useEffect(() => {
    if (!user) return;

    const sessionDocRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'sermon_config',
      'currentSession'
    );
    const playersColRef = collection(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'sermon_players'
    );

    // Listen to current sermon configuration
    const unsubSession = onSnapshot(
      sessionDocRef,
      async (snapshot) => {
        if (snapshot.exists()) {
          setSession(snapshot.data());
        } else {
          // Initialize default session document if none exists
          const initialData = {
            sessionName: 'Sabbath Morning Service',
            roomCode: 'SABBATH',
            status: 'waiting',
            scoringMode: 'total',
            words: DEFAULT_SERMON_WORDS,
            revealWinnersOnStage: false,
            updatedAt: Date.now(),
          };
          try {
            await setDoc(sessionDocRef, initialData);
          } catch (e) {
            console.error('Failed to initialize session config:', e);
          }
        }
      },
      (err) => console.error('Session listener error:', err)
    );

    // Listen to all congregation players
    const unsubPlayers = onSnapshot(
      playersColRef,
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        setPlayers(list);
      },
      (err) => console.error('Players listener error:', err)
    );

    return () => {
      unsubSession();
      unsubPlayers();
    };
  }, [user]);

  // Identify current player's own record from Firestore
  const currentPlayer = useMemo(() => {
    if (!user) return null;
    return players.find((p) => p.id === user.uid) || null;
  }, [players, user]);

  // Synchronize local form fields if player already registered previously
  useEffect(() => {
    if (currentPlayer) {
      setFirstName(currentPlayer.firstName || '');
      setLastName(currentPlayer.lastName || '');
    }
  }, [currentPlayer]);

  // ==========================================
  // WINNER & ACCURACY CALCULATION ENGINE
  // ==========================================
  const officialTotalWords = useMemo(() => {
    return (session.words || []).reduce(
      (acc, w) => acc + (Number(w.officialCount) || 0),
      0
    );
  }, [session.words]);

  const evaluatedPlayers = useMemo(() => {
    if (!players.length) return [];
    const words = session.words || [];

    return players
      .map((player) => {
        const counts = player.counts || {};
        let playerTotal = 0;
        let wordByWordDiff = 0;

        words.forEach((w) => {
          const pCount = Number(counts[w.id]) || 0;
          const actual = Number(w.officialCount) || 0;
          playerTotal += pCount;
          wordByWordDiff += Math.abs(pCount - actual);
        });

        const totalDiff = Math.abs(playerTotal - officialTotalWords);
        // Primary score error based on Pastor's chosen scoring mode
        const primaryDiff =
          session.scoringMode === 'exact' ? wordByWordDiff : totalDiff;

        return {
          ...player,
          playerTotal,
          totalDiff,
          wordByWordDiff,
          primaryDiff,
          isExactMatch: primaryDiff === 0,
        };
      })
      .sort((a, b) => {
        if (a.primaryDiff !== b.primaryDiff)
          return a.primaryDiff - b.primaryDiff;
        if (a.wordByWordDiff !== b.wordByWordDiff)
          return a.wordByWordDiff - b.wordByWordDiff;
        return (a.joinedAt || 0) - (b.joinedAt || 0);
      });
  }, [players, session.words, session.scoringMode, officialTotalWords]);

  // Extract all tied winners with the minimum primary difference
  const winners = useMemo(() => {
    if (evaluatedPlayers.length === 0) return [];
    const bestDiff = evaluatedPlayers[0].primaryDiff;
    return evaluatedPlayers.filter((p) => p.primaryDiff === bestDiff);
  }, [evaluatedPlayers]);

  // ==========================================
  // PLAYER ACTIONS (CONGREGATION VIEW)
  // ==========================================
  const handleRegisterPlayer = async (e) => {
    e.preventDefault();
    if (!user) return;

    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();

    if (!cleanFirst || !cleanLast) {
      setRegistrationError(
        'Please enter both your First and Last Name so we know who wins!'
      );
      return;
    }

    setIsSubmitting(true);
    setRegistrationError('');

    try {
      const playerRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'sermon_players',
        user.uid
      );
      const initialCounts = {};
      (session.words || []).forEach((w) => {
        initialCounts[w.id] = 0;
      });

      await setDoc(playerRef, {
        firstName: cleanFirst,
        lastName: cleanLast,
        counts: initialCounts,
        joinedAt: Date.now(),
        isDemo: false,
      });
    } catch (err) {
      console.error('Error registering player:', err);
      setRegistrationError('Could not join right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdjustPlayerWord = async (wordId, delta) => {
    if (!user || !currentPlayer || session.status !== 'live') return;

    const currentVal = Number(currentPlayer.counts?.[wordId]) || 0;
    const nextVal = Math.max(0, currentVal + delta);

    // Visual pulse feedback
    setLastTappedWord(wordId);
    setTimeout(() => setLastTappedWord(null), 200);

    try {
      const playerRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'sermon_players',
        user.uid
      );
      await updateDoc(playerRef, {
        [`counts.${wordId}`]: nextVal,
        lastUpdated: Date.now(),
      });
    } catch (err) {
      console.error('Failed to update word count:', err);
    }
  };

  // ==========================================
  // PASTOR / ADMIN ACTIONS
  // ==========================================
  const updateSessionConfig = async (updates) => {
    if (!user) return;
    try {
      const sessionDocRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'sermon_config',
        'currentSession'
      );
      await updateDoc(sessionDocRef, {
        ...updates,
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error('Error updating session config:', err);
    }
  };

  const handleAddWord = async (e) => {
    e.preventDefault();
    const trimmed = newWordText.trim();
    if (!trimmed) return;

    const newWord = {
      id: 'w_' + Date.now(),
      text: trimmed,
      officialCount: Math.max(0, Number(newWordCount) || 0),
    };

    const updatedWords = [...(session.words || []), newWord];
    await updateSessionConfig({ words: updatedWords });
    setNewWordText('');
    setNewWordCount(5);
  };

  const handleRemoveWord = async (wordId) => {
    const updatedWords = (session.words || []).filter((w) => w.id !== wordId);
    await updateSessionConfig({ words: updatedWords });
  };

  const handleAdjustOfficialCount = async (wordId, delta) => {
    const updatedWords = (session.words || []).map((w) => {
      if (w.id === wordId) {
        return {
          ...w,
          officialCount: Math.max(0, (Number(w.officialCount) || 0) + delta),
        };
      }
      return w;
    });
    await updateSessionConfig({ words: updatedWords });
  };

  const handleSetOfficialCountDirect = async (wordId, value) => {
    const num = Math.max(0, parseInt(value, 10) || 0);
    const updatedWords = (session.words || []).map((w) => {
      if (w.id === wordId) {
        return { ...w, officialCount: num };
      }
      return w;
    });
    await updateSessionConfig({ words: updatedWords });
  };

  // Simulate Demo Congregation Players (Up to 75 concurrent users + guaranteed ties)
  const handleSimulatePlayers = async (countToCreate = 15) => {
    if (!user || simulating) return;
    setSimulating(true);
    try {
      const words = session.words || [];
      const currentTotal = players.length;
      const slotsAvailable = Math.max(0, 75 - currentTotal);
      const numToAdd = Math.min(countToCreate, slotsAvailable || countToCreate);

      const promises = [];
      for (let i = 0; i < numToAdd; i++) {
        const randomFirst =
          FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
        const randomLast =
          LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
        const demoId = `demo_${Date.now()}_${i}`;
        const demoCounts = {};

        // Make the first 2 simulated players tie closely or exactly with the Pastor's count
        const makeExactTie = i < 2;

        words.forEach((w) => {
          const official = Number(w.officialCount) || 5;
          if (makeExactTie) {
            demoCounts[w.id] = official;
          } else {
            // Random offset between -3 and +3 around official count
            const offset = Math.floor(Math.random() * 7) - 3;
            demoCounts[w.id] = Math.max(0, official + offset);
          }
        });

        const docRef = doc(
          db,
          'artifacts',
          appId,
          'public',
          'data',
          'sermon_players',
          demoId
        );
        promises.push(
          setDoc(docRef, {
            firstName: randomFirst,
            lastName: randomLast,
            counts: demoCounts,
            joinedAt: Date.now() - Math.floor(Math.random() * 60000),
            isDemo: true,
          })
        );
      }

      await Promise.all(promises);
    } catch (err) {
      console.error('Error simulating players:', err);
    } finally {
      setSimulating(false);
    }
  };

  // Reset all player records and set game back to lobby
  const handleResetGame = async () => {
    if (!user) return;
    try {
      const deletePromises = players.map((p) =>
        deleteDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'sermon_players', p.id)
        )
      );
      await Promise.all(deletePromises);
      await updateSessionConfig({
        status: 'waiting',
        revealWinnersOnStage: false,
      });
      setConfirmResetModal(false);
    } catch (err) {
      console.error('Error resetting session:', err);
    }
  };

  // Build QR code URL pointing to Player View
  const joinUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? window.location.origin + window.location.pathname
        : 'https://sermon-counter.app';
    return `${base}?mode=player&room=${encodeURIComponent(
      session.roomCode || 'SABBATH'
    )}`;
  }, [session.roomCode]);

  const handleCopyJoinLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-slate-300 font-medium">
          Connecting to Sanctuary Live Server...
        </p>
      </div>
    );
  }

  // ==========================================
  // VIEW 1: STAGE PROJECTOR VIEW (QR & WINNER BANNER)
  // ==========================================
  if (role === 'stage') {
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=12&data=${encodeURIComponent(
      joinUrl
    )}`;

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white flex flex-col justify-between p-6 md:p-12 select-none">
        {/* Top Stage Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-lg">
              <BookOpen className="w-8 h-8" />
            </div>
            <div>
              <span className="text-xs uppercase tracking-widest text-amber-400 font-bold block">
                Interactive Sermon Experience
              </span>
              <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
                {session.sessionName || 'Sermon Word Counter'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Live Player Count Badge (Privacy-safe: only shows total count) */}
            <div className="bg-white/10 backdrop-blur-md border border-white/15 px-6 py-3 rounded-2xl flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
              <Users className="w-6 h-6 text-amber-300" />
              <div>
                <span className="text-2xl md:text-3xl font-black text-white">
                  {players.length}
                </span>
                <span className="text-slate-300 text-sm md:text-base ml-2 font-medium">
                  / 75 Players Joined
                </span>
              </div>
            </div>

            <button
              onClick={() => setRole('admin')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 px-4 py-3 rounded-xl text-sm font-semibold border border-white/10 transition flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              Exit Stage View
            </button>
          </div>
        </div>

        {/* Main Center Stage Content */}
        {session.revealWinnersOnStage ? (
          /* CELEBRATORY WINNER REVEAL SCREEN */
          <div className="my-auto py-8 flex flex-col items-center text-center max-w-5xl mx-auto w-full animate-fadeIn">
            <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold text-sm uppercase tracking-widest mb-6">
              <Sparkles className="w-5 h-5" />
              Official Sermon Results Announced!
            </div>

            <Trophy className="w-24 h-24 text-amber-400 drop-shadow-[0_0_25px_rgba(251,191,36,0.5)] mb-4" />

            <h2 className="text-4xl md:text-6xl font-black text-white mb-3">
              {winners.length > 1
                ? `We Have a ${winners.length}-Way Tie!`
                : 'Sermon Word Counter Winner!'}
            </h2>

            <p className="text-xl text-slate-300 mb-8">
              Pastor&apos;s Official Total Word Count:{' '}
              <span className="font-black text-amber-400 text-2xl">
                {officialTotalWords} Words
              </span>
            </p>

            {/* Official Breakdown Pills */}
            <div className="flex flex-wrap justify-center gap-3 mb-10">
              {(session.words || []).map((w) => (
                <div
                  key={w.id}
                  className="bg-white/10 border border-white/15 px-5 py-2.5 rounded-xl flex items-center gap-3"
                >
                  <span className="text-slate-200 font-semibold text-lg">
                    {w.text}:
                  </span>
                  <span className="bg-amber-400 text-slate-950 font-black px-3 py-0.5 rounded-lg text-lg">
                    {w.officialCount}
                  </span>
                </div>
              ))}
            </div>

            {/* Winner Cards (Supports Single or Multiple Tied Winners) */}
            {winners.length === 0 ? (
              <div className="bg-white/5 border border-white/10 rounded-3xl p-8 text-slate-400">
                No player submissions recorded for this session.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full justify-center">
                {winners.map((win) => (
                  <div
                    key={win.id}
                    className="bg-gradient-to-b from-amber-500/25 to-amber-600/10 border-2 border-amber-400 rounded-3xl p-6 shadow-2xl flex flex-col items-center relative overflow-hidden"
                  >
                    <div className="bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full mb-3 flex items-center gap-1">
                      <Award className="w-4 h-4" />
                      {win.primaryDiff === 0
                        ? 'Exact Count Match!'
                        : `Closest Count (Off by ${win.primaryDiff})`}
                    </div>
                    <h3 className="text-3xl font-extrabold text-white tracking-tight mb-2">
                      {win.firstName} {win.lastName}
                    </h3>
                    <p className="text-amber-200 font-semibold text-lg">
                      Recorded Total:{' '}
                      <span className="font-black text-white">
                        {win.playerTotal}
                      </span>{' '}
                      words
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* QR SCAN & LIVE SERMON WORDS DISPLAY */
          <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center max-w-7xl mx-auto w-full py-6">
            {/* Left Column: Giant Scannable QR Code */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="bg-white p-6 rounded-3xl shadow-[0_0_50px_rgba(255,255,255,0.15)] border-4 border-amber-400 relative">
                <img
                  src={qrImageUrl}
                  alt="Scan to join Sermon Word Counter"
                  className="w-64 h-64 md:w-80 md:h-80 object-contain rounded-xl"
                />
                <div className="mt-4 text-center">
                  <span className="inline-block bg-slate-900 text-amber-400 font-black tracking-widest text-sm px-4 py-1.5 rounded-full uppercase">
                    Room Code: {session.roomCode || 'SABBATH'}
                  </span>
                </div>
              </div>
              <p className="text-slate-300 text-center mt-4 text-sm md:text-base max-w-sm">
                Open your phone camera and point it at the QR code above to join
                privately!
              </p>
            </div>

            {/* Right Column: Instructions & Today's Target Words */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 font-semibold text-sm">
                  {session.status === 'waiting' &&
                    'Step 1: Scan the QR Code & Enter Your Name'}
                  {session.status === 'live' &&
                    'LIVE NOW: Listen Closely & Tap Every Time You Hear a Word!'}
                  {session.status === 'ended' &&
                    'Sermon Complete: Calculating Closest Counts...'}
                </div>

                <h2 className="text-4xl md:text-5xl font-black leading-tight">
                  Listen for Today&apos;s Key Sermon Words!
                </h2>
                <p className="text-lg md:text-xl text-slate-300 leading-relaxed">
                  Every time Pastor speaks one of the words below during
                  today&apos;s message, tap it on your phone. The person(s)
                  closest to the official count at the end wins!
                </p>
              </div>

              {/* Target Words Showcase */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-4">
                  Today&apos;s Target Words ({session.words?.length || 0})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {(session.words || []).map((word, idx) => (
                    <div
                      key={word.id}
                      className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-5 flex items-center gap-3 shadow-lg"
                    >
                      <span className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-300 font-black flex items-center justify-center text-sm">
                        {idx + 1}
                      </span>
                      <span className="text-xl md:text-2xl font-bold text-white truncate">
                        {word.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Privacy Note on Stage */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex items-center gap-3 text-slate-300 text-sm">
                <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>
                  <strong>100% Private Gameplay:</strong> Your name and live
                  score are never shown to other players during the sermon.
                  Multiple tied winners are supported!
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Stage Footer */}
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-4">
          <div>
            Status:{' '}
            <span className="font-bold text-white uppercase">
              {session.status === 'waiting'
                ? 'Waiting for Congregation'
                : session.status === 'live'
                ? 'Sermon Live - Counting Active'
                : 'Counting Locked'}
            </span>
          </div>
          <div>Supports up to 75 concurrent players in real time</div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: PLAYER VIEW (MOBILE CONGREGATION)
  // ==========================================
  if (role === 'player') {
    const playerPersonalTotal = currentPlayer
      ? (session.words || []).reduce(
          (sum, w) => sum + (Number(currentPlayer.counts?.[w.id]) || 0),
          0
        )
      : 0;

    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col max-w-md mx-auto shadow-2xl border-x border-slate-900">
        {/* Mobile Sticky Header */}
        <header className="bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 py-3.5 sticky top-0 z-20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight text-white truncate max-w-[180px]">
                {session.sessionName || 'Sermon Word Counter'}
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    session.status === 'live'
                      ? 'bg-emerald-400 animate-ping'
                      : session.status === 'waiting'
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                  }`}
                />
                <span className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">
                  {session.status === 'live'
                    ? 'Live Sermon'
                    : session.status === 'waiting'
                    ? 'Waiting to Start'
                    : 'Sermon Ended'}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setRole('landing')}
            className="text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700"
          >
            Switch Mode
          </button>
        </header>

        {/* Step A: Registration Form if Player Has Not Joined Yet */}
        {!currentPlayer ? (
          <div className="flex-1 flex flex-col justify-center p-6">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                Welcome to Today&apos;s Game
              </div>

              <h2 className="text-2xl font-extrabold text-white mb-2">
                Enter Your Name to Join
              </h2>
              <p className="text-slate-400 text-sm mb-6 leading-relaxed">
                Your name and score remain <strong>100% private</strong> and
                will never be shown to other players. We only collect your name
                so the Pastor knows who won at the end!
              </p>

              {registrationError && (
                <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs rounded-xl p-3 mb-4 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{registrationError}</span>
                </div>
              )}

              <form onSubmit={handleRegisterPlayer} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Sarah"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-3.5 text-white placeholder-slate-500 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Miller"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-3.5 text-white placeholder-slate-500 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Room Code
                  </label>
                  <input
                    type="text"
                    value={enteredCode}
                    onChange={(e) =>
                      setEnteredCode(e.target.value.toUpperCase())
                    }
                    className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 text-amber-400 font-mono font-bold text-sm focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black py-4 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center justify-center gap-2 text-base mt-2"
                >
                  {isSubmitting ? 'Joining Game...' : 'Join Sermon Counter'}
                  <ChevronRight className="w-5 h-5" />
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Step B: Active Registered Player Screen */
          <div className="flex-1 flex flex-col p-4 space-y-4">
            {/* Personal Identity & Total Counter Card */}
            <div className="bg-gradient-to-br from-slate-900 to-indigo-950/60 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-lg">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold mb-0.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Private Scorecard</span>
                </div>
                <h2 className="text-lg font-extrabold text-white">
                  {currentPlayer.firstName} {currentPlayer.lastName}
                </h2>
                <p className="text-xs text-slate-400">
                  Only you can see your counts
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 px-4 py-2.5 rounded-xl text-center min-w-[95px]">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                  My Total
                </span>
                <span className="text-2xl font-black text-amber-400">
                  {playerPersonalTotal}
                </span>
              </div>
            </div>

            {/* Game Status Banner */}
            {session.status === 'waiting' && (
              <div className="bg-amber-500/15 border border-amber-400/40 rounded-2xl p-4 text-center space-y-1">
                <p className="text-amber-300 font-bold text-sm">
                  Waiting for Pastor to Start the Sermon...
                </p>
                <p className="text-xs text-slate-300">
                  Review today&apos;s target words below. Your buttons will
                  unlock as soon as the message begins!
                </p>
              </div>
            )}

            {session.status === 'ended' && (
              <div className="bg-indigo-500/20 border border-indigo-400/40 rounded-2xl p-5 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h3 className="text-lg font-black text-white">
                  Sermon Complete &mdash; Counts Locked!
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Thank you for playing,{' '}
                  <strong>{currentPlayer.firstName}</strong>! You recorded a
                  total of{' '}
                  <strong className="text-amber-300">
                    {playerPersonalTotal} words
                  </strong>
                  . Look up at the main stage screen for the official winner
                  announcement!
                </p>
              </div>
            )}

            {/* Word Tap Cards List */}
            <div className="space-y-3 flex-1">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Tap (+) Each Time You Hear a Word
                </span>
                {session.status === 'live' && (
                  <span className="text-xs text-emerald-400 font-semibold">
                    Counting Active
                  </span>
                )}
              </div>

              {(session.words || []).map((word) => {
                const count = Number(currentPlayer.counts?.[word.id]) || 0;
                const isLive = session.status === 'live';
                const isPulsing = lastTappedWord === word.id;

                return (
                  <div
                    key={word.id}
                    className={`bg-slate-900 border transition-all rounded-2xl p-4 flex items-center justify-between gap-3 shadow-md ${
                      isPulsing
                        ? 'border-amber-400 scale-[1.01] bg-slate-800/90'
                        : 'border-slate-800'
                    }`}
                  >
                    {/* Minus Button (for accidental taps) */}
                    <button
                      type="button"
                      disabled={!isLive || count === 0}
                      onClick={() => handleAdjustPlayerWord(word.id, -1)}
                      aria-label={`Decrease count for ${word.text}`}
                      className={`w-12 h-12 rounded-xl flex items-center justify-center border transition shrink-0 ${
                        !isLive || count === 0
                          ? 'bg-slate-950/40 border-slate-800/60 text-slate-700 cursor-not-allowed'
                          : 'bg-slate-800 hover:bg-slate-700 active:scale-95 border-slate-700 text-slate-200'
                      }`}
                    >
                      <Minus className="w-5 h-5" />
                    </button>

                    {/* Word Title & Current Count */}
                    <div className="flex-1 text-center overflow-hidden">
                      <div className="text-lg font-extrabold text-white truncate">
                        {word.text}
                      </div>
                      <div className="text-xs text-slate-400 font-medium">
                        Counted:{' '}
                        <span className="text-amber-400 font-black text-base ml-1">
                          {count}
                        </span>
                      </div>
                    </div>

                    {/* Large Easy-Tap Increment (+) Button */}
                    <button
                      type="button"
                      disabled={!isLive}
                      onClick={() => handleAdjustPlayerWord(word.id, 1)}
                      aria-label={`Increase count for ${word.text}`}
                      className={`w-20 h-16 rounded-2xl flex flex-col items-center justify-center font-black transition shrink-0 shadow-lg ${
                        !isLive
                          ? 'bg-slate-800/50 text-slate-600 border border-slate-800 cursor-not-allowed'
                          : 'bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-95 text-slate-950 shadow-amber-500/20'
                      }`}
                    >
                      <Plus className="w-7 h-7 stroke-[3]" />
                      <span className="text-[10px] uppercase tracking-wider font-extrabold">
                        Tap
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // VIEW 3: PASTOR / STAGE ADMIN DASHBOARD
  // ==========================================
  if (role === 'admin') {
    const qrThumbUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(
      joinUrl
    )}`;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        {/* Top Admin Navigation Bar */}
        <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                Pastor &amp; Stage Admin Control Center
              </h1>
              <p className="text-xs text-slate-400">
                Manage target words, official counts, stage QR projection, and
                private winner calculation
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setRole('stage')}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition"
            >
              <Monitor className="w-4 h-4" />
              Launch Stage Projector View
            </button>

            <button
              onClick={() => setRole('player')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-slate-700 flex items-center gap-2 transition"
            >
              <Smartphone className="w-4 h-4" />
              Preview Player View
            </button>

            <button
              onClick={() => setRole('landing')}
              className="text-xs text-slate-400 hover:text-white px-3 py-2"
            >
              Home
            </button>
          </div>
        </header>

        <main className="max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN (7 Cols): Game Controls + Target Word List Management */}
          <div className="lg:col-span-7 space-y-6">
            {/* Card 1: Session State & Live Flow Controls */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Step 1 &bull; Game Status Control
                  </span>
                  <h2 className="text-xl font-bold text-white mt-0.5">
                    Sermon Session State
                  </h2>
                </div>

                {/* Live Congregation Counter Pill */}
                <div className="bg-slate-950 border border-slate-800 px-4 py-2 rounded-xl flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span className="font-black text-white">
                    {players.length}
                  </span>
                  <span className="text-xs text-slate-400">
                    / 75 Players Joined
                  </span>
                </div>
              </div>

              {/* Three State Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() =>
                    updateSessionConfig({
                      status: 'waiting',
                      revealWinnersOnStage: false,
                    })
                  }
                  className={`p-4 rounded-xl border text-left transition flex flex-col justify-between ${
                    session.status === 'waiting'
                      ? 'bg-amber-500/20 border-amber-400 text-white shadow-lg'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <QrCode className="w-5 h-5 text-amber-400" />
                    {session.status === 'waiting' && (
                      <span className="text-[10px] font-black uppercase bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-white">
                    1. Lobby (Waiting)
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Players scan QR &amp; register name
                  </div>
                </button>

                <button
                  onClick={() =>
                    updateSessionConfig({
                      status: 'live',
                      revealWinnersOnStage: false,
                    })
                  }
                  className={`p-4 rounded-xl border text-left transition flex flex-col justify-between ${
                    session.status === 'live'
                      ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-lg'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Play className="w-5 h-5 text-emerald-400" />
                    {session.status === 'live' && (
                      <span className="text-[10px] font-black uppercase bg-emerald-400 text-slate-950 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-white">
                    2. Live Sermon
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Unlocks word tap buttons on phones
                  </div>
                </button>

                <button
                  onClick={() => updateSessionConfig({ status: 'ended' })}
                  className={`p-4 rounded-xl border text-left transition flex flex-col justify-between ${
                    session.status === 'ended'
                      ? 'bg-indigo-500/25 border-indigo-400 text-white shadow-lg'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Square className="w-5 h-5 text-indigo-400" />
                    {session.status === 'ended' && (
                      <span className="text-[10px] font-black uppercase bg-indigo-400 text-slate-950 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-white">
                    3. End &amp; Lock
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Freezes player counts for results
                  </div>
                </button>
              </div>

              {/* Session Title & Testing Utilities */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80">
                <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                  <span className="text-xs text-slate-400 font-semibold whitespace-nowrap">
                    Title:
                  </span>
                  <input
                    type="text"
                    value={session.sessionName || ''}
                    onChange={(e) =>
                      updateSessionConfig({ sessionName: e.target.value })
                    }
                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-white w-full focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSimulatePlayers(15)}
                    disabled={simulating}
                    className="bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {simulating ? 'Adding...' : '+15 Demo Players (Test Ties)'}
                  </button>

                  <button
                    onClick={() => setConfirmResetModal(true)}
                    className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Session
                  </button>
                </div>
              </div>
            </div>

            {/* Card 2: Pastor's Sermon Words & Official Count Tracker */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Step 2 &bull; Words &amp; Official Answer Key
                  </span>
                  <h2 className="text-xl font-bold text-white mt-0.5">
                    Pastor&apos;s Sermon Words ({session.words?.length || 0})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Pre-enter the Pastor&apos;s planned counts before service,
                    or tap +/- to track live as Pastor speaks!
                  </p>
                </div>

                <div className="bg-amber-500/10 border border-amber-400/30 px-4 py-2 rounded-xl text-right">
                  <span className="text-[10px] uppercase tracking-wider text-amber-300 font-bold block">
                    Official Total Count
                  </span>
                  <span className="text-2xl font-black text-white">
                    {officialTotalWords} Words
                  </span>
                </div>
              </div>

              {/* Word List Table */}
              <div className="space-y-2.5">
                {(session.words || []).map((word) => (
                  <div
                    key={word.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="font-bold text-base text-white flex-1 min-w-[140px]">
                      {word.text}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 mr-1">
                        Official Count:
                      </span>

                      <button
                        type="button"
                        onClick={() => handleAdjustOfficialCount(word.id, -1)}
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <input
                        type="number"
                        min="0"
                        value={word.officialCount}
                        onChange={(e) =>
                          handleSetOfficialCountDirect(word.id, e.target.value)
                        }
                        className="w-16 bg-slate-900 border border-slate-700 rounded-lg py-1 text-center font-black text-amber-400 text-base focus:outline-none focus:border-amber-400"
                      />

                      <button
                        type="button"
                        onClick={() => handleAdjustOfficialCount(word.id, 1)}
                        className="w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveWord(word.id)}
                        title="Remove word"
                        className="w-8 h-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 flex items-center justify-center ml-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add New Word Form */}
              <form
                onSubmit={handleAddWord}
                className="pt-3 border-t border-slate-800 flex flex-wrap gap-2.5"
              >
                <input
                  type="text"
                  placeholder="Add new target word (e.g. Forgiveness)"
                  value={newWordText}
                  onChange={(e) => setNewWordText(e.target.value)}
                  className="flex-1 min-w-[180px] bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
                <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                  <span className="text-xs text-slate-400">Target Count:</span>
                  <input
                    type="number"
                    min="0"
                    value={newWordCount}
                    onChange={(e) => setNewWordCount(e.target.value)}
                    className="w-14 bg-transparent text-amber-400 font-bold text-sm text-center focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  Add Word
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT COLUMN (5 Cols): QR Code Quick Card & Private Winner Calculation */}
          <div className="lg:col-span-5 space-y-6">
            {/* Card 3: Stage QR Code & Join Link */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row items-center gap-5">
              <div className="bg-white p-3 rounded-2xl shrink-0 border-2 border-amber-400">
                <img
                  src={qrThumbUrl}
                  alt="Stage Join QR Code"
                  className="w-32 h-32 object-contain"
                />
              </div>
              <div className="space-y-2.5 text-center sm:text-left flex-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-400">
                  <QrCode className="w-4 h-4" />
                  Stage QR Projection Ready
                </div>
                <h3 className="text-lg font-bold text-white">
                  Scan to Join Congregation
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Project the Stage View on the sanctuary screen so up to 75
                  players can scan and join instantly.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    onClick={() => setRole('stage')}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3.5 py-2 rounded-lg flex items-center gap-1.5"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    Full-Screen QR
                  </button>
                  <button
                    onClick={handleCopyJoinLink}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-700 flex items-center gap-1.5"
                  >
                    {copiedLink ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedLink ? 'Copied Link!' : 'Copy Join URL'}
                  </button>
                </div>
              </div>
            </div>

            {/* Card 4: Winner Calculation & Private Roster */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Step 3 &bull; Winner Verification (Supports Ties)
                  </span>
                  <h2 className="text-xl font-bold text-white mt-0.5">
                    Closest Count &amp; Winner(s)
                  </h2>
                </div>

                <Trophy className="w-7 h-7 text-amber-400" />
              </div>

              {/* Scoring Method Toggle */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400 font-semibold">
                  Accuracy Rule:
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateSessionConfig({ scoringMode: 'total' })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      session.scoringMode !== 'exact'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Closest Total Sum
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSessionConfig({ scoringMode: 'exact' })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      session.scoringMode === 'exact'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Word-by-Word Exact
                  </button>
                </div>
              </div>

              {/* Privacy Controls: Reveal on Stage or Inspect Privately */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPrivateRoster(!showPrivateRoster)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  {showPrivateRoster ? (
                    <>
                      <EyeOff className="w-4 h-4 text-amber-400" />
                      Hide Names &amp; Scores
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4 text-emerald-400" />
                      Inspect Winner(s) Privately
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateSessionConfig({
                      revealWinnersOnStage: !session.revealWinnersOnStage,
                    })
                  }
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg ${
                    session.revealWinnersOnStage
                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                      : 'bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  {session.revealWinnersOnStage
                    ? 'Hide Winner Banner on Stage'
                    : 'Reveal Winner(s) on Stage'}
                </button>
              </div>

              {/* Private Admin Inspection Area */}
              {!showPrivateRoster ? (
                <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-6 text-center space-y-2">
                  <Lock className="w-8 h-8 text-slate-500 mx-auto" />
                  <div className="text-sm font-bold text-slate-300">
                    Participant Names &amp; Scores are Hidden for Privacy
                  </div>
                  <p className="text-xs text-slate-400">
                    {players.length} congregation member(s) currently
                    participating. Click{' '}
                    <strong>&ldquo;Inspect Winner(s) Privately&rdquo;</strong>{' '}
                    above when you are ready to view the winners and full
                    roster.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Highlighted Winner Box (Supports Ties) */}
                  <div className="bg-amber-500/10 border border-amber-400/40 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Award className="w-4 h-4" />
                        {winners.length > 1
                          ? `${winners.length} Tied Winners Identified!`
                          : 'Current Closest Winner'}
                      </span>
                      <span className="text-xs text-slate-300">
                        Target Total: <strong>{officialTotalWords}</strong>
                      </span>
                    </div>

                    {winners.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No players registered yet.
                      </p>
                    ) : (
                      <div className="space-y-2 pt-1">
                        {winners.map((win) => (
                          <div
                            key={win.id}
                            className="bg-slate-950/90 border border-amber-400/40 rounded-xl px-3.5 py-2.5 flex items-center justify-between"
                          >
                            <div>
                              <span className="font-extrabold text-white text-sm">
                                {win.firstName} {win.lastName}
                              </span>
                              <span className="block text-[11px] text-slate-400">
                                Recorded {win.playerTotal} total words
                              </span>
                            </div>
                            <span className="bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-1 rounded-lg">
                              {win.primaryDiff === 0
                                ? 'EXACT MATCH!'
                                : `Off by ${win.primaryDiff}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Full Private Roster List */}
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex justify-between">
                      <span>
                        All Registered Players ({evaluatedPlayers.length})
                      </span>
                      <span>Count / Accuracy</span>
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                      {evaluatedPlayers.map((p, index) => {
                        const isWinner = winners.some((w) => w.id === p.id);
                        return (
                          <div
                            key={p.id}
                            className={`px-3.5 py-2 rounded-xl border text-xs flex items-center justify-between ${
                              isWinner
                                ? 'bg-amber-500/10 border-amber-500/40 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span className="text-slate-500 font-mono w-5">
                                #{index + 1}
                              </span>
                              <span className="font-bold truncate">
                                {p.firstName} {p.lastName}
                              </span>
                              {isWinner && (
                                <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-slate-400">
                                Total:{' '}
                                <strong className="text-white">
                                  {p.playerTotal}
                                </strong>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded font-bold ${
                                  p.primaryDiff === 0
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                &Delta; {p.primaryDiff}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Custom Confirmation Modal for Resetting Game */}
        {confirmResetModal && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <h3 className="text-xl font-bold text-white">
                Reset Session &amp; Clear Players?
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                This will remove all {players.length} currently joined player
                records and set the game back to the Waiting Lobby for a new
                service. Your target sermon words will be kept.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setConfirmResetModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleResetGame}
                  className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-bold"
                >
                  Yes, Reset Session
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // DEFAULT LANDING VIEW (MODE SELECTOR)
  // ==========================================
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-white flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto my-auto py-8 space-y-10">
        {/* Hero Header */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold uppercase tracking-widest">
            <Sparkles className="w-4 h-4" />
            Real-Time Sanctuary Engagement &bull; Up to 75 Players
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight">
            Sermon Word Counter
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            An interactive live game where congregation members listen closely
            and count how many times the Pastor speaks key words during the
            message. Privacy-first design with automatic tie-winner support!
          </p>
        </div>

        {/* Three Role Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Congregation Player View */}
          <button
            onClick={() => setRole('player')}
            className="group bg-slate-900/90 hover:bg-slate-900 border-2 border-slate-800 hover:border-amber-400 rounded-3xl p-7 text-left transition-all flex flex-col justify-between shadow-xl hover:shadow-amber-500/10"
          >
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 group-hover:scale-110 transition">
                <Smartphone className="w-7 h-7" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Congregation Member
                </span>
                <h2 className="text-2xl font-extrabold text-white mt-1">
                  Join as Player
                </h2>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                Enter your First &amp; Last Name and tap the words as you hear
                them during the sermon. Your score stays completely private on
                your phone.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between text-amber-400 font-bold text-sm">
              <span>Open Mobile Player View</span>
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition" />
            </div>
          </button>

          {/* Card 2: Stage Projector QR Screen */}
          <button
            onClick={() => setRole('stage')}
            className="group bg-slate-900/90 hover:bg-slate-900 border-2 border-slate-800 hover:border-indigo-400 rounded-3xl p-7 text-left transition-all flex flex-col justify-between shadow-xl hover:shadow-indigo-500/10"
          >
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition">
                <QrCode className="w-7 h-7" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                  Sanctuary Screen
                </span>
                <h2 className="text-2xl font-extrabold text-white mt-1">
                  Stage QR Display
                </h2>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                High-contrast projector screen showing the scannable QR code,
                today&apos;s target words, connected player count, and the final
                Winner Reveal banner.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between text-indigo-400 font-bold text-sm">
              <span>Launch Stage Display</span>
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition" />
            </div>
          </button>

          {/* Card 3: Pastor / Admin Dashboard */}
          <button
            onClick={() => setRole('admin')}
            className="group bg-slate-900/90 hover:bg-slate-900 border-2 border-slate-800 hover:border-emerald-400 rounded-3xl p-7 text-left transition-all flex flex-col justify-between shadow-xl hover:shadow-emerald-500/10"
          >
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition">
                <Settings className="w-7 h-7" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Pastor &amp; Tech Booth
                </span>
                <h2 className="text-2xl font-extrabold text-white mt-1">
                  Admin Dashboard
                </h2>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                Customize target sermon words, set official counts, start/stop
                the game, simulate 75 players, and privately inspect winners
                (including ties).
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between text-emerald-400 font-bold text-sm">
              <span>Open Admin Controls</span>
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition" />
            </div>
          </button>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-500 py-4">
        Sermon Word Counter &bull; Real-Time Cloud Sync Active ({players.length}{' '}
        Players Currently Registered)
      </footer>
    </div>
  );
}
