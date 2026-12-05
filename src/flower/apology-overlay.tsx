import { useState, type FormEvent } from "react";
import { Check, Copy, ExternalLink, Heart, RotateCcw } from "lucide-react";
import {
  APOLOGY_STEPS,
  MAX_RECIPIENT_NAME_LENGTH,
  buildApologyUrl,
  getCurrentStep,
  getHesitationMessage,
  isFinalStep,
  sanitizeRecipientName,
  type ApologyState,
} from "./apology-state";

interface SenderInterfaceProps {
  onPreviewRecipient: (name: string) => void;
}

export function SenderInterface({ onPreviewRecipient }: SenderInterfaceProps) {
  const [nameInput, setNameInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generatedName, setGeneratedName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generatedUrl =
    generatedName && typeof window !== "undefined"
      ? buildApologyUrl(window.location.origin, window.location.pathname, generatedName)
      : null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = sanitizeRecipientName(nameInput);
    if (!clean) {
      setError("Please enter the name of the person you want to apologize to.");
      return;
    }
    setError(null);
    setGeneratedName(clean);
    setCopied(false);
  }

  async function handleCopy() {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-8">
      <header className="flex items-center justify-between">
        <span className="font-display text-lg font-medium tracking-wide text-foreground/85 sm:text-xl">
          Petal &amp; Pardon
        </span>
        <span className="text-xs tracking-wide text-muted-foreground">Drag to turn the bloom</span>
      </header>

      <section className="pointer-events-auto mx-auto w-full max-w-md apology-card rounded-2xl p-6 sm:p-7">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
          Personalize your flower
        </p>

        {!generatedUrl || !generatedName ? (
          <>
            <h1 className="mt-2 font-display text-3xl font-medium leading-tight text-foreground sm:text-4xl">
              Who is this apology for?
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Enter their name to create a private blooming flower link addressed only to them.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
              <input
                type="text"
                value={nameInput}
                maxLength={MAX_RECIPIENT_NAME_LENGTH}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Their name, e.g. Maya"
                aria-label="Recipient name"
                className="w-full rounded-xl border border-input bg-background/85 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
              {error && <p className="text-xs text-destructive">{error}</p>}
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Create apology link
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-2 font-display text-3xl font-medium leading-tight text-foreground sm:text-4xl">
              Ready for {generatedName}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              When {generatedName} opens this link, they will see only their personal blooming apology.
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-background/80 p-2">
              <input
                type="text"
                readOnly
                value={generatedUrl}
                aria-label="Personal apology link"
                className="min-w-0 flex-1 bg-transparent px-2 text-xs text-foreground/85 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onPreviewRecipient(generatedName)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <ExternalLink className="h-4 w-4" />
                Open {generatedName}&apos;s flower
              </button>
              <button
                type="button"
                onClick={() => {
                  setGeneratedName(null);
                  setNameInput("");
                }}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Change name
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

interface RecipientApologyProps {
  recipientName: string;
  apologyState: ApologyState;
  onAdvance: () => void;
  onHesitate: () => void;
  onForgive: () => void;
  onReplay: () => void;
}

export function RecipientApologyOverlay({
  recipientName,
  apologyState,
  onAdvance,
  onHesitate,
  onForgive,
  onReplay,
}: RecipientApologyProps) {
  const step = getCurrentStep(apologyState);
  const finalStep = isFinalStep(apologyState);
  const hesitationNote = getHesitationMessage(apologyState.hesitationCount);
  const forgiven = apologyState.phase === "forgiven";

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-8">
      <header className="flex items-center justify-between">
        <span className="font-display text-lg font-medium tracking-wide text-foreground/85 sm:text-xl">
          For {recipientName}
        </span>
        <span className="text-xs tracking-wide text-muted-foreground">Drag to turn the bloom</span>
      </header>

      <section className="pointer-events-auto mx-auto w-full max-w-md apology-card rounded-2xl p-6 sm:p-7">
        {forgiven ? (
          <>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              Thank you, {recipientName}
            </p>
            <h1 className="mt-2 font-display text-3xl font-medium leading-tight text-foreground sm:text-4xl">
              My heart is lighter.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              Thank you for giving me grace, {recipientName}. I will treasure your trust and prove it with every small moment ahead.
            </p>
            <div className="mt-5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <Heart className="h-3.5 w-3.5 fill-current" />
                In full bloom for {recipientName}
              </span>
              <button
                type="button"
                onClick={onReplay}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Replay
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              {apologyState.stepIndex === 0 ? `Dear ${recipientName}` : step.eyebrow}
            </p>
            <h1 className="mt-2 font-display text-3xl font-medium leading-tight text-foreground sm:text-4xl">
              {step.title}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              {hesitationNote ?? step.body}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5" aria-label={`Step ${apologyState.stepIndex + 1} of ${APOLOGY_STEPS.length}`}>
                {APOLOGY_STEPS.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx <= apologyState.stepIndex ? "w-5 bg-primary" : "w-1.5 bg-border"
                    }`}
                  />
                ))}
              </div>

              {finalStep ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onHesitate}
                    className="rounded-xl border border-border bg-background/75 px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                  >
                    I need a moment
                  </button>
                  <button
                    type="button"
                    onClick={onForgive}
                    className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    {step.actionLabel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onAdvance}
                  className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  {step.actionLabel}
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}