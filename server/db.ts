import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

// Use production database URL when deployed, development database URL otherwise
const databaseUrl = process.env.REPLIT_DEPLOYMENT === '1' 
  ? process.env.PRODUCTION_DATABASE_URL 
  : process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    `${process.env.REPLIT_DEPLOYMENT === '1' ? 'PRODUCTION_DATABASE_URL' : 'DATABASE_URL'} must be set. Did you forget to provision a database?`,
  );
}

export const pool = new Pool({ connectionString: databaseUrl });
export const db = drizzle({ client: pool, schema });