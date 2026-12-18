import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cachedClient: S3Client | null = null;

/** Return true when S3 / Cloudflare R2 credentials and bucket are configured. */
export function isStorageConfigured(): boolean {
  return Boolean(
    process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY
  );
}

function getBucket(): string {
  const bucket = process.env.S3_BUCKET;
  if (!bucket) {
    throw new Error(
      "S3_BUCKET environment variable is not set. Configure S3/R2 credentials in .env."
    );
  }
  return bucket;
}

/**
 * Lazily create and cache an S3-compatible client (supports Cloudflare R2, AWS S3, and MinIO).
 */
export function getS3Client(): S3Client {
  if (cachedClient) {
    return cachedClient;
  }

  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (!accessKeyId || !secretAccessKey) {
    throw new Error(
      "S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY environment variables must be set."
    );
  }

  cachedClient = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return cachedClient;
}

/** Build a deterministic object key scoped to a project and asset category. */
export function buildProjectAssetKey(
  projectId: string,
  kind: "audio" | "image" | "video" | "music" | "render",
  filename: string
): string {
  const cleanName = filename.replace(/^\/+/, "");
  return `projects/${projectId}/${kind}/${cleanName}`;
}

/** Upload a binary buffer to S3/R2 and return its storage key and byte size. */
export async function uploadBuffer(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string
): Promise<{ key: string; bytes: number }> {
  const client = getS3Client();
  const bucket = getBucket();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );

  return { key, bytes: body.byteLength };
}

/** Generate a short-lived presigned GET URL for browser preview or MP4 download. */
export async function getSignedDownloadUrl(
  key: string,
  expiresInSec = 3600
): Promise<string> {
  const client = getS3Client();
  const bucket = getBucket();

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
    { expiresIn: expiresInSec }
  );
}

/** Generate a short-lived presigned PUT URL for direct uploads. */
export async function getSignedUploadUrl(
  key: string,
  contentType: string,
  expiresInSec = 900
): Promise<string> {
  const client = getS3Client();
  const bucket = getBucket();

  return getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn: expiresInSec }
  );
}

/** Delete a single object from S3/R2. */
export async function deleteObject(key: string): Promise<void> {
  const client = getS3Client();
  const bucket = getBucket();

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}

/** Batch-delete up to 1,000 objects per request (used for project deletion cleanup). */
export async function deleteObjects(keys: string[]): Promise<void> {
  if (keys.length === 0) return;

  const client = getS3Client();
  const bucket = getBucket();

  for (let i = 0; i < keys.length; i += 1000) {
    const chunk = keys.slice(i, i + 1000);
    await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: {
          Objects: chunk.map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    );
  }
}
