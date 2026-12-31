import { describe, expect, it } from "vitest";
import { findPhotos, photoName, setPhotoPath } from "./photos.js";

const paths = (source: string) => findPhotos(source).map(({ path }) => path);
const R = String.raw;

describe("finding photos in LaTeX", () => {
  it.each([
    [R`\includegraphics[width=2cm]{images/me.jpg}`, "images/me.jpg"],
    [R`\includegraphics*[width={2cm}, clip] {C:/Users/me/my photo (1).JPG}`, "C:/Users/me/my photo (1).JPG"],
    [R`\includegraphics{\myphoto}`, R`\myphoto`],
    [R`\photo[64pt][0.4pt]{picture}`, "picture"],
    [R`\photo[circle,noedge,left]{./examples/profile}`, "./examples/profile"],
    [R`\photo{2.8cm}{Globe_High}`, "Globe_High"],
    [R`\photoR{2.8cm}{me.png}`, "me.png"],
    [R`\photoL{0.2\textwidth}{me.png}`, "me.png"],
    [R`\photo{}`, ""],
    [R`\newcommand{\head}{\includegraphics{me.jpg}}`, "me.jpg"],
  ])("reads %s", (source, path) => {
    expect(paths(source)).toEqual([path]);
  });

  it("ignores comments, other commands and paths that a command receives", () => {
    const source = R`% \includegraphics{old.jpg}
\photograph{a}\photos{b}\newcommand{\pic}[1]{\includegraphics{#1}}\graphicspath{{images/}}50\% off`;
    expect(paths(source)).toEqual([]);
  });
});

describe("setting the path", () => {
  const source = R`A \photo[2cm]{x y.jpg} é \includegraphics{logo} % \photo{x y.jpg}
\includegraphics[width=1cm]{ x y.jpg } end`;

  it("changes every use of one photo and nothing else", () => {
    const photos = findPhotos(source);
    expect(photos.map(({ path }) => path)).toEqual(["x y.jpg", "logo"]);
    expect(setPhotoPath(source, photos[0]!, "photo-1.jpg")).toBe(R`A \photo[2cm]{photo-1.jpg} é \includegraphics{logo} % \photo{x y.jpg}
\includegraphics[width=1cm]{photo-1.jpg} end`);
  });

  it("gives each photo its own name, also when one is replaced", () => {
    const photos = findPhotos(R`\includegraphics{photo-1.jpg}\includegraphics{new}`);
    expect(photoName(photos, photos[1]!, "png")).toBe("photo-2.png");
    expect(photoName(photos, photos[0]!, "png")).toBe("photo-1.png");
  });
});
