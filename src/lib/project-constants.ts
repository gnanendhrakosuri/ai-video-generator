export const ALLOWED_VOICE_IDS = [
  "en-IN-NeerjaExpressiveNeural",
  "en-GB-RyanNeural",
  "te-IN-ShrutiNeural",
  "te-IN-MohanNeural",
] as const;

export type AllowedVoiceId = (typeof ALLOWED_VOICE_IDS)[number];

export const VOICE_OPTIONS: Record<
  "en-IN" | "te-IN",
  Array<{ id: AllowedVoiceId; label: string }>
> = {
  "en-IN": [
    {
      id: "en-IN-NeerjaExpressiveNeural",
      label: "Neerja Expressive (Female, en-IN)",
    },
    { id: "en-GB-RyanNeural", label: "Ryan Upbeat (Male, en-GB)" },
  ],
  "te-IN": [
    { id: "te-IN-ShrutiNeural", label: "Shruti (Female, te-IN)" },
    { id: "te-IN-MohanNeural", label: "Mohan (Male, te-IN)" },
  ],
};

export const STATUS_STYLES: Record<string, string> = {
  completed: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  processing: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  draft: "bg-secondary text-primary",
  failed: "bg-destructive/15 text-destructive",
};
