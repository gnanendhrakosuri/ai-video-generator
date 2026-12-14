import "dotenv/config";
import express from "express";
import { serve } from "inngest/express";
import { inngest } from "./inngest/client.js";
import { generateVideoPrototype } from "./inngest/functions.js";

const app = express();
app.use(express.json());

app.use(
  "/api/inngest",
  serve({
    client: inngest,
    functions: [generateVideoPrototype],
  })
);

app.post("/api/prototype/trigger", async (req, res) => {
  const {
    topic = "3 AI habits that save content creators 10 hours every week",
    targetDurationSec = 45,
    aspectRatio = "9:16",
  } = req.body ?? {};

  const projectId = `reel-${Date.now()}`;

  await inngest.send({
    name: "video/prototype.requested",
    data: {
      projectId,
      topic,
      targetDurationSec,
      aspectRatio,
    },
  });

  res.json({
    ok: true,
    projectId,
    message: "Inngest workflow triggered: video/prototype.requested",
  });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`[Server] Listening on http://localhost:${port}`);
  console.log(`[Inngest] Endpoint ready at http://localhost:${port}/api/inngest`);
});
