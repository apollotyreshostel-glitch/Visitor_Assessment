import dns from 'node:dns';
import mongoose from 'mongoose';

let memoryServer = null;

function isSrvDnsError(err) {
  if (!err) return false;
  const dnsCodes = new Set(['ECONNREFUSED', 'ETIMEOUT', 'ESERVFAIL', 'ENOTFOUND', 'EREFUSED']);
  return (
    err.syscall === 'querySrv' ||
    (dnsCodes.has(err.code) && String(err.hostname || '').startsWith('_mongodb._tcp.'))
  );
}

export async function connectDB(uri, { useInMemoryDb = false } = {}) {
  mongoose.set('strictQuery', true);

  const allowInMemory = Boolean(useInMemoryDb) && process.env.NODE_ENV !== 'production';
  let targetUri = uri;
  if ((!targetUri || targetUri.includes('<username>')) && allowInMemory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    targetUri = memoryServer.getUri();
    console.warn(
      'Running with in-memory MongoDB (USE_IN_MEMORY_DB=true). Set a real MONGO_URI in backend/.env for persistent storage.'
    );
  }

  if (!targetUri || targetUri.includes('<username>') || targetUri.includes('<password>')) {
    throw new Error('MONGO_URI is not configured. Please set a valid MongoDB connection string.');
  }

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 10000
    });
  } catch (err) {
    if (targetUri.startsWith('mongodb+srv://') && isSrvDnsError(err)) {
      console.warn(
        `MongoDB SRV DNS lookup failed (${err.code}). Retrying with public DNS servers (8.8.8.8, 1.1.1.1)...`
      );
      dns.setDefaultResultOrder?.('ipv4first');
      dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
      dns.promises?.setServers?.(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
      await mongoose.connect(targetUri, {
        serverSelectionTimeoutMS: 10000
      });
    } else {
      throw err;
    }
  }
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
