const KEY = "jobmatch-demo";
const blank = () => ({in:false, skills:[], title:"", place:"", status:{}});
let s = blank();
try { s = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const cloud = CONFIG.url && CONFIG.key ? supabase.createClient(CONFIG.url, CONFIG.key) : null;
if (cloud) s = blank();
// Demo mode stores data in this browser. Cloud mode writes to the database.
const save = () => { if (cloud) return; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
const must = async request => { const {data, error} = await request; if (error) throw error; return data; };
const note = text => { document.getElementById("note").textContent = text; };
const fail = e => note("Something went wrong: " + e.message);

async function load(user) {
  const profile = await must(cloud.from("profiles").select("skills,title,place").maybeSingle());
  const rows = await must(cloud.from("job_status").select("job_id,status"));
  s = Object.assign(blank(), profile, {in:true, uid:user.id});
  rows.forEach(r => s.status[r.job_id] = r.status);
}
const app = document.getElementById("app");
const esc = t => String(t).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const chips = a => a.map(x => `<span class="chip">${esc(x)}</span>`).join("") || '<span class="muted">None</span>';
const KNOWN = [...new Set(JOBS.flatMap(j => j.skills))];
const score = j => Math.round(100 * j.skills.filter(k => s.skills.includes(k)).length / j.skills.length);
const STATUSES = ["Saved","Applied","Interview","Offer","Rejected"];

function csv() {
  const q = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [["Job Title","Company","Location","Match %","Status"]].concat(
    JOBS.filter(j => s.status[j.id]).map(j => [j.title, j.company, j.place, score(j), s.status[j.id]]));
  return rows.map(r => r.map(q).join(",")).join("\r\n");
}

const views = {
  signin: () => cloud ? `<div class="card"><h2>Invite only</h2>
    <label for="email">Email</label><input id="email" type="email" autocomplete="email">
    <label for="password">Password (8+ characters)</label><input id="password" type="password" autocomplete="current-password">
    <button data-act="login">Sign in</button>
    <label for="code">New here? Invite code</label><input id="code" autocomplete="off">
    <button data-act="register">Create account</button></div>` : `<div class="card"><h2>Invite-only demo</h2>
    <p class="muted">Sign-up is not connected yet. No password or account is needed.</p>
    <button data-act="enter">Enter demo</button></div>`,
  profile: () => `<div class="card"><h2>Your profile</h2>
    <label>Resume text (.txt file, or paste below)</label>
    <input type="file" id="file" accept=".txt"><textarea id="resume" placeholder="Paste resume text"></textarea>
    <button data-act="extract">Find skills</button>
    <p class="muted">Your resume stays on this device. Only the skills below are saved.</p>
    <label>Skills (edit, comma-separated)</label><input id="skills" value="${esc(s.skills.join(", "))}">
    <label>Target job title</label><input id="title" value="${esc(s.title)}">
    <label>Location</label><input id="place" value="${esc(s.place)}">
    <button data-act="saveProfile">Save and see matches</button></div>`,
  matches: () => `<p class="muted">Sample jobs. Title and location filters are not active yet.</p>` +
    [...JOBS].sort((a,b) => score(b) - score(a)).map(j => `<div class="card">
    <span class="score">${score(j)}%</span><strong>${esc(j.title)}</strong>
    <div class="muted">${esc(j.company)} · ${esc(j.place)}</div>
    <div>Missing: ${chips(j.skills.filter(k => !s.skills.includes(k)))}</div>
    <p class="muted">Tip: move these matching skills near the top of your resume: ${esc(j.skills.filter(k => s.skills.includes(k)).join(", ") || "none yet")}.</p>
    <label>Status</label><select data-job="${j.id}"><option value="">Not tracked</option>
    ${STATUSES.map(x => `<option ${s.status[j.id]===x?"selected":""}>${x}</option>`).join("")}</select></div>`).join(""),
  tracker: () => {
    const list = JOBS.filter(j => s.status[j.id]);
    return `<div class="card"><h2>Tracker</h2>${list.map(j => `<p><strong>${esc(j.title)}</strong><br>
      <span class="muted">${esc(j.company)} · ${esc(s.status[j.id])}</span></p>`).join("") || "<p>No tracked jobs yet.</p>"}
      <button data-act="download">Download CSV (opens in Excel)</button><button data-act="copy">Copy CSV</button>
      <p class="muted" id="msg"></p></div>`;
  },
  account: () => `<div class="card"><h2>Account and privacy</h2>
    <p>${cloud ? "We store your email, skills, preferences and job status. Your resume text is not uploaded."
      : "This demo saves your skills, preferences and job status in this browser only."}</p>
    ${cloud ? '<button data-act="signout">Sign out</button><button data-act="delete">Delete my account</button>'
      : '<button data-act="delete">Delete my demo data</button>'}
    <p class="muted" id="confirm"></p></div>`
};

function render() {
  let v = location.hash.slice(1);
  if (!s.in) v = "signin"; else if (!views[v] || v === "signin") v = "profile";
  document.getElementById("nav").hidden = !s.in;
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.hash === "#" + v));
  app.innerHTML = views[v]();
}
const go = v => { if (location.hash === "#" + v) render(); else location.hash = v; };
const val = id => document.getElementById(id).value;

app.addEventListener("click", async e => {
  const act = e.target.dataset.act;
  if (!act) return;
  note("");
  try {
  if (act === "enter") { s.in = true; save(); go("profile"); render(); }
  if (act === "login" || act === "register") {
    const email = val("email").trim(), password = val("password");
    const data = await must(act === "login"
      ? cloud.auth.signInWithPassword({email, password})
      : cloud.auth.signUp({email, password, options:{data:{invite_code: val("code").trim()}}}));
    if (!data.session) return note("Account created, but not signed in. Ask the owner to check the setup.");
    await load(data.user); go("profile"); render();
  }
  if (act === "signout") { await must(cloud.auth.signOut()); s = blank(); go("signin"); render(); }
  if (act === "extract") {
    const text = val("resume").toLowerCase();
    document.getElementById("skills").value = KNOWN.filter(k => text.includes(k)).join(", ");
  }
  if (act === "saveProfile") {
    s.skills = val("skills").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
    s.title = val("title"); s.place = val("place");
    if (cloud) await must(cloud.from("profiles").upsert({user_id:s.uid, skills:s.skills, title:s.title, place:s.place}));
    save(); go("matches");
  }
  if (act === "download") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv()], {type:"text/csv"}));
    a.download = "job-tracker.csv"; a.click();
    document.getElementById("msg").textContent = "If no file appears, this preview blocks downloads. Use Copy CSV.";
  }
  if (act === "copy") {
    const msg = document.getElementById("msg");
    navigator.clipboard.writeText(csv()).then(() => msg.textContent = "Copied.", () => msg.textContent = "Copy was blocked.");
  }
  if (act === "delete") {
    // First tap asks, second tap deletes.
    if (cloud && !e.target.dataset.sure) {
      e.target.dataset.sure = "1";
      document.getElementById("confirm").textContent = "This cannot be undone. Tap Delete again to confirm.";
      return;
    }
    if (cloud) { await must(cloud.rpc("delete_my_account")); await cloud.auth.signOut({scope:"local"}); }
    s = blank(); save(); go("signin"); render();
  }
  } catch (err) { fail(err); }
});
app.addEventListener("change", async e => {
  if (e.target.id === "file" && e.target.files[0]) e.target.files[0].text().then(t => document.getElementById("resume").value = t);
  const id = e.target.dataset.job;
  if (!id) return;
  const status = e.target.value;
  try {
    if (cloud) await must(status
      ? cloud.from("job_status").upsert({user_id:s.uid, job_id:Number(id), status})
      : cloud.from("job_status").delete().eq("user_id", s.uid).eq("job_id", Number(id)));
    if (status) s.status[id] = status; else delete s.status[id];
    save(); note("");
  } catch (err) { fail(err); }
});
addEventListener("hashchange", render);
render();
if (cloud) cloud.auth.getSession()
  .then(async ({data}) => { if (data.session) { await load(data.session.user); render(); } })
  .catch(fail);
