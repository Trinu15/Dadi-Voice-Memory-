# Dadi Voice Memory

> **Don't just save her recipe. Save the way she tells it.**

Dadi Voice Memory transforms family cooking videos into clear,
beginner-friendly recipes while preserving the cook's original voice,
expressions, techniques, and cultural knowledge.

**Live demo:** https://dadi-voice-memory.netlify.app/

------------------------------------------------------------------------

## Table of Contents

-   [About the Project](#about-the-project)
-   [The Problem](#the-problem)
-   [Our Solution](#our-solution)
-   [Core Features](#core-features)
-   [How It Works](#how-it-works)
-   [Example: Gajar Ka Halwa](#example-gajar-ka-halwa)
-   [Technology Stack](#technology-stack)
-   [Architecture](#architecture)
-   [Getting Started](#getting-started)
-   [Environment Variables](#environment-variables)
-   [AWS Cost-Conscious Design](#aws-cost-conscious-design)
-   [Privacy and Responsible AI](#privacy-and-responsible-ai)
-   [Project Status](#project-status)
-   [Future Enhancements](#future-enhancements)
-   [Why It Matters](#why-it-matters)

------------------------------------------------------------------------

## About the Project

Family recipes are more than ingredient lists. They carry memories,
regional traditions, personal techniques, and the voices of the people
who taught us how to cook.

But many family recipes are passed down verbally. Instructions such as
*"add a little," "cook until it looks right,"* or *"stir until it
reaches the right consistency"* can be difficult for someone learning to
cook.

**Dadi Voice Memory** helps preserve that knowledge. It turns a cooking
video into a structured recipe and connects each recipe step to the
relevant moment in the original recording.

The goal is not to replace the person behind the recipe. It is to help
future generations learn from them.

## The Problem

-   Family cooking knowledge is often shared informally and may never be
    written down.
-   Important details are communicated through voice, gestures, timing,
    and visual cues.
-   Beginners may not understand approximate quantities or descriptions
    of cooking stages.
-   A conventional recipe can preserve instructions but lose the
    personality and voice of the person who taught them.

## Our Solution

Upload a family cooking video and use AI-assisted analysis to help
create:

1.  A structured, easy-to-follow recipe.
2.  A transcript of the cook's instructions.
3.  Original audio clips linked to the relevant recipe steps.
4.  Visual observations about ingredients and cooking stages.
5.  Clear indications of what was observed, inferred, confirmed, or left
    uncertain.

The original recording remains central to the experience.

## Core Features

### 1. Dadi Voice Memory

Preserve the cook's **actual original voice**.

-   Extract or reference audio from the uploaded recording.
-   Transcribe spoken instructions.
-   Associate timestamped audio segments with recipe steps.
-   Let users play the original audio for an individual step.
-   Support transcript-to-video seeking where available.

**Important:** The project is designed to preserve original recordings.
It does not need to clone or synthetically recreate a family member's
voice.

### 2. PinchSense AI

Interpret everyday cooking measurements and approximate quantities.

Examples include:

-   "Thoda sa" --- a little.
-   "Ek chutki" --- a pinch.
-   "Ek mutthi" --- a handful.
-   "Andaaze se" --- by estimation.

PinchSense should explain these expressions in beginner-friendly
language without pretending that an exact measurement was stated when it
was not.

### 3. CookState Vision

Identify visible cooking stages from the video, such as:

-   Raw ingredients.
-   Sautéing.
-   Softening.
-   Simmering or reducing.
-   Thickening.
-   Finished dish.

These are visual observations, not claims about smell or taste.

### 4. AI-Assisted Recipe Generation

Turn spoken instructions and visual evidence into a structured recipe
with:

-   Ingredients.
-   Preparation notes.
-   Numbered cooking steps.
-   Approximate timing when supported by evidence.
-   Linked original audio segments.
-   Helpful beginner explanations.

### 5. Cook Along Mode

Follow the recipe one step at a time, replay the original instruction,
and move through the cooking process at a comfortable pace.

### 6. Family Heritage Cookbook

Keep family recipes together as a digital cookbook, preserving the story
and source recording behind each dish.

### 7. Recipe DNA

Capture family-specific variations, substitutions, and techniques so
that different versions of a dish can be remembered without treating one
version as the only correct one.

### 8. What Went Wrong? (Planned)

A future assistance feature could compare a user's cooking photo with
reference stages and offer cautious, practical suggestions. Any such
guidance should communicate uncertainty clearly.

## How It Works

1.  **Upload:** Select a family cooking video.
2.  **Understand:** Analyze available speech and visual content.
3.  **Transcribe:** Create a transcript with timestamps.
4.  **Preserve:** Keep the original audio available for playback.
5.  **Align:** Connect relevant audio segments to recipe steps.
6.  **Generate:** Create a structured recipe grounded in the recording.
7.  **Cook:** Follow the recipe and replay the original instructions.

## Example: Gajar Ka Halwa

A family video of Dadi making Gajar Ka Halwa can become a recipe that
includes:

-   Ingredient and preparation information.
-   Step-by-step instructions.
-   Visual observations such as grated carrots softening or the mixture
    thickening.
-   Dadi's original audio linked to the relevant steps.
-   Explanations of phrases such as "cook it until it becomes thick."

The result is more than a written recipe: it is a way to revisit how the
dish was actually taught.

## Technology Stack

The following table describes the intended project architecture. Update
the status column to reflect what is actually integrated in the current
repository.

  -----------------------------------------------------------------------
  Layer                   Technology              Purpose
  ----------------------- ----------------------- -----------------------
  Frontend                React, TypeScript       User interface

  Styling                 Tailwind CSS            Responsive visual
                                                  design

  AI analysis             Gemini multimodal API   Analyze supported
                                                  video, image, and text
                                                  inputs

  Backend                 AWS Lambda              Serverless application
                                                  logic

  API                     Amazon API Gateway      Backend HTTP endpoints

  Media storage           Amazon S3               Store uploaded video
                                                  and audio privately

  Metadata                Amazon DynamoDB         Store recipes,
                                                  transcripts, and
                                                  timestamps

  Hosting                 Netlify (current live   Host the current
                          demo)                   website

  Optional AWS hosting    AWS Amplify Hosting     Possible future
                                                  frontend hosting

  Agent orchestration     Strands Agents          Coordinate multi-step
                          (optional)              AI workflows
  -----------------------------------------------------------------------

> **Implementation note:** Listing a technology here does not mean it is
> already connected or deployed. Keep the README accurate by marking
> integrations as implemented, in progress, or planned.

## Architecture

The intended serverless flow is:

``` text
                    ┌──────────────────────┐
                    │   React Web App      │
                    │   (Current: Netlify) │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │   API Gateway        │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │   AWS Lambda         │
                    │   Application Logic  │
                    └──────┬─────────┬─────┘
                           │         │
                 ┌─────────▼─┐   ┌───▼────────────┐
                 │  Amazon   │   │   DynamoDB     │
                 │  S3       │   │   Recipe and   │
                 │  Media    │   │   Transcript   │
                 └───────────┘   └────────────────┘
                           │
                           ▼
                    ┌──────────────────────┐
                    │ Gemini API           │
                    │ AI-assisted analysis │
                    └──────────────────────┘
```

The browser should upload media using short-lived, presigned S3 URLs
rather than receiving AWS credentials. AI-provider credentials and AWS
secrets must remain on the server side.

## Getting Started

### Prerequisites

-   Node.js (use the version specified by the project, if present).
-   npm.
-   Git.
-   API credentials only if you are running connected AI/backend
    features.

### Installation

Clone your repository:

``` bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd YOUR_PROJECT_FOLDER
```

Install dependencies:

``` bash
npm install
```

Create a local environment file if the project uses Vite:

``` bash
cp .env.example .env
```

Add the required values to `.env` (see [Environment
Variables](#environment-variables)).

Start the development server:

``` bash
npm run dev
```

Create a production build:

``` bash
npm run build
```

Preview the production build if the project provides the standard Vite
preview script:

``` bash
npm run preview
```

> Replace `YOUR_GITHUB_REPOSITORY_URL` and `YOUR_PROJECT_FOLDER` with
> the actual repository URL and folder name. The commands may need
> adjustment if the exported project uses a different framework or
> package manager.

## Environment Variables

For a Vite frontend, a public API base URL may be configured as:

``` env
VITE_API_BASE_URL=https://your-api-id.execute-api.your-region.amazonaws.com
```

Only non-secret configuration belongs in frontend environment variables.
**Never put AWS access keys, Gemini API keys, private tokens, or other
secrets in variables prefixed with `VITE_`** because frontend values can
be exposed to users.

Store provider credentials in an appropriate server-side secret or
environment configuration and grant backend components only the
permissions they need.

## AWS Cost-Conscious Design

The project is intended to use AWS free-eligible or low-cost serverless
resources wherever possible.

Potential AWS components:

-   **Amazon S3:** private storage for uploaded media.
-   **AWS Lambda:** lightweight backend processing.
-   **Amazon API Gateway HTTP API:** application endpoints.
-   **Amazon DynamoDB:** recipe and transcript metadata.
-   **AWS Amplify Hosting:** optional hosting for the frontend.

Cost and free-tier eligibility depend on the AWS account, region,
service configuration, and current AWS terms. Check the current pricing
and Free Tier details before deploying. Do not assume that every service
or usage level is free.

Cost-conscious practices:

-   Use short, compressed demo videos.
-   Avoid unnecessary duplicate uploads and processing.
-   Configure lifecycle rules for temporary files where appropriate.
-   Avoid always-on infrastructure when a serverless option is
    sufficient.
-   Set AWS Budgets and billing alerts. Alerts are not necessarily hard
    spending limits.
-   Use least-privilege IAM policies.
-   Keep S3 buckets private and use short-lived presigned URLs.
-   Monitor usage and remove unused resources after testing.

Gemini or another external AI provider may have separate quotas, rate
limits, and charges that are not covered by AWS credits.

## Privacy and Responsible AI

Family recordings can be deeply personal. The application should:

-   Obtain permission from the people whose recordings are uploaded.
-   Keep private media private by default.
-   Avoid exposing storage URLs or credentials publicly.
-   Preserve original audio rather than silently replacing it with
    generated speech.
-   Distinguish clearly between direct speech, visual observations, AI
    interpretations, and user-confirmed information.
-   Mark uncertain quantities and timings as estimates or unknowns.
-   Never claim to infer smell or taste from video alone.
-   Avoid inventing ingredients, measurements, or steps that are not
    supported by the source.

## Project Status

**Live demo:** https://dadi-voice-memory.netlify.app/

The current public website is hosted on Netlify. AWS backend services
and integrations should be described as implemented only after they have
actually been configured and tested.

Before submitting the project, update this section with:

-   Which features work in the live demo.
-   Which AI integrations are connected.
-   Whether uploads are stored in S3 or handled only in the
    browser/demo.
-   Whether recipes and transcripts are persisted in DynamoDB or another
    database.
-   Any known limitations of the current build.

## Future Enhancements

-   Support for more Indian languages and regional dialects.
-   Improved transcript editing and correction by family members.
-   More robust alignment between spoken instructions and recipe steps.
-   Family-shared cookbooks with appropriate access controls.
-   Recipe variations and family contribution history.
-   Optional cooking-stage feedback with clear confidence and
    limitations.
-   Export recipes as printable cards or a family cookbook.

## Why It Matters

A recipe can tell us what to cook. A recording can remind us who taught
us.

Dadi Voice Memory aims to preserve both: the practical knowledge in a
family recipe and the human voice that makes it meaningful.

> **Don't just save her recipe. Save the way she tells it.**
