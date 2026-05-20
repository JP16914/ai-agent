import { MongoClient, type Db } from "mongodb";

declare global {
  var __devflowMongoClientPromise: Promise<MongoClient> | undefined;
}

export class MongoDbConfigurationError extends Error {
  constructor(
    message: string,
    readonly missing: string[] = []
  ) {
    super(message);
    this.name = "MongoDbConfigurationError";
  }
}

export async function getMongoDatabase(config: {
  uri?: string;
  dbName: string;
}): Promise<Db> {
  if (!config.uri) {
    throw new MongoDbConfigurationError(
      "MongoDB is missing a connection string.",
      ["MONGODB_URI"]
    );
  }

  if (!globalThis.__devflowMongoClientPromise) {
    globalThis.__devflowMongoClientPromise = new MongoClient(config.uri).connect();
  }

  const client = await globalThis.__devflowMongoClientPromise;

  return client.db(config.dbName);
}
