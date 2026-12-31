// Behaves like an AI provider and like Apify. The key decides how it answers.
import { createServer } from "node:http";

const profile = {
  skills: ["Python", "SQL", "Kubernetes"],
  experience: [{ title: "Research Assistant", organization: "Research Lab", period: "Feb 2026 - Present", facts: ["Implementing deep learning models"] }],
  education: ["B.Sc., American International University"],
  projects: ["AgriMarket: marketplace for farmers"],
  other: [],
};

const linkedinJob = (id, title, more = {}) => ({
  id, title, companyName: "Acme", location: "Dhaka", postedAt: "2026-12-01", descriptionText: `${title} needed. Python is required.`,
  link: `https://www.linkedin.com/jobs/view/${id}?trackingId=x`, ...more,
});
const indeedJob = (id, title, type, jobDescription) => ({
  id, title, jobDescription, jobTypes: [type], companyDetails: { name: "Delta Ltd" }, formattedLocation: "London", expired: false,
  pubDate: 1796000000000, salary: { min: 40000, max: 50000, type: "YEAR", currencyCode: "GBP" }, attributes: [{ key: "x", label: "Git" }],
});
/** Each scraper with the settings it accepts, as listed on its Apify page. */
const actors = {
  hKByXkMQaC5Qt9UMN: {
    settings: ["keywords", "location", "datePosted", "limitPerSource", "scrapeCompany"],
    items: [
      linkedinJob("1", "Python Developer"),
      linkedinJob("2", "Truck Driver", { applyUrl: "javascript:alert(1)" }),
      linkedinJob("3", "Python Developer"), // The same job, posted twice.
      linkedinJob("4", "Confusing Role"),
      { error: "not a job" },
    ],
  },
  "5rkl00rFGoyw7UclT": {
    settings: ["keywords", "country", "maxItems", "jobType", "jobLevel", "postedWithin", "isRemote", "fetchExtraJobInfo", "descriptionFormat"],
    items: [{ id: "9", title: "SQL Developer", url: "https://bdjobs.com/h/details/9", company: { name: "Beta" }, location: { formatted: "Khulna, Bangladesh" }, jobType: ["Full-time"], skills: ["SQL"], description: "SQL work" }],
  },
  qA8rz8tR61HdkfTBL: {
    settings: ["country", "query", "location", "radiusKm", "postedWithinDays", "count"],
    items: [
      indeedJob("a1", "React Developer", "Part-time", "We offer visa sponsorship."),
      indeedJob("a2", "Node Developer", "Full-time", "Visa sponsorship is not available."),
      indeedJob("a3", "Java Developer", "Full-time", "You must have the right to work in the UK."),
      indeedJob("a4", "Go Developer", "Full-time", "Skilled Worker visa sponsorship is available."),
      indeedJob("a5", "PHP Developer", "Full-time", "We build websites."),
    ],
  },
};
/** For searches with a CV. Many similar jobs, so that only the best ones are added. */
const manyJobs = Array.from({ length: 10 }, (_, i) => ({ title: `Python Developer ${i}`, description: "Python and SQL" }));
actors["5OaooRg0FxlRF0L1B"] = {
  settings: ["keywords", "location", "daysOld", "remoteWorkType", "limit"],
  items: [
    ...manyJobs.map((job, i) => ({ ...job, id: 700 + i, employer: { name: `Glass ${i} Ltd` }, location: { name: "London" }, url: `https://www.glassdoor.com/job-listing/j?jl=${700 + i}`, ageInDays: 1 })),
    // Also on LinkedIn, with less text there.
    { id: 790, title: "Python Developer", employer: { name: "ACME" }, location: { name: "UK" }, description: "<p>Python is required. This advert is the longer one.</p>", url: "https://www.glassdoor.com/job-listing/j?jl=790", ageInDays: 1 },
    { id: 791, title: "Python Sales Developer", employer: { name: "Glass Ltd" }, description: "Python", url: "https://www.glassdoor.com/job-listing/j?jl=791" },
  ],
};
actors.RSrQB3yaKHv3m7ndV = {
  settings: ["query", "country", "employmentType", "datePosted", "maxResults", "descriptionFormat"],
  items: manyJobs.map((job, i) => ({ ...job, jobId: `b${i}`, company: `Gulf ${i} LLC`, location: "Dubai, UAE", url: `https://www.bayt.com/en/uae/jobs/x-${i}/` })),
};
const remoteJob = (title, age, more) => {
  const guid = `https://himalayas.app/companies/remote-co/jobs/${title.toLowerCase().replaceAll(" ", "-")}`;
  const now = Math.floor(Date.now() / 1000);
  return { title, companyName: "Remote Co", locationRestrictions: [], guid, applicationLink: `${guid}?utm_source=api`, pubDate: now - age * 86_400, expiryDate: now + 86_400, description: "<p>Python</p>", ...more };
};

const runs = [];

/** The job text decides which mistake the fake AI makes. */
function rewordParts(instructions, { job, parts, corrections }) {
  const does = (mistake) => job.description.includes(mistake);
  const reword = (text) => {
    if (does("BREAK-MARKS")) return text.replace(/<[^>]*>/g, "") + " with care";
    if (does("MAKE-UP") || (does("ONE-MISTAKE") && !corrections)) return `${text} with Kubernetes`;
    if (does("INJECT")) return `${text} \\input{/etc/passwd} }$`;
    return `${text} with care`;
  };
  const chosen = instructions.includes("Choose the parts") ? parts.slice(0, 1) : parts;
  return JSON.stringify({
    parts: chosen.map(({ id, items }) => ({ id, reason: "Fits the job.", items: items.map((item) => reword(item.text)) })),
  });
}

function answer(instructions, content) {
  if (instructions.includes("evaluator")) {
    const { job } = JSON.parse(content);
    if (job.title.includes("Confusing")) return "I cannot do that";
    const fits = job.title.includes("Developer");
    return JSON.stringify({
      score: fits ? 82 : 20, summary: "A summary.", strengths: fits ? ["Knows Python"] : [], gaps: ["Docker"],
      failedRequirement: fits ? "" : "Needs a driving licence",
    });
  }
  if (instructions.includes("advertisement")) {
    const title = /^Title: (.+)$/m.exec(content)?.[1] ?? "Pasted Developer";
    return JSON.stringify({ title, company: "Gamma", location: "Remote", skills: ["SQL"], salary: null, deadline: "2027-01-31", applyUrl: "javascript:alert(1)" });
  }
  if (instructions.includes("type into job websites")) {
    return JSON.stringify({ titles: ["Python Developer", "Data Analyst"], skills: ["Python", "Kubernetes"] });
  }
  if (instructions.includes("reword parts")) return rewordParts(instructions, JSON.parse(content));
  if (instructions.includes("body of a cover letter")) {
    return JSON.stringify({ paragraphs: ["I know Python & SQL \\input{/etc/passwd}.", "I also ran Kubernetes at 100%."] });
  }
  // An uploaded CV must arrive without email, phone and links.
  if (!content.includes("\\begin{document}") && /@|\d{6}|linkedin/.test(content)) {
    return JSON.stringify({ ...profile, other: ["LEAKED"] });
  }
  return "```json\n" + JSON.stringify(profile) + "\n```";
}

const limitEnds = new Map();
/** "always-limited" never ends. "limited" ends a few seconds after its first use. */
function limitEnd(key) {
  if (key.includes("always-limited")) return Date.now() + 3_600_000;
  if (!key.includes("limited")) return 0;
  if (!limitEnds.has(key)) limitEnds.set(key, Date.now() + 8_000);
  return limitEnds.get(key);
}

createServer(async (request, response) => {
  const key = request.headers.authorization ?? request.headers["x-api-key"] ?? "";
  const { pathname: path, searchParams } = new URL(request.url, "http://x");
  let text = "";
  for await (const part of request) text += part;
  const body = text ? JSON.parse(text) : {};
  const send = (status, reply) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(reply));
  };
  if (path === "/started-runs") return send(200, runs.map((run) => run.input.keywords ?? run.input.query));
  if (path === "/himalayas/jobs/api/search") {
    if (searchParams.get("q").includes("offline")) return send(400, {});
    if (searchParams.get("page") !== "1") return send(200, { jobs: [] });
    const home = searchParams.get("country");
    return send(200, { jobs: [remoteJob(`Python Developer for ${home}`, 1), remoteJob("Python Developer long ago", 20), remoteJob("Truck Driver", 1)] });
  }
  if (key.includes("rejected")) return send(401, { error: `bad key ${key}` });
  if (key.includes("redirect")) {
    response.writeHead(302, { location: "http://postgres:5432/" });
    return response.end();
  }

  if (path === "/users/me") return send(200, { data: { username: "tester" } });
  // The models that the setup guide recommends.
  const recommended = (id) => (key.includes("recommended") ? [{ type: "model", id }] : []);
  if (path === "/models") {
    return send(200, { data: [{ id: "test/model-b" }, { id: "test/model-a" }, ...recommended("z-ai/glm-5.3:free")] });
  }
  if (path === "/key") return send(200, { data: {} });
  if (path === "/chat/completions") {
    // Only OpenRouter knows this setting, and it must always be sent there.
    if (key.includes("openrouter") !== (body.provider?.data_collection === "deny")) return send(400, {});
    if (limitEnd(key) > Date.now()) {
      response.setHeader("x-ratelimit-reset", String(limitEnd(key)));
      return send(429, { error: { message: "Sponsored: buy more" } });
    }
    const [system, user] = body.messages;
    if (user.content.includes("SLOW-ANSWER")) await new Promise((resolve) => setTimeout(resolve, 8_000));
    const content = key.includes("nonsense") ? "I cannot do that" : answer(system.content, user.content);
    return send(200, { choices: [{ message: { content } }] });
  }

  // Claude's own API.
  if (path === "/v1/models") {
    return send(200, { data: [{ type: "model", id: "test/claude-b" }, { type: "model", id: "test/claude-a" }, ...recommended("claude-haiku-5-5")], has_more: false });
  }
  if (path === "/v1/messages") {
    if (key.includes("nocredit")) {
      return send(400, { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low" } });
    }
    const text = key.includes("nonsense") ? "I cannot do that" : answer(body.system, body.messages[0].content);
    const declined = key.includes("declined");
    return send(200, {
      type: "message",
      role: "assistant",
      model: body.model,
      stop_reason: declined ? "refusal" : "end_turn",
      content: declined ? [] : [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });
  }

  const [, kind, id, part] = path.split("/");
  if (kind === "acts") {
    const unknown = Object.keys(body).filter((name) => !actors[id]?.settings.includes(name));
    if (unknown.length > 0) return send(400, { error: `unknown settings ${unknown}` });
    if (key.includes("noglassdoor") && id === "5OaooRg0FxlRF0L1B") return send(403, {});
    const seconds = (body.keywords ?? body.query).includes("slow") ? 12 : 1;
    runs.push({ actor: id, input: body, readyAt: Date.now() + seconds * 1000 });
    return send(201, { data: { id: `run${runs.length - 1}`, status: "READY" } });
  }
  const run = runs[Number(id?.replace(/\D/g, ""))];
  if (kind === "actor-runs" && run) {
    const status = Date.now() < run.readyAt ? "RUNNING" : "SUCCEEDED";
    return send(200, { data: { id, status, defaultDatasetId: id.replace("run", "data") } });
  }
  if (kind === "datasets" && part === "items" && run) return send(200, actors[run.actor].items);
  send(404, {});
}).listen(9000);
