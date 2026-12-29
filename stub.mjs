// Honest interface stub: proves the contract, does NOT browse.
// Replace with a Playwright service implementing browser-worker/README.md.
import http from "node:http";
const port = process.env.PORT || 8787;
const token = process.env.BROWSER_WORKER_TOKEN || "";
const tasks = new Map();
const json = (res, status, body) => { res.writeHead(status, {"Content-Type":"application/json"}); res.end(JSON.stringify(body)); };
http.createServer(async (req, res) => {
  if (token && req.headers.authorization !== `Bearer ${token}`) return json(res, 401, {ok:false,error:"unauthorized",message:"Bad worker token."});
  let body = ""; for await (const c of req) body += c;
  const data = body ? JSON.parse(body) : {};
  const url = new URL(req.url, "http://x");
  if (req.method === "POST" && url.pathname === "/tasks") {
    const id = Math.random().toString(36).slice(2, 12);
    const task = {id, status:"waiting_owner", title:"Browser worker stub",
      url:data.url||"", instruction:data.instruction||"", screenshot:null,
      steps:["Task received by stub worker","Production Playwright worker is not deployed yet"],
      report:"This stub does not browse. Deploy the real browser worker to watch Scratch work live.",
      approval:null, updatedAt:new Date().toISOString()};
    tasks.set(id, task);
    return json(res, 201, {ok:true, task});
  }
  const m = url.pathname.match(/^\/tasks\/([\w-]+)(\/action)?$/);
  if (m && tasks.has(m[1])) {
    const task = tasks.get(m[1]);
    if (req.method === "POST" && m[2]) {
      if (data.action === "cancel") task.status = "cancelled";
      task.steps.push("Action received: " + data.action);
      task.updatedAt = new Date().toISOString();
    }
    return json(res, 200, {ok:true, task});
  }
  return json(res, 404, {ok:false,error:"not_found",message:"Unknown worker endpoint."});
}).listen(port, () => console.log("Scratch browser worker stub on", port));
