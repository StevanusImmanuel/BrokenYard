/** One line of JSON in the Worker's logs. Never put emails, codes, cookies or what people wrote in here. */
export function log(event: string, details: Record<string, string | number | undefined> = {}) {
  console.log(JSON.stringify({ event, ...details }));
}
