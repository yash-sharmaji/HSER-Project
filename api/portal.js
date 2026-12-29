import { MongoClient } from "mongodb";
import { randomBytes, randomInt, randomUUID, createHash } from "node:crypto";
import { regions, hazards } from "../src/citizen.js";
import { similar } from "../src/similarity.js";
const env = process.env;
const moderator = "ysharma8502@gmail.com";
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
const hash = (s) => createHash("sha256").update(s).digest("hex");
const hours = (n) => new Date(Date.now() + n * 3600000);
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
async function mail(to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM)
    fail(503, "Email delivery is not configured.");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) fail(502, "Could not deliver email. Please try later.");
}
export const roleFor = (user) =>
  user.email === moderator ? "Moderator" : user.admin ? "Admin" : "Citizen";
export function published(r) {
  return {
    region: r.region,
    category: r.category,
    status: r.status,
    summary: r.status === "Verified" ? r.summary : "",
  };
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const send = (data) => res.status(200).json(data);
  try {
    if (req.method === "GET" && env.VERCEL_ENV === "preview") {
      if (!env.MONGODB_URI || /<db_password>|<password>/.test(env.MONGODB_URI))
        return res.status(503).json({stage:"configuration"});
      try {
        const {db} = await (ready ??= connect().catch(error => {ready=null;throw error}));
        await db.command({ping:1});
        return send({stage:"connected"});
      } catch (error) {
        const stage = /authenticat/i.test(error.message) ? "authentication" :
          error.code === 13 ? "permissions" :
          error.name === "MongoParseError" ? "format" :
          error.name === "MongoServerSelectionError" ? "network" :
          /querySrv|ENOTFOUND/.test(error.message) ? "dns" : "database";
        return res.status(503).json({stage});
      }
    }
    if (
      req.method !== "POST" ||
      req.headers["x-mineshield"] !== "1" ||
      req.headers.origin !== "https://" + req.headers.host
    )
      fail(403, "Invalid origin.");
    const {
      action,
      email,
      code,
      region,
      type,
      description,
      id,
      status,
      enabled,
      summary,
    } = req.body || {};
    if (!env.MONGODB_URI) fail(503, "Account service awaiting MongoDB setup.");
    const { client, db } = await (ready ??= connect().catch((err) => {
      ready = null;
      throw err;
    }));
    const users = db.collection("users"),
      reports = db.collection("reports"),
      sessions = db.collection("sessions"),
      codes = db.collection("codes");
    const cookie = (value, ttl) =>
      res.setHeader(
        "Set-Cookie",
        "__Host-ms=" +
          value +
          "; Secure; HttpOnly; Path=/; SameSite=Strict; Max-Age=" +
          ttl,
      );
    const sessionKey = hash(
      req.headers.cookie?.match(/(?:^|; )__Host-ms=([^;]+)/)?.[1] || "",
    );
    async function limit(key, cap, minutes) {
      const bucket = Math.floor(Date.now() / (60000 * minutes));
      const n = await db
        .collection("limits")
        .findOneAndUpdate(
          { _id: hash(key + ":" + bucket) },
          { $inc: { n: 1 }, $setOnInsert: { expires: hours(2) } },
          { upsert: true, returnDocument: "after" },
        );
      if (n.n > cap) fail(429, "Too many attempts. Please try again later.");
    }
    if (action === "public")
      return send(
        (
          await reports
            .find(
              {},
              { projection: { region: 1, category: 1, status: 1, summary: 1 } },
            )
            .sort({ created: -1 })
            .limit(100)
            .toArray()
        ).map(published),
      );
    if (action === "logout") {
      await sessions.deleteOne({ _id: sessionKey });
      cookie("", 0);
      return send({});
    }
    if (action === "login" || action === "verify") {
      if (
        typeof email !== "string" ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        email.length > 254
      )
        fail(400, "Enter a valid email.");
      const address = email.toLowerCase();
      await limit(action + ":ip:" + req.headers["x-real-ip"], 30, 15);
      await limit(action + ":user:" + address, action === "login" ? 3 : 6, 15);
      if (action === "login") {
        const pin = String(randomInt(10000000, 100000000));
        await codes.replaceOne(
          { _id: address },
          { digest: hash(address + pin), expires: hours(1 / 6) },
          { upsert: true },
        );
        await mail(
          address,
          "MineShield sign-in code",
          "Your code is " +
            pin +
            ". It expires in ten minutes. Do not share it.",
        );
        return send({});
      }
      if (
        typeof code !== "string" ||
        !/^\d{8}$/.test(code) ||
        !(await codes.findOneAndDelete({
          _id: address,
          digest: hash(address + code),
          expires: { $gt: new Date() },
        }))
      )
        fail(401, "Code invalid or expired.");
      await users.updateOne(
        { email: address },
        {
          $setOnInsert: { _id: randomUUID(), admin: false, subscribed: false },
        },
        { upsert: true },
      );
      const token = randomBytes(32).toString("hex");
      await sessions.insertOne({
        _id: hash(token),
        email: address,
        expires: hours(8),
      });
      cookie(token, 28800);
      return send({});
    }
    const session = await sessions.findOne({
      _id: sessionKey,
      expires: { $gt: new Date() },
    });
    if (!session) fail(401, "Please sign in.");
    const user = await users.findOne({ email: session.email });
    if (!user) fail(401, "Please sign in.");
    const role = roleFor(user),
      staff = role !== "Citizen";
    const valid = typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
    if (action === "researchAccess") {
      if (!staff) fail(403, "Research access requires an administrator or moderator.");
      return send({ role });
    }
    if (action === "me")
      return send({
        role,
        email: user.email,
        subscribed: user.subscribed,
        reports: (
          await reports
            .find(staff ? {} : { owner: user._id })
            .sort({ created: -1 })
            .limit(100)
            .toArray()
        ).map((r) => ({ ...r, id: r._id })),
        users:
          role === "Moderator"
            ? (await users.find().toArray()).map((u) => ({
                id: u._id,
                email: u.email,
                admin: u.admin,
              }))
            : [],
      });
    if (action === "subscribe" && typeof enabled === "boolean") {
      await users.updateOne(
        { _id: user._id },
        { $set: { subscribed: enabled } },
      );
      return send({});
    }
    if (
      action === "grant" &&
      role === "Moderator" &&
      valid &&
      typeof enabled === "boolean"
    ) {
      await users.updateOne(
        { _id: id, email: { $ne: moderator } },
        { $set: { admin: enabled } },
      );
      return send({});
    }
    if (action === "report") {
      if (
        !regions.some((r) => r[0] === region) ||
        !hazards.includes(type) ||
        typeof description !== "string" ||
        description.trim().length < 10 ||
        description.length > 400
      )
        fail(400, "Check your report fields.");
      await limit("file:" + user._id, 12, 60);
      await client.withSession((tx) =>
        tx.withTransaction(async () => {
          const opts = { session: tx };
          await db
            .collection("locks")
            .updateOne(
              { _id: region + type },
              { $inc: { rev: 1 } },
              { ...opts, upsert: true },
            );
          await users.updateOne({ _id: user._id }, { $inc: { rev: 1 } }, opts);
          if (
            (await reports.countDocuments(
              { owner: user._id, created: { $gt: hours(-1) } },
              opts,
            )) >= 3
          )
            fail(429, "Three reports per hour allowed.");
          const recent = reports.find(
            {
              created: { $gt: hours(-24) },
              $or: [
                { owner: user._id },
                { region, category: type, status: { $ne: "Dismissed" } },
              ],
            },
            opts,
          );
          for await (const r of recent)
            if (similar(r.details, description))
              fail(
                409,
                "A similar report was filed in the past day. Add distinct observations if this is a separate incident.",
              );
          await reports.insertOne(
            {
              _id: randomUUID(),
              owner: user._id,
              members: { email: user.email },
              region,
              category: type,
              details: description.trim(),
              created: new Date(),
              status: "Pending",
            },
            opts,
          );
        }),
      );
      return send({});
    }
    if (
      action === "review" &&
      staff &&
      valid &&
      ["Verified", "Dismissed"].includes(status)
    ) {
      if (
        status === "Verified" &&
        (typeof summary !== "string" ||
          summary.trim().length < 10 ||
          summary.length > 240 ||
          /@|\d{5}/.test(summary))
      )
        fail(
          400,
          "Write a 10–240 character public summary without identifying details.",
        );
      const row = await reports.findOneAndUpdate(
        { _id: id, status: "Pending" },
        {
          $set: {
            status,
            summary: status === "Verified" ? summary.trim() : "",
            reviewer: user._id,
          },
        },
        { returnDocument: "after" },
      );
      if (!row) fail(409, "Already reviewed.");
      let failed = 0;
      if (status === "Verified")
        for await (const recipient of users.find({ subscribed: true })) {
          try {
            await mail(
              recipient.email,
              "MineShield community update",
              "Reviewed report: " +
                row.region +
                " / " +
                row.category +
                ". View updates or unsubscribe in Account at https://mineshield-blue.vercel.app/#account",
            );
          } catch {
            failed++;
          }
        }
      return send({ failed });
    }
    fail(403, "Permission denied.");
  } catch (err) {
    res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : "Service unavailable." });
  }
}
