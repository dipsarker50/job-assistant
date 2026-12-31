/**
 * How each design looks. The text comes from build.ts and is the same for all.
 * \cvhead {name}{headline}{contact line} may use \cvphoto, a file name that exists only when a photo is shown.
 * \jobentry {title}{employer}{dates} keeps "entry" in its name: that locks it against rewording.
 */
const RAW = String.raw;

const SHARED = RAW`\usepackage{graphicx}
\usepackage{xcolor}
\usepackage{titlesec}
\usepackage{enumitem}
\usepackage{tikz}
\usepackage[hidelinks]{hyperref}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\setlength{\emergencystretch}{3em}
\newcommand{\sidebyside}[2]{\parbox[t]{\dimexpr\linewidth-5.6cm}{\raggedright #1}\hfill\mbox{#2}\par}
\newcommand{\ifany}[2]{\if\relax\detokenize{#1}\relax\else#2\fi}
`;

const classic = RAW`\documentclass[11pt,a4paper]{article}
\usepackage[margin=2cm]{geometry}
\usepackage{XCharter}
${SHARED}\setlength{\parskip}{3pt}
\titleformat{\section}{\large\bfseries}{}{0pt}{}[{\vspace{2pt}\titlerule}]
\titlespacing*{\section}{0pt}{12pt}{5pt}
\setlist[itemize]{leftmargin=1.2em,itemsep=2pt,topsep=2pt,parsep=0pt}
\newcommand{\cvname}[3]{{\Huge\bfseries #1\par}\ifany{#2}{\vspace{4pt}{\large #2\par}}\ifany{#3}{\vspace{5pt}{\small #3\par}}}
\newcommand{\cvhead}[3]{\ifdefined\cvphoto
  \begin{minipage}[c]{\dimexpr\textwidth-3.4cm}\raggedright\cvname{#1}{#2}{#3}\end{minipage}\hfill
  \begin{minipage}[c]{2.9cm}\raggedleft\includegraphics[width=2.8cm,height=3.4cm,keepaspectratio]{\cvphoto}\end{minipage}\par
  \else{\centering\cvname{#1}{#2}{#3}}\fi\vspace{2pt}}
\newcommand{\jobentry}[3]{\par\vspace{5pt}\sidebyside{\textbf{#1}}{#3}\ifany{#2}{\textit{#2}\par}}
`;

const modern = RAW`\documentclass[10pt,a4paper]{article}
\usepackage[margin=1.8cm]{geometry}
\usepackage[sfdefault,lining]{FiraSans}
${SHARED}\definecolor{accent}{HTML}{1D4ED8}
\definecolor{quiet}{HTML}{52607A}
\setlength{\parskip}{3pt}
\titleformat{\section}{\large\bfseries\color{accent}}{}{0pt}{}
\titlespacing*{\section}{0pt}{14pt}{4pt}
\setlist[itemize]{leftmargin=1.1em,itemsep=2.5pt,topsep=2pt,parsep=0pt,label={\color{accent}\textbullet}}
\newcommand{\cvname}[3]{\raggedright{\fontsize{27}{31}\selectfont\bfseries #1\par}\ifany{#2}{\vspace{3pt}{\large\color{accent}#2\par}}\ifany{#3}{\vspace{7pt}{\color{quiet}#3\par}}}
\newcommand{\cvhead}[3]{\ifdefined\cvphoto
  \begin{minipage}[c]{3.4cm}\begin{tikzpicture}\clip (0,0) circle (1.45cm);\node at (0,0) {\includegraphics[width=2.95cm]{\cvphoto}};\end{tikzpicture}\end{minipage}%
  \begin{minipage}[c]{\dimexpr\textwidth-3.4cm}\cvname{#1}{#2}{#3}\end{minipage}\par
  \else{\cvname{#1}{#2}{#3}}\fi\vspace{4pt}{\color{accent}\hrule height 1.6pt}}
\newcommand{\jobentry}[3]{\par\vspace{6pt}\sidebyside{{\bfseries #1}\ifany{#2}{\enspace{\color{accent}#2}}}{\small\color{quiet}#3}}
`;

const compact = RAW`\documentclass[10pt,a4paper]{article}
\usepackage[margin=1.4cm]{geometry}
\usepackage[default]{sourcesanspro}
${SHARED}\setlength{\parskip}{1pt}
\titleformat{\section}{\bfseries}{}{0pt}{\MakeUppercase}[{\vspace{1pt}\titlerule[0.4pt]}]
\titlespacing*{\section}{0pt}{7pt}{3pt}
\setlist[itemize]{leftmargin=1em,itemsep=0.5pt,topsep=1pt,parsep=0pt}
\newcommand{\cvname}[3]{\raggedright{\LARGE\bfseries #1}\ifany{#2}{\quad{\large #2}}\par\ifany{#3}{\vspace{3pt}{\small #3\par}}}
\newcommand{\cvhead}[3]{\ifdefined\cvphoto
  \begin{minipage}[c]{\dimexpr\textwidth-2.4cm}\cvname{#1}{#2}{#3}\end{minipage}\hfill
  \begin{minipage}[c]{2cm}\raggedleft\includegraphics[width=1.9cm,height=2.2cm,keepaspectratio]{\cvphoto}\end{minipage}\par
  \else{\cvname{#1}{#2}{#3}}\fi}
\newcommand{\jobentry}[3]{\par\vspace{3pt}\sidebyside{\textbf{#1}\ifany{#2}{, #2}}{\small #3}}
`;

export const STYLES = { classic, modern, compact };
export const DESIGNS = ["classic", "modern", "compact"] as const;
export type Design = (typeof DESIGNS)[number];
