import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, useCallback, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  completeVorakAnimation,
  INITIAL_VORAK_STATE,
  resetVorak,
  transitionVorakAnimation,
  VORAK_ANIMATIONS,
  type CameraViewMode,
  type VorakAnimationId,
} from "@/lib/vorak/types";

const VorakViewport = lazy(() => import("@/components/VorakViewport"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VORAK – The Abyssal King | Dragon King Level 4 Boss" },
      {
        name: "description",
        content:
          "Interactive 3D blocky boss character VORAK – The Abyssal King with 13 combat animations, crimson energy core, and Abyssal Warhammer.",
      },
      { property: "og:title", content: "VORAK – The Abyssal King" },
      {
        property: "og:description",
        content:
          "Interactive 3D blocky boss character VORAK – The Abyssal King with 13 combat animations, crimson energy core, and Abyssal Warhammer.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [boss, setBoss] = useState(INITIAL_VORAK_STATE);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>("orbit");

  const handleSelectAnimation = useCallback((id: VorakAnimationId) => {
    setBoss((prev) => transitionVorakAnimation(prev, id));
  }, []);

  const handleOneShotComplete = useCallback(() => {
    setBoss((prev) => completeVorakAnimation(prev));
  }, []);

  const handleReset = useCallback(() => {
    setBoss(resetVorak());
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-background text-foreground">
      <ClientOnly
        fallback={
          <div className="flex h-full w-full items-center justify-center bg-background text-sm text-muted-foreground">
            Summoning VORAK…
          </div>
        }
      >
        <VorakViewport
          animation={boss.animation}
          triggerId={boss.triggerId}
          phase={boss.phase}
          cameraMode={cameraMode}
          onOneShotComplete={handleOneShotComplete}
        />
      </ClientOnly>

      {/* Top HUD */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-6">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.24em] uppercase text-primary">
            Dragon King · Level 4 Boss
          </p>
          <h1
            className="mt-0.5 text-3xl font-bold tracking-[0.12em] sm:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            VORAK
          </h1>
          <p className="text-xs tracking-[0.18em] uppercase text-muted-foreground sm:text-sm">
            The Abyssal King
          </p>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="abyss-panel flex items-center gap-1 rounded-md p-1" role="group" aria-label="Camera view">
            <button
              type="button"
              onClick={() => setCameraMode("orbit")}
              className={`rounded px-2.5 py-1 text-xs font-medium ${cameraMode === "orbit" ? "abyss-btn-active" : "abyss-btn"}`}
            >
              360° Orbit
            </button>
            <button
              type="button"
              onClick={() => setCameraMode("side25d")}
              className={`rounded px-2.5 py-1 text-xs font-medium ${cameraMode === "side25d" ? "abyss-btn-active" : "abyss-btn"}`}
            >
              2.5D Side
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="abyss-panel rounded px-2.5 py-1 text-[11px] font-medium tracking-wider uppercase text-muted-foreground">
              {boss.isDead ? "Defeated" : boss.phase === 2 ? "Phase II · Awakened" : "Phase I"}
            </span>
            {boss.isDead && (
              <button
                type="button"
                onClick={handleReset}
                className="abyss-btn-active inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Bottom 13-Animation Dock */}
      <section
        aria-label="Character animations"
        className="pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-5"
      >
        <div className="pointer-events-auto abyss-panel mx-auto max-w-5xl rounded-lg p-2 sm:p-2.5">
          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible sm:pb-0">
            {VORAK_ANIMATIONS.map((anim) => {
              const active = boss.animation === anim.id;
              const disabled = boss.isDead && anim.id !== "death";
              return (
                <button
                  key={anim.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectAnimation(anim.id)}
                  className={`shrink-0 rounded px-2.5 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                    active ? "abyss-btn-active" : "abyss-btn"
                  }`}
                >
                  <span className="mr-1.5 text-[10px] text-primary">{anim.code}</span>
                  {" "}
                  {anim.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
