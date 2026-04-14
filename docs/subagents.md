# True Subagents

Updated: March 24, 2026

## Goal

Run RebateOps with real local worker processes instead of only conceptual role definitions.

## Architecture

- `scripts/agents/orchestrator.mjs`: seeds work and launches the worker pool.
- `scripts/agents/worker.mjs`: runs one role-specific worker process.
- `scripts/agents/enqueue.mjs`: adds ad hoc tasks to the queue.
- `scripts/agents/requeue.mjs`: moves blocked or failed work back to pending.
- `scripts/agents/status.mjs`: shows pending, active, completed, and failed work.
- `runtime/agents/`: local queue, memory, and logs generated at runtime.

Each worker has:

- its own role prompt
- its own memory file in `runtime/agents/memory/`
- its own inbox through role-targeted queued tasks
- the OpenAI model specified for that role
- a minimal-file-access rule: only open files when needed for the current task

This is a true local multi-process setup. It is not just one chat pretending to be multiple roles.

## Roles

- `program_intel`: extracts program rules and watches for documentation gaps
- `workflow_architect`: translates rebate rules into product workflow logic
- `pilot_operator`: sharpens contractor targeting, pilot steps, and messaging
- `claims_guard`: audits risky language and unsupported claims
- `builder_agent`: turns product needs into concrete implementation tasks

## Runtime commands

Initialize and seed the queue:

```bash
npm run agents:init
```

Start all workers:

```bash
npm run agents:start
```

Start all workers once and let each role claim at most one task:

```bash
npm run agents:start -- --seed --once
```

Check runtime status:

```bash
npm run agents:status
```

Requeue blocked tasks after billing or quota is fixed:

```bash
npm run agents:requeue
```

Queue a manual task:

```bash
npm run agents:enqueue -- \
  --role=program_intel \
  --title="Audit new Nicor rule update" \
  --goal="Summarize workflow impact of the update" \
  --context-file=docs/public-packet-analysis.md \
  --success="List rule changes" \
  --success="Recommend workflow updates"
```

Check an individual worker configuration:

```bash
npm run agents:worker -- program_intel --check
```

Run the bounded pre-launch confidence batch:

```bash
npm run agents:confidence-batch -- --check
npm run agents:confidence-batch
```

This batch temporarily stashes stale pending work, runs only the confidence audits for:

- `pilot_operator`
- `claims_guard`
- `workflow_architect`
- `builder_agent`

and then restores the old pending queue after the batch completes. The shared brief for that batch lives at `docs/agent-batches/pre-launch-confidence-batch.md`, and each run writes a batch summary under `runtime/agents/batches/`.

Run the bounded automation audit batch:

```bash
npm run agents:automation-audit-batch -- --check
npm run agents:automation-audit-batch
```

This batch temporarily stashes stale pending work, runs automation-specific audits for:

- `pilot_operator`
- `claims_guard`
- `workflow_architect`
- `builder_agent`

and then restores the old pending queue after the batch completes. The shared brief for that batch lives at `docs/agent-batches/automation-audit-batch.md`, and each run writes a batch summary under `runtime/agents/batches/`.

## OpenAI API key

The local scripts are built. The only human-owned step is getting an OpenAI API key for your account and putting it in the environment.

Current official path:

1. Create or log into your OpenAI Platform account.
2. Go to the API keys page: [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
3. Create a project key.
4. Export it locally as `OPENAI_API_KEY`.

OpenAI's current quickstart docs say to create an API key in the dashboard and set `OPENAI_API_KEY` before making API calls: [Quickstart](https://platform.openai.com/docs/quickstart). For early build mode in this repo, all workers now default to `gpt-5-mini` to keep runtime costs down.

Example shell setup for `zsh`:

```bash
echo 'export OPENAI_API_KEY="YOUR_KEY_HERE"' >> ~/.zshrc
echo 'export OPENAI_AGENT_MODEL="gpt-5-mini"' >> ~/.zshrc
source ~/.zshrc
```

If you want to override a specific worker later, set a role-specific env var such as:

```bash
export OPENAI_BUILDER_MODEL="gpt-5.2"
```

## Notes

- Runtime files are ignored by git.
- The queue is file-based on purpose so the system remains debuggable.
- The current setup does not require a database, Redis, or a web service.
- Workers can create follow-up tasks for other workers after finishing a task.
- Quota and billing errors are classified as `blocked` work instead of generic failures.
