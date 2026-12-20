# Dadi Voice Memory

> *Don't just save her recipe. Save the way she tells it.*

**Dadi Voice Memory** transforms family cooking videos into structured, beginner-friendly heirloom recipes while preserving your grandmother's original voice, cooking wisdom, and stories—without synthetic voice cloning.

---

## Features

- **Voice Memory Studio**: Three-panel synchronized workspace pairing a waveform audio/video player with key cooking frames, a **CookState Vision** stage timeline, **PinchSense AI** colloquial measurement notes, and a timestamped transcript.
- **Original Voice Preservation**: Links every recipe step directly to the exact moment in the original family recording so you can replay her actual words when you need them.
- **PinchSense AI (Honest Measurements)**: Interprets colloquial phrases like *"thoda sa ghee"* or *"ek chutki elaichi"* alongside visual evidence, clearly distinguishing spoken cues, visual observations, AI interpretations, and family-confirmed quantities.
- **Cook Along Mode**: Step-by-step kitchen companion with optional visual stage comparison (`POST /api/check-cooking`) to compare your current cooking photo against the reference stage.
- **Living Family Cookbook & Heritage Collections**: Organize recipes across collections (*Dadi's Recipes*, *Festive Special*, *Traditional Sweets*, *Family Favourites*, *Regional Recipes*) and preserve generational variations (*Dadi's Version*, *Mother's Version*, *My Version*).
- **Guided Demo Walkthrough**: Includes preloaded demonstration memories (starting with *Dadi's Gajar Ka Halwa*) so you can explore the full experience before uploading your own videos.
- **Local-First with Optional AWS Serverless Backend**: Runs locally with browser storage out of the box, and includes an optional cost-conscious AWS SAM template (`/aws`) for S3 presigned uploads and DynamoDB persistence.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Server**: Express (`server.ts`) with Vite dev middleware and production static serving
- **AI (Server-Side)**: `@google/genai` SDK (`gemini-3.5-transcribe` for audio transcription and `gemini-helium` for multimodal frame analysis and visual cooking checks)
- **Optional Cloud Backend**: AWS SAM (`aws/template.yaml`) — Amazon S3, DynamoDB (single-table On-Demand), API Gateway HTTP API, AWS Lambda (`arm64`)

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (20+ recommended)
- A **Gemini API key** (for analyzing uploaded videos and checking cooking photos)

### Installation

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"

# Optional — only needed if you deploy the /aws serverless backend
AWS_API_GATEWAY_URL=""
```

> Never place `GEMINI_API_KEY` or AWS credentials in frontend `VITE_*` variables. All AI and AWS calls run server-side in `server.ts`.

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Express + Vite development server on port `3000` |
| `npm run build` | Build the Vite frontend (`dist/`) and bundle `server.ts` (`server.js`) |
| `npm start` | Run the production server (`node server.js`) |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Remove build outputs (`dist/` and `server.js`) |

---

## Server API Routes

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Returns server status, configuration flags, and MVP usage limits |
| `/api/analyze-memory` | `POST` | Transcribes audio and analyzes up to 6 extracted video frames into structured transcript, ingredients, stages, and steps |
| `/api/check-cooking` | `POST` | Compares an uploaded cooking photo against a target reference stage using strictly observable visual cues |
| `/api/aws/presign-upload` | `POST` | Optional proxy to AWS API Gateway `/uploads/presign` for direct S3 uploads |

Built-in MVP guardrails enforce a maximum of 6 frames, 25 MB upload size, 120 seconds duration, and 12 analysis requests per 10-minute window per client IP.

---

## Project Structure

```text
├── aws/                        # Optional serverless AWS SAM backend
│   ├── lambdas/
│   │   ├── analyze_orchestrator/   # Python 3.12 orchestrator Lambda
│   │   ├── memories_api/           # DynamoDB CRUD + S3 cleanup Lambda
│   │   └── presign_upload/         # S3 presigned URL generator Lambda
│   ├── DEPLOYMENT_GUIDE.md
│   └── template.yaml
├── src/
│   ├── assets/images/          # Bundled heirloom photography assets
│   ├── components/             # Views & UI components (Voice Studio, Cook Along, etc.)
│   ├── data/demoMemories.ts    # Preloaded demonstration recipes
│   ├── types/memory.ts         # Shared TypeScript interfaces
│   ├── utils/media.ts          # Storage & media formatting helpers
│   ├── App.tsx                 # Main app state & navigation shell
│   ├── index.css               # Tailwind v4 theme & design tokens
│   └── main.tsx
├── server.ts                   # Express backend & Gemini API routes
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Optional AWS Deployment

See [`aws/DEPLOYMENT_GUIDE.md`](aws/DEPLOYMENT_GUIDE.md) for instructions on deploying the Free Tier–first serverless backend using AWS SAM (`sam build --use-container && sam deploy --guided`), connecting `AWS_API_GATEWAY_URL`, and cleaning up resources afterwards.

---

## Privacy & Honesty Principles

- **No synthetic voice cloning**: Original recorded speech is preserved as-is; demo memories clearly indicate they contain no real audio recording.
- **Evidence separation**: Transcripts, visual observations, AI interpretations, and uncertain items are always separated.
- **No fabricated measurements or senses**: Exact weights are never invented from vague phrases, and the AI never claims to detect smell, aroma, or taste from video frames.
