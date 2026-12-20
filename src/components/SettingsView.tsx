import React, { useEffect, useState } from "react";
import { ShieldCheck, Download, RotateCcw, Server, AlertTriangle } from "lucide-react";
import { RecipeMemory } from "../types/memory";
import { ConfirmDialog } from "./ConfirmDialog";

interface SettingsViewProps {
  memories: RecipeMemory[];
  onResetDemoData: () => void;
  onNotify: (title: string, description?: string, variant?: "success" | "info" | "error") => void;
}

interface HealthResponse {
  ok: boolean;
  geminiConfigured: boolean;
  awsApiConfigured?: boolean;
  limits?: {
    maxFrames: number;
    maxVideoMb: number;
    maxDurationSec: number;
    requestsPerWindow: number;
    windowMinutes: number;
  };
}

const INCLUDED_AWS_SERVICES = [
  {
    name: "AWS Lambda (ARM64)",
    config: "256–512 MB · 3–5 max concurrency · 7-day log retention",
    role: "Lightweight presign, CRUD, and Strands orchestration handlers.",
  },
  {
    name: "Amazon S3",
    config: "Private bucket · versioning suspended · lifecycle cleanup",
    role: "Single-copy storage for original cooking videos and audio segments.",
  },
  {
    name: "Amazon DynamoDB",
    config: "PAY_PER_REQUEST · single-table · PITR off · TTL enabled",
    role: "Recipe metadata, transcripts, variations, and duplicate-hash index.",
  },
  {
    name: "API Gateway HTTP API",
    config: "Throttled 5 req/s steady, 10 burst",
    role: "Cheaper serverless API entry point for presign & metadata routes.",
  },
  {
    name: "Strands Agents",
    config: "Runs inside Python 3.12 Lambda (no extra servers)",
    role: "Aligns speech timestamps with visual cooking stages and audits andaaz honesty.",
  },
  {
    name: "AWS Amplify Hosting",
    config: "Static Vite dist/ deploy (opt-in)",
    role: "Frontend hosting when eligible under your account's Free Tier.",
  },
];

const AVOIDED_SERVICES = [
  "EC2 instances or always-on servers",
  "NAT Gateways or VPC-attached Lambdas",
  "Amazon RDS / Aurora databases",
  "API Gateway REST API (higher per-request pricing)",
  "Step Functions, SQS, or ECS/Fargate for MVP",
  "Duplicate video copies or unthrottled retries",
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  memories,
  onResetDemoData,
  onNotify,
}) => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error("Health check failed");
        return r.json();
      })
      .then((d) => setHealth(d as HealthResponse))
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setHealth({ ok: false, geminiConfigured: false, awsApiConfigured: false });
      });
    return () => controller.abort();
  }, []);

  const handleExportCookbook = () => {
    const clean = memories.map(({ videoObjectUrl: _v, ...rest }) => rest);
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dadi-voice-memory-cookbook-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify("Cookbook exported", "Downloaded your family recipes and transcripts as JSON.", "success");
  };

  const limits = health?.limits || {
    maxFrames: 6,
    maxVideoMb: 25,
    maxDurationSec: 120,
    requestsPerWindow: 12,
    windowMinutes: 10,
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 lg:py-12 space-y-8">
      <div className="pb-8 border-b border-[#E9D9C7]">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C66B43] font-medium mb-2">
          Settings
        </p>
        <h1 className="font-display text-3xl sm:text-4xl text-[#29221E]">
          Privacy, cost guardrails & AWS architecture
        </h1>
      </div>

      {/* Live Readiness & Guardrails */}
      <section className="bg-white border border-[#E9D9C7] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-[#C66B43]">
            <Server className="w-5 h-5" />
            <h2 className="font-display text-2xl text-[#29221E]">Active Runtime & Usage Caps</h2>
          </div>
          <span className="text-xs text-[#82776E]">
            {health === null
              ? "Checking backend…"
              : `Gemini: ${health.geminiConfigured ? "ready" : "not configured"} · AWS API: ${
                  health.awsApiConfigured ? "connected" : "local preview"
                }`}
          </span>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-4 border-t border-[#E9D9C7] text-xs">
          <div>
            <dt className="text-[#82776E]">Max Clip Size</dt>
            <dd className="font-display text-2xl text-[#29221E] font-tabular mt-0.5">
              {limits.maxVideoMb} MB
            </dd>
          </div>
          <div>
            <dt className="text-[#82776E]">Max Clip Duration</dt>
            <dd className="font-display text-2xl text-[#29221E] font-tabular mt-0.5">
              {limits.maxDurationSec}s
            </dd>
          </div>
          <div>
            <dt className="text-[#82776E]">Max Keyframes</dt>
            <dd className="font-display text-2xl text-[#29221E] font-tabular mt-0.5">
              {limits.maxFrames}
            </dd>
          </div>
          <div>
            <dt className="text-[#82776E]">Rate Limit</dt>
            <dd className="font-display text-2xl text-[#29221E] font-tabular mt-0.5">
              {limits.requestsPerWindow} / {limits.windowMinutes}m
            </dd>
          </div>
        </dl>

        <div className="flex items-start gap-2.5 pt-4 border-t border-[#E9D9C7] text-xs text-[#82776E] leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-[#C66B43] shrink-0 mt-0.5" />
          <p>
            No AWS resources are deployed automatically. Verify your specific AWS account's Free
            Tier eligibility, quotas, and regional pricing, and configure an AWS Budget alert
            before deploying the optional serverless stack in <span className="font-mono text-[#29221E]">/aws/template.yaml</span>.
          </p>
        </div>
      </section>

      {/* Free-Tier-First AWS Serverless Stack */}
      <section className="bg-white border border-[#E9D9C7] rounded-2xl p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="font-display text-2xl text-[#29221E]">
            Free-Tier-First Serverless Architecture
          </h2>
          <p className="text-xs text-[#82776E] mt-1 leading-relaxed">
            Implemented as opt-in AWS SAM infrastructure (<span className="font-mono text-[#29221E]">/aws/template.yaml</span>)
            with real Node.js 20 and Python Strands Agents Lambda handlers, zero always-on compute,
            and step-by-step setup in <span className="font-mono text-[#29221E]">/aws/DEPLOYMENT_GUIDE.md</span>.
          </p>
        </div>

        <dl className="divide-y divide-[#E9D9C7]">
          {INCLUDED_AWS_SERVICES.map((svc) => (
            <div key={svc.name} className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-xs">
              <dt className="sm:col-span-4 font-medium text-[#29221E] text-sm">{svc.name}</dt>
              <dd className="sm:col-span-8 space-y-0.5 leading-relaxed">
                <p className="text-[#29221E]">{svc.role}</p>
                <p className="text-[#82776E]">{svc.config}</p>
              </dd>
            </div>
          ))}
        </dl>

        <div className="pt-4 border-t border-[#E9D9C7]">
          <p className="text-xs font-medium text-[#29221E] mb-2">
            Intentionally avoided to prevent surprise charges
          </p>
          <p className="text-xs text-[#82776E] leading-relaxed">
            {AVOIDED_SERVICES.join(" · ")}
          </p>
        </div>
      </section>

      {/* Voice Preservation Ethics */}
      <section className="bg-white border border-[#E9D9C7] rounded-2xl p-6 sm:p-8 space-y-3">
        <div className="flex items-center gap-2.5 text-[#6B785F]">
          <ShieldCheck className="w-5 h-5" />
          <h2 className="font-display text-2xl text-[#29221E]">Voice Preservation Commitment</h2>
        </div>
        <p className="text-sm text-[#82776E] leading-relaxed">
          Dadi Voice Memory preserves a family member's actual recorded voice and never clones,
          imitates, or substitutes synthetic speech. Uploaded recordings require family consent,
          duplicate files are caught via SHA-256 hashing before upload, and API keys or AWS
          credentials never touch frontend code.
        </p>
      </section>

      {/* Local Data Controls */}
      <section className="bg-white border border-[#E9D9C7] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#29221E]">Family Cookbook Backup</h2>
          <p className="text-xs text-[#82776E] mt-1">
            Export your saved recipes, transcripts, and variations, or restore the original demo set.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCookbook}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#29221E] text-[#FAF7F1] rounded-lg hover:bg-[#C66B43] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#29221E] border border-[#E9D9C7] rounded-lg hover:border-[#A8432A] hover:text-[#A8432A] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Library
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset to default demo cookbook?"
        description="This restores Dadi's Gajar Ka Halwa and the default demo recipes and clears any local edits."
        confirmLabel="Reset Cookbook"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onResetDemoData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};
