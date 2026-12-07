import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";

let redisClient;
let pubClient;
let subClient;

const roomUsersKey = (roomId) => `room:${roomId}:users`;
const userSocketsKey = (roomId, userId) =>
  `room:${roomId}:user:${userId}:sockets`;
const roomCodeKey = (roomId) => `room:${roomId}:code`;

export async function connectRedis(io) {
  const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

  redisClient = createClient({ url: redisUrl });
  pubClient = redisClient.duplicate();
  subClient = redisClient.duplicate();

  for (const client of [redisClient, pubClient, subClient]) {
    client.on("error", (error) => {
      console.error("Redis error:", error);
    });
  }

  await Promise.all([
    redisClient.connect(),
    pubClient.connect(),
    subClient.connect()
  ]);

  // Enables Socket.IO broadcasts between different Node.js instances.
  io.adapter(createAdapter(pubClient, subClient));

  console.log("Connected to Redis and installed Socket.IO adapter");

  return redisClient;
}

function getRedis() {
  if (!redisClient?.isReady) {
    throw new Error("Redis is not connected");
  }
  return redisClient;
}

export async function addRoomUser({
  roomId,
  userId,
  username,
  color,
  socketId
}) {
  const client = getRedis();
  const usersKey = roomUsersKey(roomId);
  const socketsKey = userSocketsKey(roomId, userId);

  const userInfo = JSON.stringify({ username, color });

  await client
    .multi()
    .hSet(usersKey, String(userId), userInfo)
    .sAdd(socketsKey, socketId)
    .expire(usersKey, 86400)
    .expire(socketsKey, 86400)
    .exec();

  return getRoomUsers(roomId);
}

export async function removeRoomUser({
  roomId,
  userId,
  socketId
}) {
  const client = getRedis();
  const socketsKey = userSocketsKey(roomId, userId);
  const usersKey = roomUsersKey(roomId);

  await client.sRem(socketsKey, socketId);
  const remainingSockets = await client.sCard(socketsKey);

  if (remainingSockets === 0) {
    const rawUser = await client.hGet(usersKey, String(userId));

    await client
      .multi()
      .hDel(usersKey, String(userId))
      .del(socketsKey)
      .exec();

    return {
      removed: true,
      username: rawUser ? JSON.parse(rawUser).username : undefined,
      users: await getRoomUsers(roomId)
    };
  }

  return {
    removed: false,
    users: await getRoomUsers(roomId)
  };
}

export async function getRoomUsers(roomId) {
  const client = getRedis();
  const storedUsers = await client.hGetAll(roomUsersKey(roomId));

  // Keep the same username-keyed object shape used by the original backend.
  const users = {};

  for (const rawUser of Object.values(storedUsers)) {
    const user = JSON.parse(rawUser);
    users[user.username] = { color: user.color };
  }

  return users;
}

export async function getCachedRoomCode(roomId) {
  const client = getRedis();
  return client.get(roomCodeKey(roomId));
}

export async function setCachedRoomCode(roomId, code) {
  const client = getRedis();
  // A short TTL is a safety net; code_change refreshes this value.
  await client.set(roomCodeKey(roomId), code, { EX: 3600 });
}

export async function deleteCachedRoomCode(roomId) {
  const client = getRedis();
  await client.del(roomCodeKey(roomId));
}

export async function closeRedis() {
  const clients = [redisClient, pubClient, subClient].filter(Boolean);

  await Promise.all(
    clients.map(async (client) => {
      if (client.isOpen) await client.quit();
    })
  );
}
