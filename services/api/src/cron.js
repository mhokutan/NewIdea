// Which job a cron run does (owner decision 2026-12-16, free plan): the Cloudflare free plan allows 5 cron triggers
// for the whole account and they were all used (dovelet-push 1, promovote-api 3, promovote-landing 1), so the Hauling
// watchdog could not get one. The two hourly triggers of this Worker ("0 * * * *" and "7 * * * *") are now ONE
// trigger, "0,7 * * * *", and the job is picked from the UTC minute of event.scheduledTime (event.cron is the same
// string for both minutes). Same jobs, same minutes, same order as before.
export const DAILY = "17 4 * * *";
export const HOURLY = "0,7 * * * *";

/** "daily", "on_the_hour" (minute 0), "seven_past" (minute 7) or null. The old single crons still map (a rollback
 * to the old wrangler.jsonc keeps working with this code). */
export function cronJob(cron, scheduledTime) {
  if (cron === DAILY) return "daily";
  if (cron === "0 * * * *") return "on_the_hour";
  if (cron === "7 * * * *") return "seven_past";
  if (cron === HOURLY) {
    const minute = new Date(Number(scheduledTime)).getUTCMinutes();
    return minute === 0 ? "on_the_hour" : minute === 7 ? "seven_past" : null;
  }
  return null;
}

// Runs the steps one after the other; a failing step is logged with its name and never stops the next one.
export async function runSteps(steps) {
  for (const [name, fn] of steps) {
    try { await fn(); } catch (e) { console.error(`${name}_failed`, e?.message); }
  }
}

/** The scheduled handler body. `jobs` holds the step lists per job (index.js passes the real ones, tests fakes). */
export function runCron(event, jobs) {
  const job = cronJob(event.cron, event.scheduledTime);
  if (!job) {
    console.warn("cron_unknown_minute", event.cron, new Date(Number(event.scheduledTime)).toISOString());
    return Promise.resolve(null);
  }
  return runSteps(jobs[job]).then(() => job);
}
