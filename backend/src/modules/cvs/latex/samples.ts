/** Made-up CVs in common styles, used by tests. */
const RAW = String.raw;

const JAKE_COMMANDS = RAW`\documentclass[letterpaper,11pt]{article}
\usepackage{latexsym}
\usepackage[empty]{fullpage}
\usepackage{titlesec}
\usepackage{enumitem}
\usepackage[hidelinks]{hyperref}
\usepackage{tabularx}
\input{glyphtounicode}
\pdfgentounicode=1
\newcommand{\resumeItem}[1]{\item\small{{#1 \vspace{-2pt}}}}
\newcommand{\resumeSubheading}[4]{\vspace{-2pt}\item
  \begin{tabular*}{0.97\textwidth}[t]{l@{\extracolsep{\fill}}r}
    \textbf{#1} & #2 \\ \textit{\small#3} & \textit{\small #4} \\
  \end{tabular*}\vspace{-7pt}}
\newcommand{\resumeSubHeadingListStart}{\begin{itemize}[leftmargin=0.15in, label={}]}
\newcommand{\resumeSubHeadingListEnd}{\end{itemize}}
\newcommand{\resumeItemListStart}{\begin{itemize}}
\newcommand{\resumeItemListEnd}{\end{itemize}\vspace{-5pt}}
\begin{document}
\begin{center}\textbf{\Huge Alice Example} \\ \small 555-0100 $|$ \href{mailto:alice@example.com}{alice@example.com}\end{center}
`;

export const JAKE = RAW`${JAKE_COMMANDS}
\section{Career Objective}
Motivated graduate with research experience.

\section{Education}
\resumeSubHeadingListStart
  \resumeSubheading{American International University}{2022 -- 2026}{B.Sc., CGPA: 3.91/4.0}{Dhaka}
\resumeSubHeadingListEnd

\section{Experience}
\resumeSubHeadingListStart
  \resumeSubheading{Research Assistant}{Feb 2026 -- Present}{Research Lab}{Dhaka}
    \resumeItemListStart
      \resumeItem{Assisting in ongoing research in computer vision}
      \resumeItem{Implementing deep learning models}
    \resumeItemListEnd
  \resumeSubheading{Product \& Innovation Officer}{Jul 2023 -- Jan 2026}{Staff Ltd}{Dhaka}
    \resumeItemListStart
      \resumeItem{Led development using Next.js, raising use by 20\%}
    \resumeItemListEnd
\resumeSubHeadingListEnd

\section{Publications}
\resumeSubHeadingListStart
  \resumeItem{SIREX-Net: A Two-Stage Fusion Framework, 2026}
\resumeSubHeadingListEnd

\section{Projects}
\resumeSubHeadingListStart
  \item \textbf{AgriMarket} \hfill Next.js
  \begin{itemize}
    \itemsep -2pt
    \item Full-stack marketplace for farmers. \href{https://example.com}{[Demo]}
  \end{itemize}
\resumeSubHeadingListEnd

\section{Skills}
\resumeSubHeadingListStart
  \item \textbf{Programming:} C\#, Python, SQL
  \item \textbf{Research:} Machine Learning, CNNs
\resumeSubHeadingListEnd
\end{document}
`;

export const MARKED = RAW`${JAKE_COMMANDS}
\section{Career Objective}
% AI_EDIT_START:CAREER_OBJECTIVE
Motivated graduate with research experience.
% AI_EDIT_END:CAREER_OBJECTIVE
\section{Experience}
\resumeSubHeadingListStart
  \resumeSubheading{Research Assistant}{Feb 2026 -- Present}{Research Lab}{Dhaka}
    \resumeItemListStart
      % AI_EDIT_START:RA_BULLETS
      \resumeItem{Assisting in ongoing research in computer vision}
      % AI_EDIT_END:RA_BULLETS
    \resumeItemListEnd
\resumeSubHeadingListEnd
\end{document}
`;

export const MODERN = RAW`\documentclass[11pt,a4paper,sans]{moderncv}
\moderncvstyle{classic}
\moderncvcolor{blue}
\name{Alice}{Example}
\email{alice@example.com}
\begin{document}
\makecvtitle
\section{Education}
\cventry{2018--2022}{B.Sc. Computer Science}{Example University}{Dhaka}{}{Graduated with distinction in all subjects}
\section{Experience}
\cventry{2022--2024}{Web Developer}{Acme Ltd}{Dhaka}{}{Built online shops with PHP and JavaScript.}
\section{Skills}
\cvitem{Languages}{Python, SQL, JavaScript}
\cvitem{Tools}{Docker, Git}
\end{document}
`;

export const PLAIN = RAW`\documentclass[a4paper,10pt]{article}
\usepackage[margin=2cm]{geometry}
\begin{document}
{\Large Alice Example}
\section*{Summary}
Developer with 5 years of experience in web applications.
\section*{Work}
\textbf{Acme Ltd} \hfill 2020--2024
\begin{itemize}
  \item Built internal tools used by 40 people
\end{itemize}
% \textbf{Hidden Job} \begin{itemize} \item This old job is commented out \end{itemize}
\section*{References}
Available from Prof. Example, prof@example.com
\end{document}
`;
