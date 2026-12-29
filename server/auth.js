import {MongoClient} from "mongodb";
import {createHash,randomBytes} from "node:crypto";
const env=process.env;
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export const hours = (n) => new Date(Date.now() + n * 3600000);
let ready;
async function connect() {
  const client = await new MongoClient(env.MONGODB_URI, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 5000,
  }).connect();
  const db = client.db("mineshield");
  for (const name of ["sessions", "codes", "limits"])
    await db
      .collection(name)
      .createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("reports").createIndex({ created: -1 });
  return { client, db };
}
export function getConnection() {
  return ready ??= connect().catch(error => { ready = null; throw error; });
}
export const sessionCookie = (value, ttl) =>
  "__Host-ms=" + value + "; Secure; HttpOnly; Path=/; SameSite=Strict; Max-Age=" + ttl;
export function sessionHash(req) {
  return hash(req.headers.cookie?.match(/(?:^|; )__Host-ms=([^;]+)/)?.[1] || "");
}
export async function issueSession(db, email, req) {
  const token = randomBytes(32).toString("hex");
  await db.collection("sessions").insertOne({_id:hash(token), email, expires:hours(8)});
  await db.collection("sessions").deleteOne({_id:sessionHash(req)});
  return sessionCookie(token, 28800);
}
