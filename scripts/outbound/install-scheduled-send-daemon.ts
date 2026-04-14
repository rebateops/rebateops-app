import { ensureScheduledSendDaemonInstalled } from "@/lib/scheduled-send-daemon";

async function main() {
  const status = await ensureScheduledSendDaemonInstalled();

  console.log(
    JSON.stringify(
      {
        label: status.label,
        loaded: status.loaded,
        plistPath: status.plistPath,
        stdoutPath: status.stdoutPath,
        stderrPath: status.stderrPath,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
