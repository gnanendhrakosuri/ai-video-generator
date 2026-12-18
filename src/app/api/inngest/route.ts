import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { generateVideoPrototype } from "@/inngest/functions";
import { generateProjectVideo } from "@/inngest/saas-generate";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [generateVideoPrototype, generateProjectVideo],
});
