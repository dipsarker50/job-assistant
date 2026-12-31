"""Runs while the image is built. Compiles small samples so that every package,
font and size that CVs commonly use is saved, because the finished service has
no internet to fetch them."""

import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SIZES = r"\tiny a \scriptsize a \footnotesize a \small a \normalsize a \large a \Large a \LARGE a \huge a \Huge a "
STYLES = ["", r"\bfseries ", r"\itshape ", r"\bfseries\itshape ", r"\scshape ", r"\ttfamily ", r"\sffamily ", r"\sffamily\bfseries "]
TEXT = "".join("{" + style + SIZES + r"\par}" for style in STYLES)
MATH = r"$x^2_i \alpha \sum \rightarrow \bullet \cdot \vert \Rightarrow$ --- \textbullet\ \& \% \# \textasciitilde{} \textbackslash{} \guillemotleft\ \copyright\ \pounds "
# Symbols come from separate fonts for each text size, and smaller ones for superscripts.
SMALL_MATH = "".join("{" + size + r" $x^{2^2}_{i_1} | \sum^{\bullet} \diamond$ {\boldmath $x^{2^2} | \bullet$}\par}" for size in SIZES.replace(" a ", " ").split())
LISTS = r"\begin{itemize}\item a\begin{itemize}\item b\begin{itemize}\item c\end{itemize}\end{itemize}\end{itemize}\begin{enumerate}\item a\end{enumerate}"

REQUIRED = """latexsym fullpage titlesec marvosym color verbatim enumitem hyperref fancyhdr babel tabularx
geometry xcolor fontawesome5 fontawesome tikz multicol multirow array booktabs longtable parskip setspace
ragged2e graphicx amsmath amssymb textcomp etoolbox ifthen calc xparse changepage needspace url
fontspec inputenc fontenc lmodern microtype xstring paracol tabulary hyphenat""".split()
OPTIONAL = """charter helvet mathptmx palatino times courier bookman tgheros tgtermes tgpagella kpfonts
libertine cmbright ebgaramond FiraSans roboto noto-sans sourcesanspro CormorantGaramond lato raleway
montserrat opensans XCharter academicons tcolorbox wrapfig soul ulem csquotes adjustbox pgffor lastpage
datetime2 framed mdframed enumerate eso-pic textpos moresize bookmark comment xifthen relsize sectsty
anyfontsize dashrule makecell colortbl pifont wasysym calligra fontaxes nopageno supertabular accsupp
hyperxmp cleveref natbib siunitx""".split()
OPTIONS = {
    "babel": "[english]", "color": "[usenames,dvipsnames]", "fontenc": "[T1]", "inputenc": "[utf8]",
    "xcolor": "[dvipsnames,svgnames,x11names,table]", "FiraSans": "[sfdefault]", "roboto": "[sfdefault]",
    "noto-sans": "[sfdefault]", "sourcesanspro": "[default]", "lato": "[default]", "raleway": "[default]",
    "helvet": "[scaled]", "titlesec": "[explicit]", "fullpage": "[empty]", "ulem": "[normalem]",
    "opensans": "[default]", "montserrat": "[defaultfam]",
}
BODIES = {
    "fontawesome5": r"\faPhone \faEnvelope \faLinkedin \faGithub \faGlobe \faMapMarker \faIcon{user}",
    "fontawesome": r"\faPhone \faEnvelope \faLinkedin \faGithub \faGlobe \faMapMarker",
    "marvosym": r"\Letter\ \Telefon\ \Mobilefone",
    "tikz": r"\usetikzlibrary{calc,positioning,shapes,arrows,backgrounds,fit}\begin{tikzpicture}\node[draw,rounded corners]{a};\end{tikzpicture}",
    "hyperref": r"\href{https://example.com}{a}\url{https://example.com}\href{mailto:a@example.com}{b}",
    "academicons": r"\aiGoogleScholar\ \aiOrcid\ \aiResearchGate",
    "pifont": r"\ding{51}",
}


def document(preamble, body, options="letterpaper,11pt", kind="article"):
    return f"\\documentclass[{options}]{{{kind}}}\n{preamble}\n\\begin{{document}}\n{body}\n\\end{{document}}\n"


def package(name):
    return document(f"\\usepackage{OPTIONS.get(name, '')}{{{name}}}", BODIES.get(name, "") + TEXT + LISTS)


def samples():
    for size in ("10pt", "11pt", "12pt"):
        for kind in ("article", "report", "extarticle"):
            yield f"{kind}-{size}", document("", TEXT + MATH + LISTS, f"a4paper,{size}", kind), True
    classic = "".join(f"\\usepackage{OPTIONS.get(n, '')}{{{n}}}\n" for n in REQUIRED[:11])
    yield "classic", document(classic + r"\input{glyphtounicode}\pdfgentounicode=1", r"\section{A}" + TEXT + MATH + LISTS), True
    yield "t1", document(r"\usepackage[T1]{fontenc}\usepackage[utf8]{inputenc}", TEXT + MATH), True
    for size in ("10pt", "11pt", "12pt"):
        for packages in ("latexsym", "latexsym,amsmath,amssymb", "lmodern,latexsym"):
            yield f"math-{packages}-{size}", document(f"\\usepackage{{{packages}}}", SMALL_MATH, size), True
    for style in ("classic", "casual", "banking", "oldstyle", "fancy"):
        setup = f"\\moderncvstyle{{{style}}}\\moderncvcolor{{blue}}\\name{{A}}{{B}}\\title{{C}}\\phone[mobile]{{1}}\\email{{a@example.com}}\\homepage{{example.com}}\\social[linkedin]{{a}}\\social[github]{{a}}\\address{{a}}{{b}}{{c}}"
        body = r"\makecvtitle\section{A}\cventry{2020}{a}{b}{c}{d}{e}\cvitem{a}{b}\cvdoubleitem{a}{b}{c}{d}\cvlistitem{a}\subsection{B}"
        yield f"moderncv-{style}", document(setup, body, "11pt,a4paper,sans", "moderncv"), False
    # The three designs in backend/src/modules/cvs/designs need these.
    for font in (r"\usepackage{XCharter}", r"\usepackage[sfdefault,lining]{FiraSans}", r"\usepackage[default]{sourcesanspro}"):
        yield f"design {font}", document(font + r"\usepackage{titlesec,enumitem,tikz}\usepackage[hidelinks]{hyperref}", TEXT + LISTS, "a4paper,10pt"), True
    for name in REQUIRED:
        yield name, package(name), True
    for name in OPTIONAL:
        yield name, package(name), False


def compile_sample(sample, *flags):
    name, source, required = sample
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "shim.tex").write_text(Path(__file__).with_name("shim.tex").read_text())
        Path(folder, "main.tex").write_text("\\input{shim.tex}\\input{cv.tex}\n")
        Path(folder, "cv.tex").write_text(source)
        for _ in range(3):
            result = subprocess.run(
                ["tectonic", "-X", "compile", "--untrusted", *flags, "main.tex"],
                cwd=folder, capture_output=True, text=True, check=False,
            )
            if result.returncode == 0 or flags:
                break
    problem = next((line for line in result.stderr.splitlines() if line.startswith("error:")), "error")
    return name, required, None if result.returncode == 0 else problem


everything = list(samples())
print(compile_sample(everything[0]))  # Creates the shared format file before going parallel.
with ThreadPoolExecutor(6) as pool:
    list(pool.map(compile_sample, everything))
    results = list(pool.map(lambda sample: compile_sample(sample, "--only-cached"), everything))
failed = [(name, required, problem) for name, required, problem in results if problem]
for name, required, problem in failed:
    print("REQUIRED" if required else "unavailable", name, problem)
print(f"{len(results) - len(failed)} of {len(results)} samples work offline")
sys.exit(any(required for _, required, _ in failed))
