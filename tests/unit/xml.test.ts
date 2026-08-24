import { describe, expect, it } from 'vitest';
import {
  at,
  attr,
  childrenNamed,
  decodeEntities,
  descendants,
  isElement,
  parseXml,
  textOf,
} from '../../src/core/ooxml/xml.js';

describe('decodeEntities', () => {
  it('decodes the named entities OOXML uses', () => {
    expect(decodeEntities('Let&apos;s &amp; &lt;go&gt; &quot;now&quot;')).toBe(
      'Let\'s & <go> "now"',
    );
  });

  it('decodes decimal and hexadecimal character references', () => {
    expect(decodeEntities('&#78;&#x67;&#x1F600;')).toBe('Ng\u{1F600}');
  });

  it('leaves an unknown entity alone rather than dropping it', () => {
    expect(decodeEntities('a &bogus; b')).toBe('a &bogus; b');
  });

  it('returns text without entities untouched', () => {
    expect(decodeEntities('plain text')).toBe('plain text');
  });
});

describe('parseXml', () => {
  it('reads elements, attributes, and text', () => {
    const root = parseXml('<w:p w:rsidR="00A"><w:t>Hello</w:t></w:p>');

    expect(root.name).toBe('w:p');
    expect(root.attrs['w:rsidR']).toBe('00A');
    expect(textOf(root)).toBe('Hello');
  });

  it('skips the declaration and comments before the root', () => {
    const root = parseXml('<?xml version="1.0"?><!-- note --><w:body><w:p/></w:body>');

    expect(root.name).toBe('w:body');
    expect(childrenNamed(root, 'w:p')).toHaveLength(1);
  });

  it('handles self-closing elements', () => {
    const root = parseXml('<w:r><w:br/><w:t>after</w:t></w:r>');

    expect(childrenNamed(root, 'w:br')[0]?.children).toEqual([]);
    expect(textOf(root)).toBe('after');
  });

  it('accepts single-quoted attribute values', () => {
    expect(attr(parseXml("<w:jc w:val='center'/>"), 'w:val')).toBe('center');
  });

  it('decodes entities in text and in attributes', () => {
    const root = parseXml('<w:t w:name="a&amp;b">Let&apos;s Camp</w:t>');

    expect(textOf(root)).toBe("Let's Camp");
    expect(attr(root, 'w:name')).toBe('a&b');
  });

  it('preserves significant whitespace inside an element', () => {
    expect(textOf(parseXml('<w:t xml:space="preserve"> two words </w:t>'))).toBe(' two words ');
  });

  it('reads CDATA as text', () => {
    expect(textOf(parseXml('<w:t><![CDATA[a < b & c]]></w:t>'))).toBe('a < b & c');
  });

  it('keeps sibling order', () => {
    const root = parseXml('<w:p><w:r>1</w:r><w:r>2</w:r><w:r>3</w:r></w:p>');

    expect(childrenNamed(root, 'w:r').map(textOf)).toEqual(['1', '2', '3']);
  });

  it('handles an attribute value containing a greater-than sign', () => {
    expect(attr(parseXml('<a v="x > y"/>'), 'v')).toBe('x > y');
  });

  it('reports unclosed markup rather than looping', () => {
    expect(() => parseXml('<w:p><w:r>')).toThrow(/Unclosed/);
  });

  it('reports a document with no element', () => {
    expect(() => parseXml('   ')).toThrow(/no XML element/);
  });

  it('parses a deep document quickly and without stack trouble', () => {
    const depth = 400;
    const xml = '<a>'.repeat(depth) + 'deep' + '</a>'.repeat(depth);

    const started = Date.now();
    expect(textOf(parseXml(xml))).toBe('deep');
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('parses a wide document quickly', () => {
    const xml = `<w:body>${'<w:p><w:r><w:t>row</w:t></w:r></w:p>'.repeat(4000)}</w:body>`;

    const started = Date.now();
    expect(childrenNamed(parseXml(xml), 'w:p')).toHaveLength(4000);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe('navigation helpers', () => {
  const root = parseXml(
    '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>a</w:t></w:r><w:r><w:t>b</w:t></w:r></w:p>',
  );

  it('walks a path of child names', () => {
    expect(attr(at(root, 'w:pPr', 'w:jc'), 'w:val')).toBe('center');
  });

  it('returns undefined for a path that does not exist', () => {
    expect(at(root, 'w:pPr', 'w:missing')).toBeUndefined();
    expect(attr(at(root, 'w:nope', 'w:jc'), 'w:val')).toBeUndefined();
  });

  it('yields every descendant element', () => {
    const names = [...descendants(root)].map((e) => e.name);

    expect(names).toEqual(['w:pPr', 'w:jc', 'w:r', 'w:t', 'w:r', 'w:t']);
  });

  it('distinguishes elements from text nodes', () => {
    const paragraph = parseXml('<w:p>loose text<w:r/></w:p>');

    expect(paragraph.children.filter(isElement)).toHaveLength(1);
    expect(paragraph.children.filter((n) => !isElement(n))).toHaveLength(1);
  });

  it('concatenates text across nested runs', () => {
    expect(textOf(root)).toBe('ab');
  });
});
