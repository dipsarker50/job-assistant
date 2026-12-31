import phone from "./app-jobs-phone.webp";
import desktop from "./app-jobs.webp";

const points = [
  { title: "You know why a job fits", text: "For each job, you see what your CV already has and what is missing." },
  { title: "Your own facts", text: "You check what AI read in your CV. It may use only the facts you confirmed." },
  { title: "Nothing gets lost", text: "Jobs, documents, notes and interviews stay together in one place." },
];

export function TheApp() {
  return (
    <section id="app">
      <div className="in">
        <h2>One screen tells you what to do next</h2>
        <div className="shot">
          <picture>
            <source media="(max-width: 700px)" srcSet={phone.src} width={phone.width} height={phone.height} />
            <img
              src={desktop.src}
              width={desktop.width}
              height={desktop.height}
              loading="lazy"
              decoding="async"
              alt="The Jobs page. A list of jobs with match scores, and the steps and reasons for one job."
            />
          </picture>
        </div>
        <p className="caption">The Jobs page, with sample jobs.</p>
        <ul className="points">
          {points.map((point) => (
            <li key={point.title}>
              <h3>{point.title}</h3>
              <p>{point.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
