/** Names can hold any letters, so send a safe version and the exact one. */
export function disposition(kind: "inline" | "attachment", name: string): string {
  const exact = encodeURIComponent(name).replace(/['()*]/g, (sign) => `%${sign.charCodeAt(0).toString(16)}`);
  return `${kind}; filename="${name.replace(/[^\w .-]/g, "_")}"; filename*=UTF-8''${exact}`;
}
