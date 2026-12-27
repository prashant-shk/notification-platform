import { kafka } from "./client.js";

export const USER_PREFERENCES_TOPIC = "user_preferences";
export const USER_PREFERENCES_RETRY_TOPIC = "user_preferences.retry";
export const USER_PREFERENCES_DLQ_TOPIC = "user_preferences.dlq";

let initPromise: Promise<void> | null = null;

async function initializeTopics(): Promise<void> {
  const admin = kafka.admin();
  await admin.connect();

  try {
    await admin.createTopics({
      waitForLeaders: true,
      topics: [
        {
          topic: USER_PREFERENCES_TOPIC,
          numPartitions: 3,
          replicationFactor: 1,
        },
        {
          topic: USER_PREFERENCES_RETRY_TOPIC,
          numPartitions: 2,
          replicationFactor: 1,
        },
        {
          topic: USER_PREFERENCES_DLQ_TOPIC,
          numPartitions: 1,
          replicationFactor: 1,
        },
      ],
    });
  } finally {
    await admin.disconnect();
  }
}

export function initUserPrefTopics(): Promise<void> {
  if (initPromise) return initPromise;

  const pending = initializeTopics().catch((err: unknown) => {
    initPromise = null;
    throw err;
  });
  initPromise = pending;
  return pending;
}
