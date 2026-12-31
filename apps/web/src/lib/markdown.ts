// The little bit of Markdown people can use: `code`, code blocks, **bold** and lists.
// It only ever makes elements and text, so nothing anyone writes can become HTML. Links stay plain text.

function inline(text: string) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).map((part) => {
    const name = part.startsWith("`") && part.length > 2 ? "code" : part.startsWith("**") && part.length > 4 ? "strong" : undefined;
    if (!name) return part;
    const el = document.createElement(name);
    el.textContent = name === "code" ? part.slice(1, -1) : part.slice(2, -2);
    return el;
  });
}

function paragraph(lines: string[]) {
  const p = document.createElement("p");
  lines.forEach((line, i) => p.append(...(i ? [document.createElement("br")] : []), ...inline(line)));
  return p;
}

export function markdown(text: string) {
  const out: HTMLElement[] = [];
  const lines = text.replaceAll("\r\n", "\n").split("\n");
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]!;
    if (line.startsWith("```")) {
      const end = lines.indexOf("```", i + 1);
      const code = lines.slice(i + 1, end < 0 ? undefined : end);
      const pre = document.createElement("pre");
      pre.tabIndex = 0;
      pre.append(Object.assign(document.createElement("code"), { textContent: code.join("\n") }));
      out.push(pre);
      i = end < 0 ? lines.length : end + 1;
    } else if (/^[-*] /.test(line)) {
      const list = document.createElement("ul");
      for (; /^[-*] /.test(lines[i] ?? ""); i += 1) {
        const item = document.createElement("li");
        item.append(...inline(lines[i]!.slice(2)));
        list.append(item);
      }
      out.push(list);
    } else if (line.trim()) {
      const block: string[] = [];
      for (; lines[i]?.trim() && !/^(```|[-*] )/.test(lines[i]!); i += 1) block.push(lines[i]!);
      out.push(paragraph(block));
    } else i += 1;
  }
  return out;
}

/** Puts pasted output in a code block that its own backticks can't close. */
export const codeBlock = (text: string) => `\`\`\`\n${text.trim().replace(/^```/gm, "'''")}\n\`\`\``;
