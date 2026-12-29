import { escapeText } from "../cvs/latex/wording.js";

const START = String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=2.5cm]{geometry}
\setlength{\parindent}{0pt}
\setlength{\parskip}{10pt}
\pagestyle{empty}
\begin{document}
`;

/** Turns a plain text letter into LaTeX. Nothing in the text can act as a command. */
export function letterToLatex(text: string): string {
  const paragraphs = text
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.split("\n").map((line) => escapeText(line.trim())).join("\\\\{}\n"));
  return `${START}${paragraphs.join("\n\n")}\n\\end{document}\n`;
}
