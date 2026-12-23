// A stand-in for Resend's HTTP API, for the e2e suite. global-setup starts it and points the
// test Express at it with RESEND_BASE_URL, so every mail the server sends goes through the real
// Resend SDK, the real templates and the real Mailer, and lands here instead of in an inbox.
//
// The server sends over Resend's HTTP API, not SMTP, which is why this is not an SMTP catcher
// such as MailCrab: one of those would only see mail if the server grew a second transport.
//
// Resend's side, as the SDK calls it:
//   POST /emails         one mail          -> { id }
//   POST /emails/batch   an array of mails -> { data: [{ id }] }
// The tests' side:
//   GET    /__mails      every mail received so far, oldest first
//   DELETE /__mails      forget them
//
// Plain JavaScript so node runs it directly, with no build step between the suite and it.

import http from "node:http";

const port = Number(process.env.MAIL_CATCHER_PORT || process.argv[2] || 8089);
const mails = [];
let next = 1;

function store(mail) {
  const id = `e2e-${next++}`;
  mails.push({ id, receivedAt: Date.now(), ...mail });
  return id;
}

function reply(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => { raw += chunk; });
  req.on("end", () => {
    if (req.method === "GET" && req.url === "/__mails") return reply(res, 200, mails);
    if (req.method === "DELETE" && req.url === "/__mails") {
      mails.length = 0;
      return reply(res, 200, {});
    }
    // The SDK always sends a key; a request without one is not the server under test.
    if (!/^Bearer \S+/.test(req.headers.authorization || "")) {
      return reply(res, 401, { name: "missing_api_key", message: "Missing API key" });
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply(res, 422, { name: "validation_error", message: "Body is not JSON" });
    }
    if (req.method === "POST" && req.url === "/emails") return reply(res, 200, { id: store(body) });
    if (req.method === "POST" && req.url === "/emails/batch" && Array.isArray(body)) {
      return reply(res, 200, { data: body.map((m) => ({ id: store(m) })) });
    }
    reply(res, 404, { name: "not_found", message: `${req.method} ${req.url}` });
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`[mail-catcher] listening on ${port}`);
});
