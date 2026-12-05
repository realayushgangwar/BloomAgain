import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  INITIAL_APOLOGY_STATE,
  acceptForgiveness,
  advanceStep,
  parseRecipientFromSearch,
  registerHesitation,
  resetApology,
  type ApologyState,
} from "@/flower/apology-state";
import { FlowerScene } from "@/flower/flower-scene";
import { RecipientApologyOverlay, SenderInterface } from "@/flower/apology-overlay";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Petal & Pardon — A 3D Blooming Flower Apology" },
      { name: "description", content: "Send a 3D animated blooming flower with a personal apology addressed only to them." },
      { property: "og:title", content: "Petal & Pardon — A 3D Blooming Flower Apology" },
      { property: "og:description", content: "Send a 3D animated blooming flower with a personal apology addressed only to them." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FlowerApologyPage,
});

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-background p-6 text-center text-sm text-muted-foreground">
          The 3D flower could not start in this browser. Try refreshing the page.
        </div>
      );
    }
    return this.props.children;
  }
}

function FlowerApologyPage() {
  const [recipientName, setRecipientName] = useState<string | null>(null);
  const [apologyState, setApologyState] = useState<ApologyState>(INITIAL_APOLOGY_STATE);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    const syncFromLocation = () => {
      const parsed = parseRecipientFromSearch(window.location.search);
      setRecipientName(parsed);
      setApologyState(resetApology());
    };
    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    return () => window.removeEventListener("popstate", syncFromLocation);
  }, []);

  const handleReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handlePreviewRecipient = useCallback((name: string) => {
    const params = new URLSearchParams({ to: name });
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState({}, "", nextUrl);
    setRecipientName(name);
    setApologyState(resetApology());
  }, []);

  // When on the sender screen, keep the flower softly half-open and inviting.
  const effectiveFlowerState: ApologyState = recipientName
    ? apologyState
    : { stepIndex: 1, phase: "reading", hesitationCount: 0 };

  return (
    <main
      className="relative h-dvh w-screen overflow-hidden bg-background"
      data-scene-ready={sceneReady ? "true" : undefined}
    >
      <div className="fixed inset-0">
        <SceneErrorBoundary>
          <FlowerScene apologyState={effectiveFlowerState} onReady={handleReady} />
        </SceneErrorBoundary>
      </div>

      {recipientName ? (
        <RecipientApologyOverlay
          recipientName={recipientName}
          apologyState={apologyState}
          onAdvance={() => setApologyState((prev) => advanceStep(prev))}
          onHesitate={() => setApologyState((prev) => registerHesitation(prev))}
          onForgive={() => setApologyState((prev) => acceptForgiveness(prev))}
          onReplay={() => setApologyState(resetApology())}
        />
      ) : (
        <SenderInterface onPreviewRecipient={handlePreviewRecipient} />
      )}
    </main>
  );
}
