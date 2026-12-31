const questions = [
  { ask: "Does it apply to jobs for me?", answer: "No. It prepares everything, but you always apply yourself." },
  {
    ask: "Will AI invent things about me?",
    answer:
      "AI is told to use only the facts you confirmed. It can still make mistakes, so read every document before you send it.",
  },
  {
    ask: "Where does it look for jobs?",
    answer:
      "On job websites for the countries you choose, and in lists of remote jobs. You can also paste a job post from any other place.",
  },
  {
    ask: "Does it change my CV?",
    answer:
      "Only if your CV is a LaTeX file and you ask for it. You see the old and new text first. With a PDF or Word file, you apply with your own file, and AI writes the cover letter.",
  },
  {
    ask: "What do I need to start?",
    answer:
      "Your CV as a PDF, Word or LaTeX file, an Apify key for the job search, and a key from an AI provider. Some AI providers have free models.",
  },
  {
    ask: "What does a search cost?",
    answer:
      "Searches and AI use your own Apify and AI credit. When you search from your CV, you see the highest search price before you start.",
  },
  {
    ask: "Can it search every day?",
    answer:
      "Yes. You can have up to five daily searches, each with its own time. The app can email you when there are new good matches.",
  },
];

export function Questions() {
  return (
    <section id="questions">
      <div className="in split">
        <h2>Questions</h2>
        <div>
          {questions.map(({ ask, answer }, index) => (
            <details key={ask} open={index === 0}>
              <summary>{ask}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
