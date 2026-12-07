import { MongoClient, type Db } from "mongodb";

interface GlobalMongoCache {
  client: MongoClient | null;
  promise: Promise<MongoClient> | null;
}

const globalForMongo = globalThis as typeof globalThis & {
  __opsCopilotMongo?: GlobalMongoCache;
};

function getMongoUri(): string {
  return (process.env.MONGODB_URI ?? "").trim();
}

function getMongoDbName(): string {
  return (process.env.MONGODB_DB_NAME ?? "").trim() || "opscopilot_ai";
}

export function isMongoConfigured(): boolean {
  return getMongoUri().length > 0;
}

export async function getMongoDatabase(): Promise<Db> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not configured. Add MONGODB_URI to .env.local on the server."
    );
  }

  if (!globalForMongo.__opsCopilotMongo) {
    globalForMongo.__opsCopilotMongo = { client: null, promise: null };
  }

  const cache = globalForMongo.__opsCopilotMongo;

  if (!cache.client) {
    if (!cache.promise) {
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
      });
      cache.promise = client.connect().then((connected) => {
        cache.client = connected;
        return connected;
      });
    }

    try {
      cache.client = await cache.promise;
    } catch (error) {
      cache.promise = null;
      throw error;
    }
  }

  return cache.client.db(getMongoDbName());
}
