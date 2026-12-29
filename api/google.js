import { OAuth2Client } from "google-auth-library";
import {getConnection,hash,hours,issueSession} from "../server/auth.js";
import {randomToken,challenge,secureEqual,googleIdentity,linkGoogleUser} from "../server/google.js";

const env=process.env;
const oauthCookie=(value,ttl)=>"__Host-ms-oauth="+value+"; Secure; HttpOnly; Path=/; SameSite=Lax; Max-Age="+ttl;
const cookieValue=req=>req.headers.cookie?.match(/(?:^|; )__Host-ms-oauth=([^;]+)/)?.[1]||"";
const queryValue=(req,key)=>typeof req.query?.[key]==="string"?req.query[key]:"";
const redirect=(res,location)=>{res.statusCode=303;res.setHeader("Location",location);res.end();};
const finish=(res,result)=>redirect(res,"/?auth="+result+"#account");
function config(){
 if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.GOOGLE_REDIRECT_URI)return null;
 try {const uri=new URL(env.GOOGLE_REDIRECT_URI);if(uri.protocol!=="https:"||uri.pathname!=="/api/google"||uri.search||uri.hash||uri.username||uri.password)return null;return uri;}catch{return null;}
}
export default async function google(req,res){
 res.setHeader("Cache-Control","no-store");
 res.setHeader("Referrer-Policy","no-referrer");
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed."});
 const uri=config();
 if(!uri)return finish(res,"google-config");
 const callback=!!(queryValue(req,"state")||queryValue(req,"code")||queryValue(req,"error"));
 // Always begin and finish on the registered stable preview origin. This keeps
 // the state cookie and session bound to the correct hostname across deploys.
 if(req.headers.host!==uri.host){
  if(callback)return finish(res,"google-invalid");
  return redirect(res,uri.href);
 }
 try{
  const {db}=await getConnection();
  const states=db.collection("oauth_states");
  await states.createIndex({expires:1},{expireAfterSeconds:0});
  const users=db.collection("users");
  await users.createIndex({googleSub:1},{unique:true,sparse:true});
  if(!callback){
   const bucket=Math.floor(Date.now()/600000);
   const key=hash("google-start:"+String(req.headers["x-real-ip"]||"unknown")+":"+bucket);
   const attempts=await db.collection("limits").findOneAndUpdate({_id:key},{$inc:{n:1},$setOnInsert:{expires:hours(1)}},{upsert:true,returnDocument:"after"});
   if(attempts.n>30)return finish(res,"google-rate");
   const state=randomToken(),verifier=randomToken(),nonce=randomToken();
   await states.insertOne({_id:hash(state),verifier,nonce,expires:hours(1/6)});
   res.setHeader("Set-Cookie",oauthCookie(state,600));
   const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
   url.search=new URLSearchParams({response_type:"code",client_id:env.GOOGLE_CLIENT_ID,redirect_uri:uri.href,scope:"openid email",state,nonce,code_challenge:challenge(verifier),code_challenge_method:"S256",prompt:"select_account"}).toString();
   return redirect(res,url.href);
  }
  const state=queryValue(req,"state"),code=queryValue(req,"code");
  res.setHeader("Set-Cookie",oauthCookie("",0));
  if(!state||!secureEqual(state,cookieValue(req)))return finish(res,"google-invalid");
  const pending=await states.findOneAndDelete({_id:hash(state),expires:{$gt:new Date()}});
  if(!pending)return finish(res,"google-invalid");
  if(queryValue(req,"error")||!code)return finish(res,"google-cancelled");
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:uri.href,grant_type:"authorization_code",code_verifier:pending.verifier}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)return finish(res,"google-failed");
  const {id_token}=await response.json();
  if(typeof id_token!=="string")return finish(res,"google-invalid");
  const ticket=await new OAuth2Client(env.GOOGLE_CLIENT_ID).verifyIdToken({idToken:id_token,audience:env.GOOGLE_CLIENT_ID});
  const identity=googleIdentity(ticket.getPayload(),pending.nonce);
  if(!identity)return finish(res,"google-email");
  const user=await linkGoogleUser(users,identity);
  res.setHeader("Set-Cookie",[oauthCookie("",0),await issueSession(db,user.email,req)]);
  return redirect(res,"/#account");
 }catch(error){
  // Do not log codes, tokens, secrets, email addresses, or database errors.
  console.warn("Google sign-in failed",error?.code===11000?"account-conflict":"request-error");
  return finish(res,"google-failed");
 }
}
