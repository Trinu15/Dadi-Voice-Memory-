# Dadi Voice Memory — AWS Cost-Conscious Deployment Guide

This guide describes how to deploy the optional serverless AWS backend for **Dadi Voice Memory** while prioritizing **Free Tier–eligible**, **pay-per-use**, **zero-idle-cost** services.

> **Important:** Always check your specific AWS account's Free Tier eligibility, service quotas, and regional pricing in the **AWS Billing & Cost Management** console before deploying. No AWS resources are created automatically by this application.

---

## 1. Architecture Choices (Free-Tier First)

| Service | Configuration Used | Why It Minimizes Cost |
| :--- | :--- | :--- |
| **Amazon S3** | Private bucket, AES256 encryption, versioning suspended, 1-day multipart abort + 7-day `tmp/` lifecycle | Zero idle compute; prevents duplicate/orphaned version storage |
| **Amazon DynamoDB** | Single-table design, `PAY_PER_REQUEST`, PITR disabled, TTL enabled, `KEYS_ONLY` duplicate-hash GSI | Zero hourly spend when idle; detects duplicate uploads before storing |
| **AWS Lambda** | `arm64` (Graviton2), 256–512 MB, short timeouts, `ReservedConcurrentExecutions` capped at 3–5 | Lower cost per GB-second and hard guard against runaway invocations |
| **API Gateway** | **HTTP API** (not REST API), throttled at 5 req/sec steady / 10 burst | Significantly cheaper per million requests than REST API |
| **CloudWatch Logs** | Explicit `7 days` retention on every Lambda log group | Prevents log storage from growing indefinitely |
| **Strands Agents** | Runs inside the single Python 3.12 Lambda (`ENABLE_STRANDS_REASONING` off by default) | Avoids Step Functions, ECS, or always-on agent servers |
| **AWS Amplify** (optional) | Static Vite build (`dist/`) deployment | Check account Free Tier build-minute & bandwidth quotas before enabling |

### Intentionally Avoided
- **EC2 instances** or always-on servers
- **NAT Gateways** (no VPC attached to Lambdas)
- **Amazon RDS / Aurora** or dedicated database clusters
- **API Gateway REST API**
- **Step Functions**, **SQS**, or **ECS/Fargate** for the MVP flow
- **Duplicate S3 copies** of uploaded videos

---

## 2. Pre-Deployment Checklist (Recommended)

1. Open **AWS Billing & Cost Management → Free Tier** to verify your account's remaining allowances.
2. Create an **AWS Budget** alert (for example, **$1** and **$5** monthly forecast alerts) notifying your email.
3. Confirm your chosen region (e.g., `us-east-1` or `ap-south-1`).

---

## 3. Deploy the Serverless Backend (Opt-In via AWS SAM)

Prerequisites: AWS CLI configured for your hackathon account + AWS SAM CLI.

```bash
cd aws
sam build --use-container
sam deploy --guided
```

During `--guided`:
- Set `AllowedOrigin` to your frontend URL (e.g., your Amplify URL or `http://localhost:3000`).
- Keep `MaxUploadBytes` at `26214400` (25 MB).
- Record the `HttpApiUrl` output printed at the end.

Connect your running Express app (`server.ts`) to this backend by setting the server-side environment variable (never in frontend `VITE_*` code):

```bash
AWS_API_GATEWAY_URL=https://<api-id>.execute-api.<region>.amazonaws.com
```

---

## 4. Deploy the Frontend to AWS Amplify (Optional)

1. Push the repository to GitHub/CodeCommit.
2. Open **AWS Amplify Hosting → Host web app**.
3. Use build command `npm run build` and output directory `dist`.
4. Note: If you need server-side `/api/*` Gemini routes without an always-on Express server, invoke Gemini via your Lambda backend or keep Express hosted strictly inside your hackathon sandbox environment—never put `GEMINI_API_KEY` or AWS keys in frontend `VITE_*` variables.

---

## 5. Clean Up After the Hackathon (Zero Ongoing Cost)

Remove all serverless resources cleanly:

```bash
cd aws
sam delete
```

*(Note: `MediaBucket` has `DeletionPolicy: Retain` to protect family videos from accidental deletion. Empty and remove it manually in S3 once you have backed up any recordings you want to keep.)*
