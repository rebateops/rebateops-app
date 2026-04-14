export interface Env {
  APP_BASE_URL: string;
  REBATEOPS_AUTOMATION_TOKEN: string;
}

type WorkerExecutionContext = {
  waitUntil(promise: Promise<unknown>): void;
};

type TriggerResult = {
  ok: boolean;
  status: number;
  body: unknown;
};

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, "");
}

async function triggerAutomationCycle(env: Env): Promise<TriggerResult> {
  const url = `${normalizeBaseUrl(env.APP_BASE_URL)}/api/automation/run-cycle`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.REBATEOPS_AUTOMATION_TOKEN}`,
      "content-type": "application/json",
      "user-agent": "rebateops-cloudflare-automation-runner",
    },
  });

  const text = await response.text();
  let body: unknown = text;

  try {
    body = text ? JSON.parse(text) : null;
  } catch {}

  return {
    ok: response.ok,
    status: response.status,
    body,
  };
}

const worker = {
  async scheduled(_controller: unknown, env: Env, ctx: WorkerExecutionContext) {
    ctx.waitUntil(triggerAutomationCycle(env));
  },

  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        runner: "cloudflare-cron",
        target: normalizeBaseUrl(env.APP_BASE_URL),
      });
    }

    if (url.pathname === "/run" && request.method === "POST") {
      const result = await triggerAutomationCycle(env);
      return Response.json(result, { status: result.ok ? 200 : 502 });
    }

    return Response.json(
      {
        ok: true,
        runner: "cloudflare-cron",
        endpoints: {
          health: "/health",
          run: "POST /run",
        },
      },
      { status: 200 },
    );
  },
};

export default worker;
