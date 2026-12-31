import { expect, it } from "vitest";
import { JAKE } from "./latex/samples.js";
import { toPlainText } from "./latex/scan.js";
import { onlySkillsInCv } from "./profile.service.js";

it("drops skills that are not in the CV", () => {
  const empty = { experience: [], education: [], projects: [], other: [] };
  const result = onlySkillsInCv({ ...empty, skills: ["C#", "python", "Kubernetes", "Machine Learning"] }, toPlainText(JAKE));
  expect(result.skills).toEqual(["C#", "python", "Machine Learning"]);
});
