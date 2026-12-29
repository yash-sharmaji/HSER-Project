import { similar } from "./similarity.js";
import { escapeHTML as e } from "./visuals.js";
import { regions, hazards } from "./citizen.js";
let me = null,
  demo = false,
  email = "",
  message = "",
  feed = [];
const googleMessages = {
  "google-config":"Google sign-in is awaiting configuration. Demo accounts remain available.",
  "google-invalid":"The Google sign-in attempt expired or was invalid. Please try again.",
  "google-cancelled":"Google sign-in was cancelled.",
  "google-email":"Use a Gmail or Google Workspace email verified by Google.",
  "google-rate":"Too many sign-in attempts. Wait a few minutes and try again.",
  "google-failed":"Google sign-in could not be completed. Please try again or contact website support."
};
if(typeof location!=="undefined"){
  const url=new URL(location.href),result=url.searchParams.get("auth");
  if(Object.hasOwn(googleMessages,result)){
    message=googleMessages[result];url.searchParams.delete("auth");
    history.replaceState(null,"",url);
  }
}
const users = [
  { id: "A", email: "officer@example.test", admin: true },
  { id: "B", email: "resident@example.test", admin: false },
];
const reports = [
  {
    id: "101",
    region: "bokaro",
    category: "Water ingress",
    details: "Water gathering near the test drainage area.",
    status: "Pending",
    members: { email: "resident@example.test" },
  },
];
export const canResearch = () => !!me && ["Admin", "Moderator"].includes(me.role);
export const researchScope = () => canResearch() ? (demo ? "demo" : "staff:" + me.email) : null;
export async function confirmResearchAccess() {
  if (!canResearch()) return false;
  if (demo) return true;
  const current = me;
  try { await api("researchAccess"); return me === current; }
  catch { if (me === current) me = null; return false; }
}
const label = (id) => regions.find((r) => r[0] === id)?.[1];
const button = (name, action, id = "") =>
  `<button class="btn outline" data-act="${action}" data-id="${e(id)}">${e(name)}</button>`;
async function api(action, fields = {}) {
  const response = await fetch("/api/portal", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-MineShield": "1" },
    body: JSON.stringify({ action, ...fields }),
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Account service unavailable. Try a demo role.");
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(Error(data.error), { status: response.status });
  return data;
}
export async function refresh() {
  if (demo) return;
  me = null;
  try {
    const current = await api("me");
    if (!demo) me = current;
  } catch (err) {
    if (err.status !== 401) message = err.message;
  }
  try {
    feed = await api("public");
  } catch {
    feed = [];
  }
}
const login =
  () => `<div class="info-grid"><section class="panel"><h2>Sign in to MineShield</h2><p>Use your Google account to report concerns and manage your updates.</p><a class="btn google-signin" href="/api/google"><span aria-hidden="true" class="google-mark">G</span> Continue with Google</a><details class="email-signin" ${email ? "open" : ""}><summary>Use email verification code</summary><p class="muted small">Available for configured email recipients.</p><form class="report-form" id="access"><label class="field">Email<input name="email" type="email" required value="${e(email)}" ${email ? "readonly" : ""}></label>
 ${email ? '<label class="field">Verification code<input required name="code" inputmode="numeric" autocomplete="one-time-code"></label>' : ""}
 <button class="btn primary">${email ? "Verify code" : "Email me a code"}</button>${email ? button("Change email", "reset") : ""}</form></details></section>
 <section class="panel"><h2>Explore a demo role</h2><p>Try each view with fictional accounts. Changes last until refresh and cannot affect real users.</p><div class="actions">${["Citizen", "Admin", "Moderator"].map((r) => button(r, "demo", r)).join("")}</div></section></div>`;
function workspace() {
  const staff = me.role !== "Citizen";
  return `<section class="panel"><h2>${demo ? "Demo · " : ""}${me.role}</h2><p>${e(me.email)}</p><div class="actions">${button(me.subscribed ? "Unsubscribe from updates" : "Subscribe to report updates", "subscribe")} ${button(demo ? "Exit demo" : "Sign out", "logout")}<a class="btn primary" href="#report">File a concern</a>${staff ? '<a class="btn primary" href="#dashboard">Research Dashboard →</a>' : ""}</div></section>
 ${
   me.role === "Moderator"
     ? `<section class="panel"><h2>Manage administrators</h2>${
         me.users
           .filter((u) => u.email !== me.email)
           .map(
             (u) =>
               `<div class="region-row">${e(u.email)} ${button(u.admin ? "Revoke admin" : "Grant admin", "grant", u.id)}</div>`,
           )
           .join("") || "Other verified accounts will appear here."
       }</section>`
     : ""
 }
 <section class="panel"><h2>${staff ? "Review queue" : "My reports"}</h2>${
   me.reports
     .map(
       (
         r,
       ) => `<article class="case"><strong>${e(label(r.region))} · ${e(r.category)}</strong> · ${e(r.status)}
 <p>${e(r.details)}</p>${staff ? "Reporter · " + e(r.members?.email) : ""}
 ${staff && r.status === "Pending" ? '<div class="actions">' + button("Approve summary", "verify", r.id) + button("Dismiss", "dismiss", r.id) + "</div>" : ""}</article>`,
     )
     .join("") || "No reports yet."
 }</section>`;
}
export function account() {
  return (
    '<div class="wrap portal info-page"><h1>Account</h1><p role="status" class="feedback">' +
    e(message) +
    "</p>" +
    (me ? workspace() : login()) +
    "</div>"
  );
}
export function report() {
  const field = (name, title, values) =>
    `<label class="field">${title}<select name="${name}" required><option value="">Choose…</option>${values.map(([v, t]) => `<option value="${e(v)}">${e(t)}</option>`).join("")}</select></label>`;
  return `<div class="wrap portal info-page"><h1>Report a safety concern</h1><p>Staff can read your account email and description. District, category and status appear immediately. Staff may publish a separate reviewed summary. For emergencies use <a class="text-link" href="#contacts">emergency contacts</a>.</p><p class="feedback" role="status">${e(message)}</p>
 ${
   !me
     ? login()
     : `<form class="panel report-form" id="file"><h2>${demo ? "Demo · fictional entries only" : "New concern"}</h2>${field("region", "District", regions)}${field(
         "type",
         "Category",
         hazards.map((h) => [h, h]),
       )}<label class="field">What happened?<textarea name="description" required minlength="10" maxlength="400" rows="5"></textarea></label><button class="btn primary">Submit for review</button><a class="text-link" href="#account">View account and reports →</a></form>`
 }</div>`;
}
export function publicFeed() {
  const rows = demo ? reports : feed;
  return `<section class="panel"><h2>${demo ? "Demo · " : ""}Community reports</h2>${rows.map((r) => `<p class="case">${e(label(r.region))} · ${e(r.category)} · ${e(r.status)}<br>${e(r.summary)}</p>`).join("") || "No published reports available."}</section>`;
}
let subscribed = false;
export function wireAccounts(render) {
  async function run(task) {
    try {
      message = "";
      await task();
      render();
    } catch (err) {
      message = err.message;
      const area = document.querySelector(".feedback");
      if (area) area.textContent = message;
    }
  }
  for (const b of document.querySelectorAll("[data-act]"))
    b.onclick = (event) => {
      event.preventDefault();
      const { act, id } = b.dataset;
      run(async () => {
        if (act === "reset") {
          email = "";
          return;
        }
        if (act === "demo") {
          demo = true;
          me = {
            role: id,
            email:
              id === "Citizen"
                ? users[1].email
                : id === "Admin"
                  ? users[0].email
                  : "moderator@example.test",
            reports:
              id === "Citizen"
                ? reports.filter((r) => r.members.email === users[1].email)
                : reports,
            users,
            subscribed,
          };
          return;
        }
        if (act === "logout") {
          if (!demo) await api("logout");
          demo = false;
          me = null;
          email = "";
          await refresh();
          return;
        }
        const user = me.users.find((u) => u.id === id);
        const enabled = act === "grant" ? !user.admin : !me.subscribed;
        let summary = "";
        if (act === "verify") {
          summary = prompt(
            "Write the public summary (10–240 characters). Omit names, contact information and precise locations.",
          );
          if (summary === null) return;
          if (
            summary.trim().length < 10 ||
            summary.length > 240 ||
            /@|\d{5}/.test(summary)
          )
            throw Error("Check summary length and remove identifying details.");
        }
        const status = act === "verify" ? "Verified" : "Dismissed";
        if (
          act === "grant" &&
          !confirm("Change administrator access for " + user.email + "?")
        )
          return;
        if (demo) {
          if (act === "grant") user.admin = enabled;
          else if (act === "subscribe") subscribed = me.subscribed = enabled;
          else
            Object.assign(
              reports.find((r) => r.id === id),
              { status, summary },
            );
          message = "Demo updated. No email was sent.";
          return;
        }
        const result = await api(
          ["verify", "dismiss"].includes(act) ? "review" : act,
          { id, status, enabled, summary },
        );
        message = result.failed
          ? "Saved. Some update emails could not be delivered."
          : "Saved.";
        await refresh();
      });
    };
  for (const form of document.querySelectorAll("#access,#file"))
    form.onsubmit = (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      run(async () => {
        if (form.id === "access") {
          if (!email) {
            await api("login", data);
            email = data.email;
            message = "Check your email for the code.";
            return;
          }
          await api("verify", data);
          email = "";
          await refresh();
          return;
        }
        if (demo) {
          if (reports.some((r) => similar(r.details, data.description)))
            throw Error("A matching report already exists.");
          if (reports.length >= 4)
            throw Error("Demo limit reached. Refresh to reset.");
          reports.unshift({
            id: crypto.randomUUID(),
            region: data.region,
            category: data.type,
            details: data.description,
            status: "Pending",
            members: { email: me.email },
          });
          if (me.role === "Citizen")
            me.reports = reports.filter((r) => r.members.email === me.email);
        } else {
          await api("report", data);
          await refresh();
        }
        message = "Submitted for review.";
        location.hash = "account";
      });
    };
}
