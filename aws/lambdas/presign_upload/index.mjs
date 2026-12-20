import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import crypto from "crypto";

const s3 = new S3Client({});
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const BUCKET_NAME = process.env.BUCKET_NAME;
const TABLE_NAME = process.env.TABLE_NAME;
const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES || 26214400); // 25 MB MVP cap

const ALLOWED_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/webm",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": process.env.ALLOWED_ORIGIN || "*",
      "access-control-allow-headers": "content-type,authorization",
    },
    body: JSON.stringify(body),
  };
}

export async function handler(event) {
  try {
    const path = event?.requestContext?.http?.path || event?.rawPath || "";
    let body = {};
    if (event?.body) {
      try {
        body = JSON.parse(event.body);
      } catch {
        return json(400, { error: "Invalid JSON request body." });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return json(400, { error: "Request body must be a JSON object." });
      }
    }

    // Presigned GET for private playback of original grandmother voice recordings
    if (path.endsWith("/media/sign-get")) {
      const { objectKey } = body;
      if (
        !objectKey ||
        typeof objectKey !== "string" ||
        !objectKey.startsWith("memories/") ||
        objectKey.includes("..")
      ) {
        return json(400, { error: "Valid S3 objectKey under memories/ is required." });
      }
      const command = new GetObjectCommand({ Bucket: BUCKET_NAME, Key: objectKey });
      const downloadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
      return json(200, { downloadUrl, expiresInSeconds: 300 });
    }

    // Presigned PUT for direct browser -> S3 upload (zero Lambda data transfer cost)
    const {
      familyId = "default-family",
      fileName = "recording.mp4",
      contentType = "",
      fileSize = 0,
      contentHash = "",
    } = body;

    if (!ALLOWED_MIME_TYPES.has(contentType)) {
      return json(400, {
        error: `Unsupported media type "${contentType}". Allowed: MP4, WebM, MOV, MP3, WAV, JPG, PNG, WebP.`,
      });
    }

    if (typeof fileSize !== "number" || !Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_UPLOAD_BYTES) {
      return json(413, {
        error: `File exceeds MVP size limit of ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB. Please compress or trim to under 2 minutes.`,
      });
    }

    const safeFamily = String(familyId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "default-family";
    const safeHash = typeof contentHash === "string" ? contentHash.trim().toLowerCase().slice(0, 128) : "";

    // Duplicate check via KEYS_ONLY GSI prevents redundant S3 storage charges
    if (safeHash && TABLE_NAME) {
      const existing = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: "ContentHashIndex",
          KeyConditionExpression: "PK = :pk AND contentHash = :hash",
          ExpressionAttributeValues: {
            ":pk": `FAMILY#${safeFamily}`,
            ":hash": safeHash,
          },
          Limit: 1,
        })
      );
      if (existing.Items && existing.Items.length > 0) {
        return json(409, {
          error: "This exact recording already exists in your family cookbook. Reusing it avoids duplicate storage costs.",
          duplicate: true,
        });
      }
    }

    const safeName = typeof fileName === "string" ? fileName : "recording.mp4";
    const safeExt = safeName.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6) || "bin";
    const objectId = crypto.randomUUID();
    const objectKey = `memories/${safeFamily}/${objectId}.${safeExt}`;

    const putCommand = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: objectKey,
      ContentType: contentType,
      ContentLength: fileSize,
      ...(safeHash ? { Metadata: { "content-hash": safeHash } } : {}),
    });

    const uploadUrl = await getSignedUrl(s3, putCommand, { expiresIn: 180 });
    return json(200, {
      uploadUrl,
      objectKey,
      expiresInSeconds: 180,
      maxBytes: MAX_UPLOAD_BYTES,
    });
  } catch (err) {
    console.error("PresignUploadFunction error:", err);
    return json(500, { error: "Could not prepare upload URL. Check server logs and IAM permissions." });
  }
}
