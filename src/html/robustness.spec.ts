/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it, vi } from "vitest";

import { Document, Packer, Paragraph, PatchType, TextRun, patchDocument } from "docx";
import { formatted, listsIn } from "tests/html";
import { textOf, unzip, zip } from "tests/zip";

import { htmlToContent, htmlToRuns } from "./html-to-content";
import { DEEPEST_MATH } from "./math";
import type { HtmlWarning } from "./options";
import { DEEPEST_ELEMENT } from "./read-html";

/** Packs content into a document, and returns its parts' XML, which must be well formed */
const packed = async (children: ReturnType<typeof htmlToContent>): Promise<Readonly<Record<string, string>>> => {
    const files = unzip(await Packer.toBuffer(new Document({ sections: [{ children }] })));
    const parts = [...files.keys()]
        .filter((path) => path.endsWith(".xml") || path.endsWith(".rels"))
        .map((path) => [path, textOf(files, path)!] as const);
    for (const [path, part] of parts) {
        const parsed = new DOMParser().parseFromString(part, "application/xml");
        expect(parsed.getElementsByTagName("parsererror"), path).toHaveLength(0);
    }
    return Object.fromEntries(parts);
};

/** A random number generator with a seed, so a failing case can be run again */
const random = (seed: number): (() => number) => {
    let state = seed;
    return () => {
        // Mulberry32
        // eslint-disable-next-line no-bitwise
        state = (state + 0x6d2b79f5) | 0;
        // eslint-disable-next-line no-bitwise
        let value = Math.imul(state ^ (state >>> 15), 1 | state);
        // eslint-disable-next-line no-bitwise
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        // eslint-disable-next-line no-bitwise
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
};

const TAGS = [
    "p",
    "div",
    "span",
    "b",
    "i",
    "u",
    "s",
    "a",
    "ul",
    "ol",
    "li",
    "table",
    "tr",
    "td",
    "th",
    "thead",
    "tbody",
    "h1",
    "h3",
    "br",
    "hr",
    "img",
    "blockquote",
    "pre",
    "code",
    "sup",
    "sub",
    "q",
    "font",
    "center",
    "dl",
    "dt",
    "dd",
    "math",
    "mi",
    "mfrac",
    "input",
    "select",
    "option",
    "figure",
    "figcaption",
    "caption",
    "col",
    "ins",
    "del",
    "mark",
    "small",
    "svg",
    "rect",
    "section",
    "ruby",
    "rt",
    "iframe",
    "label",
];
const ATTRIBUTES = [
    'style="color: red; font-size: 2em"',
    'style="margin: 0 auto; border: 1px solid"',
    'style="display: none"',
    'style="display: block"',
    'style="float: left; width: 50%"',
    'style="page-break-before: always"',
    'style="list-style-type: lower-roman"',
    'style="white-space: pre"',
    'style="background: var(--x, #eee); line-height: 150%"',
    'style="text-decoration: underline wavy"',
    'colspan="3"',
    'rowspan="0"',
    'rowspan="2"',
    'href="#a"',
    'href="https://example.com"',
    'href="javascript:x"',
    'id="a"',
    'start="5"',
    'value="3"',
    "reversed",
    'type="checkbox" checked',
    'src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"',
    'src="missing.png"',
    'class="ql-indent-2"',
    'data-list="bullet"',
    'align="center"',
    'border="1"',
    'dir="rtl"',
    'lang="fr"',
    'width="100"',
    'alt="a&#xFFFE;"',
    'title="&#xFFFF;b"',
];
const TEXTS = [
    "text",
    " ",
    "  spaced  ",
    "&nbsp;",
    "a\tb\nc",
    "&#1;",
    "&#xFFFE;",
    "\uFFFF",
    "\uD800",
    "<",
    "&amp;",
    "😀",
    "\u0000",
    "]]>",
    "x".repeat(50),
];

/** Random HTML, of tags opened and closed, or not, with attributes and text */
const randomHtml = (next: () => number, length: number): string => {
    const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
    let html = "";
    for (let index = 0; index < length; index++) {
        const roll = next();
        if (roll < 0.35) {
            html += `<${pick(TAGS)}${next() < 0.5 ? ` ${pick(ATTRIBUTES)}` : ""}>`;
        } else if (roll < 0.6) {
            html += `</${pick(TAGS)}>`;
        } else {
            html += pick(TEXTS);
        }
    }
    return html;
};

describe("htmlToContent: robustness", () => {
    it("keeps the text of content in more elements in each other than it reads, with a warning, without running out of stack", () => {
        const depth = 5000;
        const html = `${"<div><span>".repeat(depth / 2)}deep${"</span></div>".repeat(depth / 2)}`;
        const onWarning = vi.fn<(warning: HtmlWarning) => void>();
        const content = htmlToContent(html, { onWarning });
        const warnings = onWarning.mock.calls.map(([warning]) => warning);
        expect(formatted(content)).toContain("deep");
        expect(warnings).toEqual([
            {
                code: "too-deep",
                message: `Content in more than ${DEEPEST_ELEMENT} elements in each other keeps its text, without its formatting`,
            },
        ]);
    }, 30_000);

    it.each([
        ["elements in each other", `${"<msup>".repeat(3000)}<mi>deep</mi>${"<mn>2</mn></msup>".repeat(3000)}`],
        ["pairs of scripts after a base", `<mmultiscripts><mi>deep</mi>${"<mi>a</mi><mi>b</mi>".repeat(3000)}</mmultiscripts>`],
        [
            "pairs of scripts before a base",
            `<mmultiscripts><mi>deep</mi><mprescripts/>${"<mi>a</mi><mi>b</mi>".repeat(3000)}</mmultiscripts>`,
        ],
    ])("keeps the text of math with more %s than it reads, with a warning, so the document can be packed", async (_, mathMl) => {
        const onWarning = vi.fn<(warning: HtmlWarning) => void>();
        const parts = await packed(htmlToContent(`<p><math>${mathMl}</math></p>`, { onWarning }));
        expect(parts["word/document.xml"]).toContain("deep");
        expect(parts["word/document.xml"]).not.toContain("<m:oMath>");
        expect(onWarning.mock.calls.map(([{ code, message }]) => [code, message.split(": ")[1]])).toEqual([
            ["invalid-math", `It nests more than ${DEEPEST_MATH} deep`],
        ]);
    });

    it("packs math as deep as it is read", async () => {
        // <math> is the first level, and the <mi> the last
        const depth = DEEPEST_MATH - 2;
        const mathMl = `${"<munderover>".repeat(depth)}<mi>x</mi>${"<mn>1</mn><mn>2</mn></munderover>".repeat(depth)}`;
        const parts = await packed(htmlToContent(`<p><math>${mathMl}</math></p>`));
        expect(parts["word/document.xml"].match(/<m:limUpp>/g)).toHaveLength(depth);
    });

    it("reads deeply nested tables and lists", async () => {
        const tables = `${"<table><tr><td>".repeat(30)}x${"</td></tr></table>".repeat(30)}`;
        const lists = `${"<ul><li>x".repeat(30)}${"</li></ul>".repeat(30)}`;
        const parts = await packed(htmlToContent(tables + lists));
        expect(parts["word/document.xml"].match(/<w:tbl>/g)).toHaveLength(30);
    });

    it("reads a long document in a few seconds", () => {
        const html = Array.from(
            { length: 5000 },
            (_, index) => `<p>Paragraph <b>${index}</b> with <a href="https://example.com/${index}">a link</a>.</p>`,
        ).join("");
        const start = Date.now();
        expect(htmlToContent(html)).toHaveLength(5000);
        expect(Date.now() - start).toBeLessThan(15_000);
    });

    it("reads a big table", async () => {
        const row = `<tr>${"<td>cell</td>".repeat(20)}</tr>`;
        const parts = await packed(htmlToContent(`<table>${row.repeat(200)}</table>`));
        expect(parts["word/document.xml"].match(/<w:tc>/g)).toHaveLength(4000);
    });

    it("reads HTML that isn't valid as a browser does", () => {
        expect(formatted(htmlToContent("<p>a<b>b<i>c</b>d</i>e"))).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new TextRun({ children: ["a"] }),
                        new TextRun({ bold: true, children: ["b"] }),
                        new TextRun({ bold: true, italics: true, children: ["c"] }),
                        new TextRun({ italics: true, children: ["d"] }),
                        new TextRun({ children: ["e"] }),
                    ],
                }),
            ]),
        );
        expect(formatted(htmlToContent("</p></div>a<li>b</ul>"))).toContain("a");
        expect(() => htmlToContent("<<<>>><!-- <p a='\"'>&&;&#xZZ;</ ></")).not.toThrow();
    });

    it("runs nothing, and downloads nothing, in hostile HTML", () => {
        const html =
            '<script>globalThis.ran = true</script><img src="x" onerror="globalThis.ran = true"><iframe src="https://example.com"></iframe><style>p { background: url(https://example.com/x.png) }</style><p onclick="globalThis.ran = true">a</p><a href="javascript:globalThis.ran = true">b</a>';
        htmlToContent(html);
        expect((globalThis as { readonly ran?: boolean }).ran).toBeUndefined();
    });

    it("writes the same content each time it reads the same HTML", () => {
        const html =
            "<h1>a</h1><ul><li>b<ol><li>c</li></ol></li></ul><table><tr><td rowspan='2'>d</td><td>e</td></tr><tr><td>f</td></tr></table>";
        expect(formatted(htmlToContent(html))).toBe(formatted(htmlToContent(html)));
    });

    it.each([
        ["a value that is empty once its var() is replaced", '<p style="text-indent: var(--a,); margin-inline: var(--a,)">a</p>'],
        ["the content of a <template> that CSS shows", "<style>template { display: block }</style><p>a</p><template><p>b</p></template>"],
        ["a length too big for a number", '<p style="text-indent: 1e999px; margin: 1e999em; letter-spacing: 1e999pt">a</p>'],
        ["a calc() that comes to a length too big for a number", '<p style="text-indent: calc(1e200px * 1e200)">a</p>'],
        ["a line height too big for a number", '<p style="line-height: 1e999">a</p>'],
    ])("leaves out %s, without an error", (_, source) => {
        expect(formatted(htmlToContent(source))).toBe(formatted(htmlToContent("<p>a</p>")));
    });

    it.each(["font-size: 99999999px", "font-size: 10px; font-size: 1e20em", "border: 99999999px solid red"])(
        "writes a length longer than a browser's longest as that, such as in %s",
        (css) => {
            expect(formatted(htmlToContent(`<p style="${css}">a</p>`))).toBe(
                formatted(htmlToContent(`<p style="${css.replace(/[\de]+(?:px|em)(?= solid|$)/, "33554432px")}">a</p>`)),
            );
        },
    );

    it.each(["constructor", "toString", "__proto__"])("reads a list with the type %s as one without a type", async (type) => {
        for (const list of ["ol", "ul"]) {
            const content = htmlToContent(`<${list} type="${type}"><li type="${type}">a</li></${list}>`);
            const withoutType = htmlToContent(`<${list}><li>a</li></${list}>`);
            expect(formatted(content)).toBe(formatted(withoutType));
            expect(await listsIn(content)).toEqual(await listsIn(withoutType));
        }
    });

    it("writes no number that is too big for Word, for the longest lengths", () => {
        const css = ["text-indent", "margin", "letter-spacing", "line-height", "padding", "font-size", "vertical-align", "width"]
            .map((property) => `${property}: 1e20em`)
            .join("; ");
        const xml = formatted(
            htmlToContent(`<p style="${css}">a<span style="${css}">b</span></p><table style="${css}"><tr><td>c</td></tr></table>`),
        );
        const numbers = Array.from(xml.matchAll(/="(-?[\d.e+]+)"/g), ([, written]) => Math.abs(Number(written)));
        expect(Math.max(...numbers)).toBeLessThan(2 ** 31);
        expect(xml).not.toMatch(/="-?[\d.]+e\+/);
    });

    it("reads ems of a font size that grows in each of many elements in each other", async () => {
        const depth = 200;
        const html = `${'<div style="font-size: 100em; text-indent: 1em">'.repeat(depth)}a${"</div>".repeat(depth)}`;
        const parts = await packed(htmlToContent(html));
        expect(parts["word/document.xml"]).toContain("w:firstLine");
        expect(parts["word/document.xml"]).not.toMatch(/Infinity|NaN/);
    });

    it("writes a document that every part of is well formed, for random HTML", async () => {
        const next = random(2026);
        for (let index = 0; index < 150; index++) {
            const html = randomHtml(next, 60);
            const content = htmlToContent(html, { trackChanges: { author: "Fuzz", date: "2026-10-13T00:00:00Z" } });
            await expect(packed(content), html).resolves.toBeDefined();
            expect(() => htmlToRuns(html), html).not.toThrow();
        }
    }, 120_000);

    it("leaves out of everything read from the HTML the characters XML doesn't allow, such as an image's alt text and math, so every part is well formed", async () => {
        const image = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
        const sources = [
            `<p><img src="${image}" alt="a&#xFFFE;b" title="c&#xFFFF;d"></p>`,
            "<math><mi>a&#xFFFE;</mi></math>",
            '<math><mfenced open="&#xFFFE;"><mi>a</mi></mfenced><mfenced close="&#xFFFF;" separators="&#xFFFE;"><mi>b</mi><mi>c</mi></mfenced></math>',
            '<p><span data-latex="a&#xFFFE;b"></span></p>',
            '<p style="font-family: a&#xFFFE;b">c</p>',
            // The parser gives the body the attributes of a <body> after it
            '<p>a</p><body style="font-family: b&#xFFFF;c">',
            // The parser puts text in a table before it
            "<table>a&#xFFFE;<tr><td>b</td></tr></table><table>&#xFFFF;<tr><td>c</td></tr></table>",
            '<style>ul { list-style-type: "\uFFFE" }</style><ul><li>a</li></ul>',
        ];
        for (const source of sources) {
            const parts = await packed(htmlToContent(source));
            expect(Object.values(parts).join(""), source).not.toMatch(/[\uFFFE\uFFFF]/);
        }
        const styled = await packed(htmlToContent("<p>a</p>", { stylesheet: 'p { font-family: "b\uFFFEc" }' }));
        expect(styled["word/document.xml"]).toContain('w:ascii="bc"');
    });

    it("writes a document whose lists, links and images are in its numbering, relationships and media", async () => {
        const html =
            '<ol><li>a</li></ol><ul><li>b</li></ul><p><a href="https://example.com">link</a><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></p>';
        const parts = await packed(htmlToContent(html));
        expect(parts["word/numbering.xml"].match(/<w:abstractNum /g)).toHaveLength(3);
        expect(parts["word/_rels/document.xml.rels"]).toContain('Target="https://example.com" TargetMode="External"');
        expect(parts["word/_rels/document.xml.rels"]).toMatch(/Target="media\/[^"]+\.gif"/);
        const numIds = [...parts["word/document.xml"].matchAll(/<w:numId w:val="(\d+)"\/>/g)].map(([, id]) => id);
        expect(new Set(numIds).size).toBe(2);
    });

    it("writes content from HTML twice in one document, with lists of their own", async () => {
        const list = "<ol><li>a</li></ol>";
        const parts = await packed([...htmlToContent(list), ...htmlToContent(list)]);
        const numIds = [...parts["word/document.xml"].matchAll(/<w:numId w:val="(\d+)"\/>/g)].map(([, id]) => id);
        expect(new Set(numIds).size).toBe(2);
    });
});

describe("htmlToContent and htmlToRuns in patchDocument", () => {
    const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const template = (): Uint8Array =>
        zip({
            "[Content_Types].xml":
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
            "_rels/.rels":
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
            "word/document.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}"><w:body><w:p><w:r><w:t>{{body}}</w:t></w:r></w:p><w:p><w:r><w:t>Total: {{total}}</w:t></w:r></w:p></w:body></w:document>`,
        });

    it("patches a template's paragraph with content, and another's text with runs, adding their lists and links", async () => {
        const output = await patchDocument({
            outputType: "nodebuffer",
            data: template(),
            patches: {
                body: {
                    type: PatchType.DOCUMENT,
                    children: [
                        ...htmlToContent('<h2>Notes</h2><ol><li>One</li><li>Two</li></ol><p><a href="https://example.com">More</a></p>'),
                    ],
                },
                total: { type: PatchType.PARAGRAPH, children: [...htmlToRuns("<b>£120</b>")] },
            },
        });
        const files = unzip(output);
        const document = textOf(files, "word/document.xml")!;
        const numbering = textOf(files, "word/numbering.xml")!;
        expect(document).toContain('<w:pStyle w:val="Heading2"/>');
        expect(document).toMatch(/<w:numId w:val="\d+"\/>.*One.*<w:numId w:val="\d+"\/>.*Two/);
        expect(document).toMatch(/Total: <\/w:t><\/w:r><w:r><w:rPr><w:b\/><w:bCs\/><\/w:rPr><w:t xml:space="preserve">£120/);
        expect(numbering).toContain('<w:numFmt w:val="decimal"/>');
        expect(textOf(files, "word/_rels/document.xml.rels")).toContain("https://example.com");
    });
});
