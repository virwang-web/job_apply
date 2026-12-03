const KEY = "jobmatch-demo";
const blank = () => ({in:false, skills:[], title:"", place:"", status:{}});
let s = blank();
try { s = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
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
  signin: () => `<div class="card"><h2>Invite-only demo</h2>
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
    <p>This demo saves your skills, preferences and job status in this browser only.</p>
    <button data-act="delete">Delete my demo data</button></div>`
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

app.addEventListener("click", e => {
  const act = e.target.dataset.act;
  if (!act) return;
  if (act === "enter") { s.in = true; save(); go("profile"); render(); }
  if (act === "extract") {
    const text = val("resume").toLowerCase();
    document.getElementById("skills").value = KNOWN.filter(k => text.includes(k)).join(", ");
  }
  if (act === "saveProfile") {
    s.skills = val("skills").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
    s.title = val("title"); s.place = val("place"); save(); go("matches");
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
  if (act === "delete") { s = blank(); save(); go("signin"); render(); }
});
app.addEventListener("change", e => {
  if (e.target.id === "file" && e.target.files[0]) e.target.files[0].text().then(t => document.getElementById("resume").value = t);
  const id = e.target.dataset.job;
  if (id) { if (e.target.value) s.status[id] = e.target.value; else delete s.status[id]; save(); }
});
addEventListener("hashchange", render);
render();
