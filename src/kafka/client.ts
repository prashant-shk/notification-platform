import { Kafka } from "kafkajs";

const brokers = (process.env.KAFKA_BROKERS ?? "localhost:29092")
  .split(",")
  .map((broker) => broker.trim())
  .filter((broker) => broker.length > 0);

export const kafka = new Kafka({
  clientId: process.env.KAFKA_CLIENT_ID ?? "notification-platform",
  brokers,
});
