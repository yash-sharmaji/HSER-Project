import { randomBytes, randomUUID, createHash, timingSafeEqual } from "node:crypto";

export const randomToken = () => randomBytes(32).toString("base64url");
export const challenge = val => createHash("sha256").update(val).digest("base64url");
export function secureEqual(a,b) {
  if(typeof a!=="string"||typeof b!=="string")return false;
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length&&timingSafeEqual(x,y);
}
export function googleIdentity(payload, nonce) {
  if (!payload || !secureEqual(payload.nonce, nonce) || payload.email_verified !== true ||
    typeof payload.sub !== "string" || !payload.sub || typeof payload.email !== "string") return null;
  const email=payload.email.toLowerCase(),domain=email.split("@").at(-1);
  // Only link by email where Google is authoritative (Gmail or Google Workspace).
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (domain !== "gmail.com" && (typeof payload.hd !== "string" || payload.hd.toLowerCase() !== domain)))return null;
  return {email,sub:payload.sub};
}
export async function linkGoogleUser(users,{email,sub}) {
  // Prevent a Google subject from being linked to two unrelated accounts. Never
  // overwrite moderator/admin flags or report ownership on an existing user.
  const linked=await users.findOne({googleSub:sub});
  if(linked && linked.email!==email)throw Error("Google account email changed. Contact website support.");
  const user=await users.findOneAndUpdate(
    {email,$or:[{googleSub:{$exists:false}},{googleSub:sub}]},
    {$set:{googleSub:sub},$setOnInsert:{_id:randomUUID(),admin:false,subscribed:false}},
    {upsert:true,returnDocument:"after"}
  );
  if(!user || user.email!==email || user.googleSub!==sub)throw Error("Account linking failed.");
  return user;
}
