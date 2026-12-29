import { kafka } from "../../kafka/client.js";
import { USER_PREFERENCES_TOPIC } from "../../kafka/init-userPref-topics.js";
import type { UserPref } from "../../types/userPref.js";

const producer = kafka.producer();
let producerConnectPromise: Promise<void> | null = null;

export function connectUserPrefProducer(): Promise<void> {
  if (producerConnectPromise) return producerConnectPromise;

  const pending = producer.connect().catch((err: unknown) => {
    producerConnectPromise = null;
    throw err;
  });
  producerConnectPromise = pending;
  return pending;
}

export async function publishUserPref(input: UserPref, clientId: string): Promise<void> {
  await connectUserPrefProducer();

  await producer.send({
    topic: USER_PREFERENCES_TOPIC,
    acks: -1,
    messages: [
      {
        key: input.user_id,
        value: JSON.stringify(input),
        headers: {
          "x-client_org": clientId,
          "x-event-time": String(Date.now()),
        },
      },
    ],
  });
}

