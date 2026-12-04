export type Token = { t: "plain" | "kw" | "str" | "num" | "com" | "fn" | "type"; v: string };

const KEYWORDS: Record<string, string[]> = {
  js: "const let var function return if else for while do switch case break continue new class extends import from export default async await try catch finally throw typeof instanceof in of this null undefined true false yield static get set interface type enum implements public private protected readonly as satisfies".split(" "),
  sql: "select from where and or not insert into values update set delete create table index on join left right inner outer group by order having limit offset as with returning primary key references null default true false distinct case when then else end".split(" "),
  sh: "if then else fi for do done while case esac function export echo cd npm npx pnpm yarn git docker sudo".split(" "),
  py: "def return if elif else for while in import from as class with try except finally raise lambda None True False and or not is pass yield async await".split(" "),
};

function family(lang: string) {
  const l = lang.toLowerCase();
  if (["ts", "tsx", "js", "jsx", "typescript", "javascript", "json", "go", "rust", "java", "c", "cpp", "swift", "kotlin", "php"].includes(l)) return "js";
  if (["sql", "psql", "postgres"].includes(l)) return "sql";
  if (["sh", "bash", "zsh", "shell"].includes(l)) return "sh";
  if (["py", "python"].includes(l)) return "py";
  return "js";
}

const RULES: Record<string, RegExp> = {
  js: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d[\d_.]*\b)|([A-Za-z_$][\w$]*)/g,
  sql: /(--[^\n]*)|('(?:''|[^'])*')|(\b\d[\d.]*\b)|([A-Za-z_][\w]*)/g,
  sh: /(#[^\n]*)|("(?:\\.|[^"\\])*"|'[^']*')|(\b\d+\b)|([A-Za-z_][\w-]*)/g,
  py: /(#[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d[\d_.]*\b)|([A-Za-z_][\w]*)/g,
};

/** A small tokenizer good enough for code samples in case studies. Returns tokens per line. */
export function highlight(code: string, lang: string): Token[][] {
  const fam = family(lang);
  const words = new Set(KEYWORDS[fam].map((w) => (fam === "sql" ? w.toLowerCase() : w)));
  const re = new RegExp(RULES[fam].source, "g");
  const tokens: Token[] = [];
  let last = 0;
  for (const m of code.matchAll(re)) {
    const start = m.index ?? 0;
    if (start > last) tokens.push({ t: "plain", v: code.slice(last, start) });
    const [all, com, str, num, word] = m;
    if (com) tokens.push({ t: "com", v: all });
    else if (str) tokens.push({ t: "str", v: all });
    else if (num) tokens.push({ t: "num", v: all });
    else if (word) {
      const key = fam === "sql" ? word.toLowerCase() : word;
      const next = code.slice(start + word.length).match(/^\s*\(/);
      if (words.has(key)) tokens.push({ t: "kw", v: word });
      else if (next) tokens.push({ t: "fn", v: word });
      else if (/^[A-Z][A-Za-z0-9]+$/.test(word) && fam === "js") tokens.push({ t: "type", v: word });
      else tokens.push({ t: "plain", v: word });
    }
    last = start + all.length;
  }
  if (last < code.length) tokens.push({ t: "plain", v: code.slice(last) });

  const lines: Token[][] = [[]];
  for (const tok of tokens) {
    const parts = tok.v.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ t: tok.t, v: part });
    });
  }
  return lines;
}

export function parseLineSpec(spec: string) {
  const set = new Set<number>();
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map((n) => parseInt(n.trim(), 10));
    if (Number.isNaN(a)) continue;
    for (let i = a; i <= (Number.isNaN(b) ? a : b); i++) set.add(i);
  }
  return set;
}
