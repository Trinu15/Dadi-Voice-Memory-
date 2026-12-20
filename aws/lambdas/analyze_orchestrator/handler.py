"""
Lightweight Strands Agents multimodal orchestrator for Dadi Voice Memory.
Runs directly inside a single ARM64 AWS Lambda (zero Step Functions, ECS, or EC2).

Enforces strict MVP cost guardrails:
  - MAX_FRAMES = 6 keyframes per analysis request
  - MAX_DURATION_SEC = 120 seconds per video clip
  - Never duplicates raw media files in S3
  - Never invents exact grams/mL or claims smell/taste from video frames
"""

import json
import os
import re
import boto3
from strands import Agent, tool

TABLE_NAME = os.environ.get("TABLE_NAME", "")
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")
MAX_FRAMES = int(os.environ.get("MAX_FRAMES", "6"))
MAX_DURATION_SEC = int(os.environ.get("MAX_DURATION_SEC", "120"))

ddb = boto3.resource("dynamodb")


def _response(status_code: int, payload: dict) -> dict:
    return {
        "statusCode": status_code,
        "headers": {
            "content-type": "application/json",
            "access-control-allow-origin": ALLOWED_ORIGIN,
            "access-control-allow-headers": "content-type,authorization",
        },
        "body": json.dumps(payload),
    }


def _to_float(value, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


@tool
def validate_mvp_budget(duration_sec: int, frame_count: int) -> dict:
    """Validate that the submitted cooking clip stays within Free-Tier MVP limits."""
    safe_duration = max(0, int(_to_float(duration_sec, 0)))
    safe_frames = max(0, int(_to_float(frame_count, 0)))
    return {
        "within_limits": safe_duration <= MAX_DURATION_SEC and safe_frames <= MAX_FRAMES,
        "max_duration_sec": MAX_DURATION_SEC,
        "max_frames": MAX_FRAMES,
        "received_duration_sec": safe_duration,
        "received_frames": safe_frames,
    }


@tool
def align_speech_and_stages(transcript_segments: list, visual_stages: list) -> dict:
    """Align spoken instructions with nearest visible cooking stage by timestamp."""
    aligned = []
    for stage in visual_stages[:MAX_FRAMES]:
        if not isinstance(stage, dict):
            continue
        ts = _to_float(stage.get("timestampSec"), 0.0)
        nearest = None
        best_delta = float("inf")
        for seg in transcript_segments:
            if not isinstance(seg, dict):
                continue
            delta = abs(_to_float(seg.get("timestampSec"), 0.0) - ts)
            if delta < best_delta:
                best_delta = delta
                nearest = seg
        aligned.append(
            {
                "timestampSec": round(ts, 2),
                "stageTitle": stage.get("title", "Cooking stage"),
                "visualObservation": stage.get("visualObservation", ""),
                "spokenInstruction": nearest.get("text", "") if nearest else "Unclear from audio",
                "alignmentGapSeconds": round(best_delta, 2) if nearest else None,
            }
        )
    return {"aligned_stages": aligned}


@tool
def audit_andaaz_honesty(ingredients: list) -> dict:
    """Ensure vague spoken quantities remain labeled as unknown rather than fabricated grams."""
    vague_markers = ("thoda", "chutki", "mutthi", "andaaz", "zarurat", "little", "pinch", "handful")
    flagged = []
    for item in ingredients:
        spoken = str(item.get("spokenQuantity", "")).lower()
        if any(marker in spoken for marker in vague_markers):
            flagged.append(item.get("name", "Ingredient"))
    return {
        "vague_ingredients_preserved": flagged,
        "rule": "Exact grams/mL must remain unset unless visually measurable or confirmed by the family.",
    }


def _build_agent() -> Agent:
    """Instantiate a lightweight Strands Agent with only cost-bounded local tools."""
    return Agent(
        tools=[validate_mvp_budget, align_speech_and_stages, audit_andaaz_honesty],
        system_prompt=(
            "You are the Dadi Voice Memory orchestration agent. "
            "Keep processing minimal, never invent exact grams/millilitres, "
            "never claim to detect smell or taste from video, and preserve the cook's original spoken words."
        ),
    )


def lambda_handler(event, _context):
    """HTTP API entrypoint coordinating validation, alignment, and DynamoDB persistence."""
    try:
        try:
            body = json.loads(event.get("body") or "{}")
        except (TypeError, json.JSONDecodeError):
            return _response(400, {"error": "Invalid JSON request body."})
        if not isinstance(body, dict):
            return _response(400, {"error": "Request body must be a JSON object."})

        raw_family = str(body.get("familyId") or "default-family")
        family_id = re.sub(r"[^a-zA-Z0-9_-]", "", raw_family)[:48] or "default-family"
        raw_memory_id = str(body.get("memoryId") or "").strip()
        memory_id = re.sub(r"[^a-zA-Z0-9_-]", "", raw_memory_id)[:96]
        duration_sec = int(max(0.0, _to_float(body.get("durationSec"), 0.0)))
        transcript = list(body.get("transcript") or [])[:40]
        ingredients = list(body.get("ingredients") or [])[:40]
        raw_stages = list(body.get("stages") or [])
        budget_check = validate_mvp_budget(duration_sec, len(raw_stages))
        if not budget_check["within_limits"]:
            return _response(
                413,
                {
                    "error": (
                        f"Clip exceeds MVP limit ({MAX_DURATION_SEC}s / {MAX_FRAMES} keyframes). "
                        "Trim or compress your recording to stay within free-tier budgets."
                    ),
                    "limits": budget_check,
                },
            )

        stages = raw_stages[:MAX_FRAMES]

        # Invoke deterministic local orchestration tools (and optionally the Strands Agent
        # reasoning pass when a configured model provider is enabled in Lambda env).
        alignment = align_speech_and_stages(transcript, stages)
        honesty_audit = audit_andaaz_honesty(ingredients)

        strands_summary = None
        if os.environ.get("ENABLE_STRANDS_REASONING") == "true":
            agent = _build_agent()
            result = agent(
                f"Verify alignment honesty for recipe '{body.get('title', 'Family Recipe')}' "
                f"with {len(alignment['aligned_stages'])} stages and "
                f"{len(honesty_audit['vague_ingredients_preserved'])} vague ingredients."
            )
            strands_summary = str(result)

        if TABLE_NAME and memory_id:
            table = ddb.Table(TABLE_NAME)
            table.update_item(
                Key={"PK": f"FAMILY#{family_id}", "SK": f"MEMORY#{memory_id}"},
                UpdateExpression="SET alignedStages = :s, honestyAudit = :h",
                ExpressionAttributeValues={
                    ":s": alignment["aligned_stages"],
                    ":h": honesty_audit,
                },
            )

        return _response(
            200,
            {
                "ok": True,
                "orchestrator": "strands-agents",
                "limits": budget_check,
                "alignedStages": alignment["aligned_stages"],
                "honestyAudit": honesty_audit,
                "strandsSummary": strands_summary,
            },
        )
    except Exception as exc:
        print("AnalyzeOrchestratorFunction error:", str(exc))
        return _response(500, {"error": "Orchestration failed. Check CloudWatch logs (7-day retention)."})
