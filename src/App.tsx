import { useCallback, useEffect, useState } from 'react';
import { Navigation } from './components/Navigation';
import { Confetti } from './components/Confetti';
import { useStore } from './store/useStore';
import { HomePage } from './pages/HomePage';
import { PlayPage } from './pages/PlayPage';
import { OnlinePage } from './pages/OnlinePage';
import { OpeningsPage } from './pages/OpeningsPage';
import { BrillianciesPage } from './pages/BrillianciesPage';
import { TacticsPage } from './pages/TacticsPage';
import { VisionPage } from './pages/VisionPage';
import { LessonsPage } from './pages/LessonsPage';
import { ReviewPage } from './pages/ReviewPage';
import type { PendingPlayLaunch, PendingReviewLaunch, RouteId, SoundPackId } from './types/chess';

const VALID_ROUTES: RouteId[] = [
  'home',
  'play',
  'online',
  'openings',
  'brilliancies',
  'tactics',
  'vision',
  'lessons',
  'review',
];

function parseHash(): { route: RouteId; roomCode: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const route = VALID_ROUTES.includes(pathPart as RouteId) ? (pathPart as RouteId) : 'home';
  const params = new URLSearchParams(queryPart || '');
  const room = params.get('room');
  return { route, roomCode: room ? room.toUpperCase() : null };
}

const SOUND_PACK_ORDER: SoundPackId[] = ['edit', 'wood', 'arcade'];

export function App() {
  const {
    stats,
    addXp,
    recordGame,
    updateOpeningMastery,
    markBrilliancyStudied,
    markLessonCompleted,
    recordPuzzleSolve,
    recordVisionScore,
    updateSettings,
  } = useStore();

  const [route, setRoute] = useState<RouteId>(() => parseHash().route);
  const [pendingRoom, setPendingRoom] = useState<string | null>(() => parseHash().roomCode);
  const [pendingPlay, setPendingPlay] = useState<PendingPlayLaunch | null>(null);
  const [pendingReview, setPendingReview] = useState<PendingReviewLaunch | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => {
      const parsed = parseHash();
      setRoute(parsed.route);
      if (parsed.roomCode) setPendingRoom(parsed.roomCode);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((next: RouteId) => {
    setRoute(next);
    window.location.hash = next === 'home' ? '' : `#/${next}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const celebrate = useCallback((msg?: string) => {
    setConfettiKey((k) => k + 1);
    if (msg) {
      setToast(msg);
      window.setTimeout(() => setToast(null), 2400);
    }
  }, []);

  const launchPlay = useCallback(
    (cfg: PendingPlayLaunch) => {
      setPendingPlay(cfg);
      navigate('play');
    },
    [navigate]
  );

  const launchReview = useCallback(
    (cfg: PendingReviewLaunch) => {
      setPendingReview(cfg);
      navigate('review');
    },
    [navigate]
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <Navigation
        active={route}
        onSelect={navigate}
        stats={stats}
        onToggleSound={() => updateSettings({ soundEnabled: !stats.settings.soundEnabled })}
        onCycleSoundPack={() => {
          const cur = stats.settings.soundPack || 'edit';
          const nxt = SOUND_PACK_ORDER[(SOUND_PACK_ORDER.indexOf(cur) + 1) % SOUND_PACK_ORDER.length];
          updateSettings({ soundPack: nxt });
        }}
        onToggleEditFx={() => updateSettings({ editFx: !stats.settings.editFx })}
        onToggleLight={() => updateSettings({ lightMode: !stats.settings.lightMode })}
      />

      <main className="flex-1 min-w-0 px-3 sm:px-6 pt-4 sm:pt-6 pb-28 lg:pb-8 max-w-[1440px] w-full mx-auto">
        {route === 'home' && (
          <HomePage
            stats={stats}
            onNavigate={navigate}
            onLaunchPlay={launchPlay}
            onLaunchReview={launchReview}
            onUpdateSettings={updateSettings}
          />
        )}
        {route === 'play' && (
          <PlayPage
            stats={stats}
            launchConfig={pendingPlay}
            onConsumeLaunch={() => setPendingPlay(null)}
            onRecordGame={recordGame}
            onLaunchReview={launchReview}
            onUpdateSettings={updateSettings}
            onCelebrate={celebrate}
          />
        )}
        {route === 'online' && (
          <OnlinePage
            stats={stats}
            initialRoomCode={pendingRoom}
            onConsumeRoomCode={() => setPendingRoom(null)}
            onRecordGame={recordGame}
            onLaunchReview={launchReview}
            onCelebrate={celebrate}
          />
        )}
        {route === 'openings' && (
          <OpeningsPage
            stats={stats}
            onUpdateMastery={updateOpeningMastery}
            onAddXp={addXp}
            onLaunchPlay={launchPlay}
            onCelebrate={celebrate}
          />
        )}
        {route === 'brilliancies' && (
          <BrillianciesPage
            stats={stats}
            onMarkStudied={markBrilliancyStudied}
            onLaunchPlay={launchPlay}
            onCelebrate={celebrate}
          />
        )}
        {route === 'tactics' && (
          <TacticsPage
            stats={stats}
            onRecordSolve={recordPuzzleSolve}
            onCelebrate={celebrate}
          />
        )}
        {route === 'vision' && (
          <VisionPage
            stats={stats}
            onRecordVision={recordVisionScore}
            onCelebrate={celebrate}
          />
        )}
        {route === 'lessons' && (
          <LessonsPage
            stats={stats}
            onCompleteLesson={markLessonCompleted}
            onCelebrate={celebrate}
          />
        )}
        {route === 'review' && (
          <ReviewPage
            stats={stats}
            launchConfig={pendingReview}
            onConsumeLaunch={() => setPendingReview(null)}
            onCelebrate={celebrate}
          />
        )}
      </main>

      <Confetti trigger={confettiKey} />

      {toast && (
        <div
          key={confettiKey}
          className="pointer-events-none fixed left-1/2 bottom-24 lg:bottom-auto lg:top-6 z-[90] rounded-full px-6 py-2.5 font-display font-bold text-sm sm:text-base text-white border-[3px] border-[#11241a] shadow-2xl anim-float-up whitespace-nowrap"
          style={{
            background: 'linear-gradient(90deg, #5f9630 0%, #1499a8 100%)',
            textShadow: '0 1px 2px rgba(0,0,0,0.45)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
