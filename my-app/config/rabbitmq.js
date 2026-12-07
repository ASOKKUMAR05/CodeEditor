import amqp from "amqplib";

const QUEUE_NAME = "editor.version_history";
const DEAD_LETTER_EXCHANGE = "editor.dead_letter";
const DEAD_LETTER_QUEUE = "editor.version_history.failed";
const DEAD_LETTER_ROUTING_KEY = "version_history.failed";

let connection;
let channel;

async function assertTopology(ch) {
  await ch.assertExchange(DEAD_LETTER_EXCHANGE, "direct", {
    durable: true
  });

  await ch.assertQueue(DEAD_LETTER_QUEUE, {
    durable: true
  });

  await ch.bindQueue(
    DEAD_LETTER_QUEUE,
    DEAD_LETTER_EXCHANGE,
    DEAD_LETTER_ROUTING_KEY
  );

  await ch.assertQueue(QUEUE_NAME, {
    durable: true,
    arguments: {
      "x-dead-letter-exchange": DEAD_LETTER_EXCHANGE,
      "x-dead-letter-routing-key": DEAD_LETTER_ROUTING_KEY
    }
  });
}

export async function connectRabbitMQ() {
  const rabbitUrl =
    process.env.RABBITMQ_URL || "amqp://127.0.0.1:5672";

  connection = await amqp.connect(rabbitUrl);

  connection.on("error", (error) => {
    console.error("RabbitMQ connection error:", error);
  });

  connection.on("close", () => {
    console.error("RabbitMQ connection closed");
  });

  // Confirm channel lets the producer wait until RabbitMQ confirms publish.
  channel = await connection.createConfirmChannel();

  await assertTopology(channel);

  console.log("Connected to RabbitMQ");

  return { connection, channel };
}

export async function publishVersionSnapshot(snapshot) {
  if (!channel) {
    throw new Error("RabbitMQ is not connected");
  }

  const message = Buffer.from(JSON.stringify(snapshot));

  // sendToQueue returning false indicates backpressure, not message rejection.
  // waitForConfirms() confirms that RabbitMQ accepted the published message.
  channel.sendToQueue(
    QUEUE_NAME,
    message,
    {
      persistent: true,
      contentType: "application/json",
      messageId: snapshot.jobId,
      timestamp: Date.now()
    }
  );

  await channel.waitForConfirms();
}

export async function closeRabbitMQ() {
  if (channel) {
    await channel.close();
    channel = undefined;
  }

  if (connection) {
    await connection.close();
    connection = undefined;
  }
}
