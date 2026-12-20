import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  GetCommand,
} from "@aws-sdk/lib-dynamodb";
import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const s3 = new S3Client({});

const TABLE_NAME = process.env.TABLE_NAME;
const BUCKET_NAME = process.env.BUCKET_NAME;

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

function parseJsonBody(event) {
  if (!event?.body) return { ok: true, data: {} };
  try {
    const parsed = JSON.parse(event.body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "Request body must be a JSON object." };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: "Invalid JSON request body." };
  }
}

export async function handler(event) {
  try {
    const method = String(event?.requestContext?.http?.method || "GET").toUpperCase();
    const rawId = event?.pathParameters?.id;
    const id = typeof rawId === "string" ? rawId.trim() : "";
    const qs = event?.queryStringParameters || {};
    const familyId =
      String(qs.familyId || "default-family")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 48) || "default-family";
    const PK = `FAMILY#${familyId}`;

    if (method === "GET") {
      const parsedLimit = Number(qs.limit);
      const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(25, Math.floor(parsedLimit)) : 20;
      // Paginated read with tight Limit to keep DynamoDB read capacity minimal
      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
          ExpressionAttributeValues: {
            ":pk": PK,
            ":prefix": "MEMORY#",
          },
          Limit: safeLimit,
          ScanIndexForward: false,
        })
      );
      return json(200, { memories: result.Items || [] });
    }

    if (method === "POST") {
      const parsed = parseJsonBody(event);
      if (!parsed.ok) return json(400, { error: parsed.error });
      const body = parsed.data;
      const safeId = typeof body.id === "string" ? body.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 96) : "";
      const safeTitle = typeof body.title === "string" ? body.title.trim().slice(0, 140) : "";
      if (!safeId || !safeTitle) {
        return json(400, { error: "Both memory id and title are required." });
      }
      const item = {
        PK,
        SK: `MEMORY#${safeId}`,
        id: safeId,
        title: safeTitle,
        cookName: String(body.cookName || "Family Member").slice(0, 80),
        language: String(body.language || "Hindi").slice(0, 40),
        cuisine: String(body.cuisine || "Home Cooking").slice(0, 60),
        ...(typeof body.mediaObjectKey === "string" &&
        body.mediaObjectKey.startsWith("memories/") &&
        !body.mediaObjectKey.includes("..")
          ? { mediaObjectKey: body.mediaObjectKey }
          : {}),
        ...(typeof body.contentHash === "string" && body.contentHash.trim()
          ? { contentHash: body.contentHash.trim().toLowerCase().slice(0, 128) }
          : {}),
        transcript: Array.isArray(body.transcript) ? body.transcript.slice(0, 40) : [],
        ingredients: Array.isArray(body.ingredients) ? body.ingredients.slice(0, 40) : [],
        stages: Array.isArray(body.stages) ? body.stages.slice(0, 20) : [],
        steps: Array.isArray(body.steps) ? body.steps.slice(0, 20) : [],
        variations: Array.isArray(body.variations) ? body.variations.slice(0, 15) : [],
        createdAt: new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return json(201, { memory: item });
    }

    if (method === "PATCH" && id) {
      if (id.includes("..")) return json(400, { error: "Invalid memory id." });
      const parsed = parseJsonBody(event);
      if (!parsed.ok) return json(400, { error: parsed.error });
      const body = parsed.data;
      const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 140) : undefined;
      const updates = [];
      const names = {};
      const values = {};

      if (title) {
        updates.push("#title = :title");
        names["#title"] = "title";
        values[":title"] = title;
      }
      if (typeof body.cookName === "string" && body.cookName.trim()) {
        updates.push("cookName = :cookName");
        values[":cookName"] = body.cookName.trim().slice(0, 80);
      }
      if (Array.isArray(body.ingredients)) {
        updates.push("ingredients = :ingredients");
        values[":ingredients"] = body.ingredients.slice(0, 40);
      }
      if (Array.isArray(body.variations)) {
        updates.push("variations = :variations");
        values[":variations"] = body.variations.slice(0, 15);
      }
      if (updates.length === 0) {
        return json(400, { error: "No updatable fields provided." });
      }
      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK, SK: `MEMORY#${id}` },
          UpdateExpression: `SET ${updates.join(", ")}`,
          ...(Object.keys(names).length ? { ExpressionAttributeNames: names } : {}),
          ExpressionAttributeValues: values,
        })
      );
      return json(200, { ok: true, id });
    }

    if (method === "DELETE" && id) {
      if (id.includes("..")) return json(400, { error: "Invalid memory id." });
      // Remove orphaned S3 object before deleting metadata to prevent lingering storage bills
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK, SK: `MEMORY#${id}` } })
      );
      const mediaKey = existing?.Item?.mediaObjectKey;
      if (
        typeof mediaKey === "string" &&
        BUCKET_NAME &&
        mediaKey.startsWith("memories/") &&
        !mediaKey.includes("..")
      ) {
        await s3.send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: mediaKey }));
      }
      await ddb.send(
        new DeleteCommand({ TableName: TABLE_NAME, Key: { PK, SK: `MEMORY#${id}` } })
      );
      return json(200, { ok: true, deleted: id });
    }

    return json(405, { error: "Method not allowed." });
  } catch (err) {
    console.error("MemoriesApiFunction error:", err);
    return json(500, { error: "Database operation failed. Please verify table permissions and retry." });
  }
}
