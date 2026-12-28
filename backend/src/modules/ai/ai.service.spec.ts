import { expect, it } from "vitest";
import { parseJson } from "./ai.service.js";

it("reads JSON even when the model adds text around it", () => {
  expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  expect(parseJson('```json\n{"a":{"b":2}}\n```')).toEqual({ a: { b: 2 } });
  expect(parseJson('Here it is: {"a":1} Hope this helps')).toEqual({ a: 1 });
  for (const bad of ["", "no", "{broken", null, 5]) expect(parseJson(bad)).toBeUndefined();
});
