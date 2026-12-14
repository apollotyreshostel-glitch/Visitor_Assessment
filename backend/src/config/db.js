import mongoose from 'mongoose';

let memoryServer = null;

export async function connectDB(uri, { useInMemoryDb = false } = {}) {
  mongoose.set('strictQuery', true);

  let targetUri = uri;
  if ((!targetUri || targetUri.includes('<username>')) && useInMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    targetUri = memoryServer.getUri();
    console.warn(
      'Running with in-memory MongoDB (USE_IN_MEMORY_DB=true). Set a real MONGO_URI in backend/.env for persistent storage.'
    );
  }

  if (!targetUri || targetUri.includes('<username>')) {
    throw new Error('MONGO_URI is not configured. Please set MONGO_URI in backend/.env');
  }

  await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 10000
  });
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
