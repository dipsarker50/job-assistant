const TYPES = [
  { extensions: ["pdf"], type: "application/pdf", start: "25504446" },
  { extensions: ["png"], type: "image/png", start: "89504e470d0a1a0a" },
  { extensions: ["jpg", "jpeg"], type: "image/jpeg", start: "ffd8ff" },
  {
    extensions: ["docx"],
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    start: "504b0304",
  },
];

/** The type of an uploaded file, or null when it is not allowed or not what its name says. */
export function readFileType(name: string, content: Buffer): string | null {
  const extension = name.toLowerCase().split(".").pop() ?? "";
  const found = TYPES.find((item) => item.extensions.includes(extension));
  return found && content.toString("hex", 0, 8).startsWith(found.start) ? found.type : null;
}
