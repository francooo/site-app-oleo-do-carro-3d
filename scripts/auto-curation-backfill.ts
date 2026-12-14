// Enfileira na curadoria automática todos os carros confirmados que ainda
// não têm ficha e, com --run, já processa a fila aqui mesmo (local).
//   pnpm auto-curate:backfill [--run] [--max=5]
import { enqueueAutoCuration } from "../lib/db/queries/auto-curation-jobs";
import { listUncuratedVehicles } from "../lib/db/queries/curation-queue";
import { carFromVehicle } from "../lib/domain/auto-curation";

async function main() {
  const cars = await listUncuratedVehicles();
  let queued = 0;
  for (const v of cars) {
    const r = carFromVehicle(v);
    if (!r.ok) {
      console.log(`- pulado ${v.make} ${v.model} ${v.year}: ${r.reason}`);
      continue;
    }
    const job = await enqueueAutoCuration(r.car);
    console.log(`+ ${job.status.padEnd(9)} ${job.layoutCode}`);
    if (job.status === "queued") queued++;
  }
  console.log(`${queued} na fila.`);

  if (process.argv.includes("--run")) {
    const max = Number(process.argv.find((a) => a.startsWith("--max="))?.slice(6) ?? 5);
    const { runPendingJobs } = await import("../lib/auto-curation/run-job");
    console.log(JSON.stringify(await runPendingJobs({ max }), null, 2));
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
