import type { EachMessagePayload, Producer } from "kafkajs";
import { ZodError } from "zod";
import {
  USER_PREFERENCES_DLQ_TOPIC,
  USER_PREFERENCES_RETRY_TOPIC,
} from "../init-userPref-topics.js";

const MAX_RETRIES = 3;

export class NonRetryableError extends Error {
  name = "NonRetryableError";
}

export async function routeConsumerFailure(
  producer: Producer,
  { topic, partition, message }: EachMessagePayload,
  err: unknown
): Promise<void> {
  const attempt = Number(message.headers?.["x-attempt"]?.toString()) || 0;
  const permanent =
    err instanceof SyntaxError ||
    err instanceof ZodError ||
    err instanceof NonRetryableError;
  const retry = !permanent && attempt < MAX_RETRIES;

  await producer.send({
    topic: retry ? USER_PREFERENCES_RETRY_TOPIC : USER_PREFERENCES_DLQ_TOPIC,
    acks: -1,
    messages: [
      {
        key: message.key,
        value: message.value,
        headers: {
          "x-origin-topic": topic,
          "x-origin-partition": String(partition),
          "x-origin-offset": message.offset,
          ...(message.headers ?? {}),
          "x-attempt": String(retry ? attempt + 1 : attempt),
          "x-error": String(err instanceof Error ? err.message : err).slice(0, 500),
          "x-failed-at": new Date().toISOString(),
          ...(retry
            ? { "x-retry-after": String(Date.now() + 1000 * 5 ** attempt) }
            : {
                "x-dlq-reason": permanent ? "NON_RETRYABLE" : "MAX_RETRIES_EXCEEDED",
              }),
        },
      },
    ],
  });
}
