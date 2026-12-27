import { Redis } from "ioredis";
import type { Consumer, EachMessagePayload } from "kafkajs";
import { prefPool as pool } from "../../../db/pool.js";
import { userPrefSchema } from "../../../types/userPref.js";
import {
  NonRetryableError,
  routeConsumerFailure,
} from "../../FailureHandler/failurehandler.js";
import { kafka } from "../../client.js";
import {
  USER_PREFERENCES_RETRY_TOPIC,
  USER_PREFERENCES_TOPIC,
} from "../../init-userPref-topics.js";

const baseGroupId = process.env.KAFKA_PREF_GROUP_ID ?? "user-pref-consumer";

const consumer = kafka.consumer({ groupId: `${baseGroupId}-main` });
const retryConsumer = kafka.consumer({ groupId: `${baseGroupId}-retry` });
const producer = kafka.producer();

const redis = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
});
redis.on("error", (e) => console.error("[redis]", e.message));

function createMessageHandler(activeConsumer: Consumer) {
  return async (payload: EachMessagePayload): Promise<void> => {
    const { topic, partition, message, heartbeat } = payload;
    const rawValue = message.value;
    if (!rawValue) return;

    // REPLACES pause/throw. Main topic has no header, so it never waits
    const due = Number(message.headers?.["x-retry-after"]?.toString() ?? 0);
    while (Date.now() < due) {
      await new Promise<void>((resolve) =>
        setTimeout(resolve, Math.min(1000, due - Date.now()))
      );
      await heartbeat(); // tells Kafka this consumer is still alive
    }

    try {
      const rawEvent: unknown = JSON.parse(rawValue.toString());
      const event = userPrefSchema.parse(rawEvent);
      const clientId = message.headers?.["x-client_org"]?.toString();
      const eventTime = Number(message.headers?.["x-event-time"]?.toString() ?? "");

      if (!clientId || !Number.isFinite(eventTime) || eventTime <= 0) {
        throw new NonRetryableError(
          "Missing or invalid x-client_org or x-event-time header"
        );
      }

      const result = await pool.query(
        `INSERT INTO userPref (client_id, ext_user_id, preferences, updated_at)
         VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))
         ON CONFLICT (client_id, ext_user_id) DO UPDATE
           SET preferences = EXCLUDED.preferences,
               updated_at = EXCLUDED.updated_at
           WHERE userPref.updated_at <= EXCLUDED.updated_at`,
        [clientId, event.user_id, event.preferences, eventTime]
      );

      if (result.rowCount && result.rowCount > 0) {
        const cacheKey = `pref:${clientId}:${event.user_id}`;
        await redis.set(cacheKey, JSON.stringify(event.preferences), "EX", 3600);
      }
    } catch (err) {
      await routeConsumerFailure(producer, payload, err);
    }

    await activeConsumer.commitOffsets([
      { topic, partition, offset: (Number(message.offset) + 1).toString() },
    ]);
  };
}

async function run(): Promise<void> {
  await consumer.connect();
  await retryConsumer.connect();
  await producer.connect();

  await consumer.subscribe({
    topic: USER_PREFERENCES_TOPIC,
    fromBeginning: false,
  });
  await retryConsumer.subscribe({
    topic: USER_PREFERENCES_RETRY_TOPIC,
    fromBeginning: false,
  });

  await Promise.all([
    consumer.run({
      autoCommit: false,
      eachMessage: createMessageHandler(consumer),
    }),
    retryConsumer.run({
      autoCommit: false,
      eachMessage: createMessageHandler(retryConsumer),
    }),
  ]);
}

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down pref-consumer...`);
  await Promise.allSettled([
    consumer.disconnect(),
    retryConsumer.disconnect(),
    producer.disconnect(),
    pool.end(),
    redis.quit(),
  ]);
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

run().catch((err: unknown) => {
  console.error("Consumer fatal startup/loop failure:", err);
  process.exit(1);
});
