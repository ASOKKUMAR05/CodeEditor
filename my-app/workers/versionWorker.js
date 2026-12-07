import dotenv from "dotenv";
import mongoose from "mongoose";
import amqp from "amqplib";
import Version from "../models/Version.js";

dotenv.config();

const QUEUE_NAME = "editor.version_history";
const DEAD_LETTER_EXCHANGE = "editor.dead_letter";
const DEAD_LETTER_QUEUE = "editor.version_history.failed";
const DEAD_LETTER_ROUTING_KEY = "version_history.failed";

async function startVersionWorker() {
  const mongoURI =
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/worktech";

  const rabbitUrl =
    process.env.RABBITMQ_URL || "amqp://127.0.0.1:5672";

  await mongoose.connect(mongoURI);
  console.log("Version worker connected to MongoDB");

  const connection = await amqp.connect(rabbitUrl);
  const channel = await connection.createChannel();

  await channel.assertExchange(DEAD_LETTER_EXCHANGE, "direct", {
    durable: true
  });

  await channel.assertQueue(DEAD_LETTER_QUEUE, {
    durable: true
  });

  await channel.bindQueue(
    DEAD_LETTER_QUEUE,
    DEAD_LETTER_EXCHANGE,
    DEAD_LETTER_ROUTING_KEY
  );

  await channel.assertQueue(QUEUE_NAME, {
    durable: true,
    arguments: {
      "x-dead-letter-exchange": DEAD_LETTER_EXCHANGE,
      "x-dead-letter-routing-key": DEAD_LETTER_ROUTING_KEY
    }
  });

  // One unacknowledged job at a time per worker.
  channel.prefetch(1);

  await channel.consume(
    QUEUE_NAME,
    async (message) => {
      if (!message) return;

      try {
        const job = JSON.parse(message.content.toString());

        if (
          !job.jobId ||
          !job.roomId ||
          typeof job.code !== "string" ||
          !job.userId
        ) {
          throw new Error("Invalid version-history job payload");
        }

        // Upsert by jobId prevents duplicate snapshots if a message is redelivered.
        await Version.updateOne(
          { jobId: job.jobId },
          {
            $setOnInsert: {
              jobId: job.jobId,
              roomId: job.roomId,
              code: job.code,
              createdBy: job.userId,
              createdAt: job.createdAt
                ? new Date(job.createdAt)
                : new Date()
            }
          },
          { upsert: true }
        );

        channel.ack(message);
        console.log(
          `Saved version for room ${job.roomId}, job ${job.jobId}`
        );
      } catch (error) {
        console.error("Version job failed; sending to dead-letter queue:", error);
        // With requeue=false, RabbitMQ routes this message to the configured DLQ.
        channel.nack(message, false, false);
      }
    },
    { noAck: false }
  );

  console.log(`Version worker listening on ${QUEUE_NAME}`);

  const shutdown = async () => {
    console.log("Stopping version worker...");
    await channel.close().catch(() => {});
    await connection.close().catch(() => {});
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startVersionWorker().catch((error) => {
  console.error("Could not start version worker:", error);
  process.exit(1);
});
