// Behaves like an AI provider. The key decides how it answers.
import { createServer } from "node:http";

const profile = {
  skills: ["Python", "SQL", "Kubernetes"],
  experience: [{ title: "Research Assistant", organization: "Research Lab", period: "Feb 2026 - Present", facts: ["Implementing deep learning models"] }],
  education: ["B.Sc., American International University"],
  projects: ["AgriMarket: marketplace for farmers"],
  other: [],
};

createServer((request, response) => {
  request.resume();
  const key = request.headers.authorization ?? "";
  const send = (status, body) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (key.includes("rejected")) return send(401, { error: `bad key ${key}` });
  if (key.includes("redirect")) {
    response.writeHead(302, { location: "http://postgres:5432/" });
    return response.end();
  }
  if (request.url === "/models") return send(200, { data: [{ id: "test/model-b" }, { id: "test/model-a" }] });
  const content = key.includes("nonsense") ? "I cannot do that" : "```json\n" + JSON.stringify(profile) + "\n```";
  send(200, { choices: [{ message: { content } }] });
}).listen(9000);
