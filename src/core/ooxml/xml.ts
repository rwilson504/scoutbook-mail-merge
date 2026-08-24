/**
 * Minimal non-validating XML reader for the OOXML that Word and the merge step produce.
 * Scans character by character: a regex-driven tokenizer over document-sized input risks
 * catastrophic backtracking, and this runs on the user's machine.
 */

export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}

export interface XmlText {
  readonly text: string;
}

export type XmlNode = XmlElement | XmlText;

export function isElement(node: XmlNode): node is XmlElement {
  return 'name' in node;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

export function decodeEntities(raw: string): string {
  if (!raw.includes('&')) return raw;

  return raw.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[body] ?? match;
  });
}

class Reader {
  private at = 0;

  constructor(private readonly xml: string) {}

  parse(): XmlElement {
    let root: XmlElement | null = null;

    while (this.at < this.xml.length) {
      this.skipToMarkup();
      if (this.at >= this.xml.length) break;

      if (this.skipProlog()) continue;

      root = this.readElement();
      break;
    }

    if (!root) throw new Error('The document contained no XML element.');
    return root;
  }

  /** Text before the root element is whitespace or nothing; inside an element it matters. */
  private skipToMarkup(): void {
    while (this.at < this.xml.length && this.xml[this.at] !== '<') this.at += 1;
  }

  private skipProlog(): boolean {
    if (this.xml.startsWith('<?', this.at)) {
      const end = this.xml.indexOf('?>', this.at);
      this.at = end === -1 ? this.xml.length : end + 2;
      return true;
    }
    if (this.xml.startsWith('<!--', this.at)) {
      const end = this.xml.indexOf('-->', this.at);
      this.at = end === -1 ? this.xml.length : end + 3;
      return true;
    }
    if (this.xml.startsWith('<!', this.at)) {
      const end = this.xml.indexOf('>', this.at);
      this.at = end === -1 ? this.xml.length : end + 1;
      return true;
    }
    return false;
  }

  private readElement(): XmlElement {
    this.at += 1; // past '<'
    const name = this.readName();
    const attrs: Record<string, string> = {};

    for (;;) {
      this.skipSpace();
      const char = this.xml[this.at];

      if (char === undefined) throw new Error(`Unclosed tag <${name}>.`);

      if (char === '/') {
        this.at += 2; // past '/>'
        return { name, attrs, children: [] };
      }
      if (char === '>') {
        this.at += 1;
        break;
      }

      const attrName = this.readName();
      this.skipSpace();
      if (this.xml[this.at] !== '=') {
        attrs[attrName] = '';
        continue;
      }
      this.at += 1;
      this.skipSpace();
      attrs[attrName] = this.readQuoted();
    }

    return { name, attrs, children: this.readChildren(name) };
  }

  private readChildren(parentName: string): XmlNode[] {
    const children: XmlNode[] = [];

    for (;;) {
      const next = this.xml.indexOf('<', this.at);

      if (next === -1) throw new Error(`Unclosed element <${parentName}>.`);

      if (next > this.at) {
        children.push({ text: decodeEntities(this.xml.slice(this.at, next)) });
        this.at = next;
      }

      if (this.xml.startsWith('</', this.at)) {
        const end = this.xml.indexOf('>', this.at);
        this.at = end === -1 ? this.xml.length : end + 1;
        return children;
      }

      if (this.xml.startsWith('<![CDATA[', this.at)) {
        const end = this.xml.indexOf(']]>', this.at);
        const stop = end === -1 ? this.xml.length : end;
        children.push({ text: this.xml.slice(this.at + 9, stop) });
        this.at = end === -1 ? this.xml.length : end + 3;
        continue;
      }

      if (this.skipProlog()) continue;

      children.push(this.readElement());
    }
  }

  private readName(): string {
    const start = this.at;
    while (this.at < this.xml.length && !/[\s/>=]/.test(this.xml[this.at]!)) this.at += 1;
    return this.xml.slice(start, this.at);
  }

  private readQuoted(): string {
    const quote = this.xml[this.at];
    if (quote !== '"' && quote !== "'") return '';

    const end = this.xml.indexOf(quote, this.at + 1);
    const stop = end === -1 ? this.xml.length : end;
    const value = this.xml.slice(this.at + 1, stop);
    this.at = end === -1 ? this.xml.length : end + 1;
    return decodeEntities(value);
  }

  private skipSpace(): void {
    while (this.at < this.xml.length && /\s/.test(this.xml[this.at]!)) this.at += 1;
  }
}

export function parseXml(xml: string): XmlElement {
  return new Reader(xml).parse();
}

export function childElements(element: XmlElement): XmlElement[] {
  return element.children.filter(isElement);
}

export function childrenNamed(element: XmlElement, name: string): XmlElement[] {
  return childElements(element).filter((child) => child.name === name);
}

export function firstNamed(element: XmlElement, name: string): XmlElement | undefined {
  return childElements(element).find((child) => child.name === name);
}

/** Walks a path of child names, e.g. `w:pPr` then `w:jc`. */
export function at(element: XmlElement | undefined, ...path: string[]): XmlElement | undefined {
  let node = element;
  for (const name of path) {
    if (!node) return undefined;
    node = firstNamed(node, name);
  }
  return node;
}

export function attr(element: XmlElement | undefined, name: string): string | undefined {
  return element?.attrs[name];
}

export function* descendants(element: XmlElement): Generator<XmlElement> {
  for (const child of childElements(element)) {
    yield child;
    yield* descendants(child);
  }
}

export function textOf(element: XmlElement): string {
  let out = '';
  for (const child of element.children) {
    out += isElement(child) ? textOf(child) : child.text;
  }
  return out;
}
