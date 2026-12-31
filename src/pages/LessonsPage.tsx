import React, { useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  Flame,
  GraduationCap,
  Zap,
} from 'lucide-react';
import { LESSONS } from '../data/lessons';
import { sound } from '../audio/sound';
import { ChessBoard } from '../components/ChessBoard';
import type { Lesson, UserStats } from '../types/chess';

const ICONS = {
  zap: Zap,
  flame: Flame,
  brain: Brain,
  book: BookOpen,
  eye: Eye,
  crown: Crown,
};

interface LessonsPageProps {
  stats: UserStats;
  onCompleteLesson: (id: string) => void;
  onCelebrate: (msg?: string) => void;
}

export const LessonsPage: React.FC<LessonsPageProps> = ({
  stats,
  onCompleteLesson,
  onCelebrate,
}) => {
  const [selectedId, setSelectedId] = useState(LESSONS[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [solvedStep, setSolvedStep] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const lesson: Lesson = LESSONS.find((l) => l.id === selectedId) || LESSONS[0];
  const step = lesson.steps[stepIdx] || lesson.steps[0];
  const turn = (() => {
    try {
      return new Chess(step.fen).turn();
    } catch {
      return 'w' as const;
    }
  })();

  const pickLesson = (id: string) => {
    setSelectedId(id);
    setStepIdx(0);
    setSolvedStep(false);
    setMsg(null);
    sound.pop();
  };

  const handleExerciseMove = (from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') => {
    if (!step.exercise || solvedStep) return false;
    const g = new Chess(step.fen);
    let mv;
    try {
      mv = g.move({ from: from as Square, to: to as Square, promotion: promo || 'q' });
    } catch {
      return false;
    }
    if (!mv) return false;
    const accepted = step.exercise.acceptedSans.map((s) => s.replace(/[+#]/g, ''));
    if (accepted.includes(mv.san.replace(/[+#]/g, ''))) {
      setSolvedStep(true);
      setMsg(step.exercise.successMsg);
      sound.brilliant();
      onCelebrate('Exercise Nailed!');
      if (stepIdx === lesson.steps.length - 1) {
        onCompleteLesson(lesson.id);
      }
      return true;
    }
    sound.wrong();
    setMsg(`Almost! Try again — Hint: ${step.exercise.hint}`);
    return false;
  };

  const goNext = () => {
    if (stepIdx < lesson.steps.length - 1) {
      setStepIdx((i) => i + 1);
      setSolvedStep(false);
      setMsg(null);
      sound.pop();
    } else {
      onCompleteLesson(lesson.id);
      onCelebrate(`Completed "${lesson.title}"! +50 XP`);
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-8 anim-slide-in">
      <div className="toon-card p-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
          <GraduationCap className="text-sky-400" /> Interactive Academy
        </h1>
        <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--gp-text-muted)' }}>
          Short, visual, hands-on chapters covering speed chess, attacking principles, CCT calculation, visualization &amp; mates!
        </p>
      </div>

      {/* Course Selector Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {LESSONS.map((l) => {
          const Icon = ICONS[l.icon];
          const done = stats.lessonsCompleted.includes(l.id);
          const act = l.id === lesson.id;
          return (
            <button
              key={l.id}
              onClick={() => pickLesson(l.id)}
              className="toon-card-soft p-3 text-left cursor-pointer hover:-translate-y-0.5 transition-all relative flex flex-col gap-2"
              style={act ? { borderColor: l.accent, boxShadow: `0 0 0 2px ${l.accent}44` } : undefined}
            >
              {done && (
                <CheckCircle2 size={18} className="absolute top-2 right-2 text-emerald-400" />
              )}
              <div
                className="h-9 w-9 rounded-xl border-2 border-black/35 flex items-center justify-center text-white"
                style={{ background: l.accent }}
              >
                <Icon size={18} />
              </div>
              <div className="font-display font-bold text-xs leading-tight">{l.title}</div>
              <div className="text-[10px] font-bold" style={{ color: 'var(--gp-text-dim)' }}>
                {l.duration} · {l.steps.length} steps
              </div>
            </button>
          );
        })}
      </div>

      {/* Lesson Stage */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_410px] gap-5 items-start">
        <div className="flex flex-col items-center gap-3">
          <ChessBoard
            fen={step.fen}
            orientation={step.exercise ? turn : 'w'}
            themeId={stats.settings.boardTheme}
            pieceStyle={stats.settings.pieceStyle}
            showCoordinates={stats.settings.showCoordinates}
            arrows={step.arrows || []}
            highlights={step.highlights || []}
            interactive={Boolean(step.exercise) && !solvedStep}
            playerColor={turn}
            onMove={handleExerciseMove}
            maxWidth={540}
          />
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setStepIdx((i) => Math.max(0, i - 1)); setSolvedStep(false); setMsg(null); }}
              disabled={stepIdx === 0}
              className="toon-btn toon-btn-surface px-4 py-2 text-sm"
            >
              <ChevronLeft size={18} /> Prev
            </button>
            <span className="font-display font-bold text-sm tabular-nums" style={{ color: 'var(--gp-text-muted)' }}>
              Step {stepIdx + 1} / {lesson.steps.length}
            </span>
            <button
              onClick={goNext}
              className="toon-btn toon-btn-green px-5 py-2 text-sm"
            >
              {stepIdx < lesson.steps.length - 1 ? 'Next Step' : 'Finish Lesson!'} <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="toon-card p-5 flex flex-col gap-3.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: lesson.accent }}>
              {lesson.title}
            </div>
            <h2 className="font-display text-2xl font-bold mt-0.5">{step.title}</h2>
          </div>

          <p className="text-sm font-semibold leading-relaxed whitespace-pre-line">{step.body}</p>

          {step.bulletPoints && (
            <div className="toon-card-soft p-3.5 flex flex-col gap-2">
              {step.bulletPoints.map((b, i) => (
                <div key={i} className="text-xs font-semibold flex items-start gap-2">
                  <span style={{ color: lesson.accent }}>●</span>
                  <span>{b}</span>
                </div>
              ))}
            </div>
          )}

          {step.exercise && (
            <div className="toon-card-soft p-3.5 border-cyan-400/60 flex flex-col gap-2">
              <div className="font-display font-bold text-sm text-cyan-300">
                🎯 Try It On The Board!
              </div>
              <p className="text-sm font-semibold">{step.exercise.prompt}</p>
              {msg && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-bold border ${
                    solvedStep
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  }`}
                >
                  {msg}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
