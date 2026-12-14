import fs from "node:fs/promises";
import path from "node:path";

export interface VisualAssetResult {
  type: "image" | "video";
  publicPath: string;
  absolutePath: string;
}

export interface VisualProvider {
  generateSceneVisual(params: {
    projectId: string;
    sceneNumber: number;
    prompt: string;
    width: number;
    height: number;
    publicDir: string;
  }): Promise<VisualAssetResult>;
}

/**
 * Zero-key free visual provider for prototyping:
 * 1. Searches Wikimedia Commons for relevant high-res photography.
 * 2. Falls back to Picsum (1080x1920) so the pipeline never stalls.
 *
 * Easily replaceable with Pixabay, Pexels, or FLUX/Imagen in production.
 */
export class FreeVisualProvider implements VisualProvider {
  async generateSceneVisual(params: {
    projectId: string;
    sceneNumber: number;
    prompt: string;
    width: number;
    height: number;
    publicDir: string;
  }): Promise<VisualAssetResult> {
    const relPath = path.join("assets", params.projectId, `scene-${params.sceneNumber}.jpg`);
    const absPath = path.join(params.publicDir, relPath);
    await fs.mkdir(path.dirname(absPath), { recursive: true });

    const buffer =
      (await this.tryWikimedia(params.prompt)) ??
      (await this.fetchPicsum(params.sceneNumber, params.width, params.height));

    await fs.writeFile(absPath, buffer);
    return {
      type: "image",
      publicPath: relPath.replace(/\\/g, "/"),
      absolutePath: absPath,
    };
  }

  private async tryWikimedia(prompt: string): Promise<Buffer | null> {
    try {
      const keywords = prompt
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 4)
        .join(" ");

      if (!keywords) return null;

      const apiUrl = new URL("https://commons.wikimedia.org/w/api.php");
      apiUrl.searchParams.set("action", "query");
      apiUrl.searchParams.set("generator", "search");
      apiUrl.searchParams.set("gsrnamespace", "6");
      apiUrl.searchParams.set("gsrsearch", `${keywords} filetype:bitmap`);
      apiUrl.searchParams.set("gsrlimit", "5");
      apiUrl.searchParams.set("prop", "imageinfo");
      apiUrl.searchParams.set("iiprop", "url|mime|size");
      apiUrl.searchParams.set("format", "json");

      const res = await fetch(apiUrl.toString(), {
        headers: { "User-Agent": "AIVideoPrototype/0.1 (local-dev)" },
      });
      if (!res.ok) return null;

      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              imageinfo?: Array<{
                url?: string;
                mime?: string;
                width?: number;
                height?: number;
              }>;
            }
          >;
        };
      };

      const pages = Object.values(data.query?.pages ?? {});
      for (const page of pages) {
        const info = page.imageinfo?.[0];
        if (
          info?.url &&
          (info.mime === "image/jpeg" || info.mime === "image/png") &&
          (info.width ?? 0) >= 600
        ) {
          const imgRes = await fetch(info.url, {
            headers: { "User-Agent": "AIVideoPrototype/0.1 (local-dev)" },
          });
          if (imgRes.ok) {
            const buf = Buffer.from(await imgRes.arrayBuffer());
            if (buf.length > 5_000) return buf;
          }
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  private async fetchPicsum(
    sceneNumber: number,
    width: number,
    height: number
  ): Promise<Buffer> {
    const seed = `reel-scene-${sceneNumber}-${Date.now()}`;
    const url = `https://picsum.photos/seed/${seed}/${width}/${height}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Picsum HTTP ${res.status}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
}

export { FreeVisualProvider as PollinationsVisualProvider };
