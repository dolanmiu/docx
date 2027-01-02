import { describe, expect, it, vi } from "vitest";

import {
    Bookmark,
    CheckBox,
    Document,
    Math as DocxMath,
    ExternalHyperlink,
    InternalHyperlink,
    MathRun,
    Packer,
    Paragraph,
    TextRun,
    UnderlineType,
} from "docx";
import { formatted } from "tests/html";
import { textOf, unzip } from "tests/zip";

import { htmlToContent, htmlToRuns } from "./html-to-content";
import type { HtmlOptions, HtmlWarning } from "./options";

const html = (source: string, options?: HtmlOptions): string => formatted(htmlToContent(source, options));
const text = (value: string, options: Omit<ConstructorParameters<typeof TextRun>[0] & object, "children" | "text"> = {}): TextRun =>
    new TextRun({ ...options, children: [value] });
const link = (value: string, options: Omit<ConstructorParameters<typeof TextRun>[0] & object, "children" | "text"> = {}): TextRun =>
    text(value, { style: "Hyperlink", ...options });
const runs = (source: string, options?: HtmlOptions): string => formatted([new Paragraph({ children: htmlToRuns(source, options) })]);

/** The addresses of the external links in a document of HTML's content, which written content gives only the ids of */
const addressesOf = async (source: string): Promise<readonly string[]> => {
    const files = unzip(await Packer.toBuffer(new Document({ sections: [{ children: htmlToContent(source) }] })));
    return [...textOf(files, "word/_rels/document.xml.rels")!.matchAll(/Target="([^"]*)" TargetMode="External"/g)].map(
        ([, address]) => address,
    );
};

const warningsOf = (source: string, convert: typeof htmlToContent | typeof htmlToRuns = htmlToContent): readonly HtmlWarning[] => {
    const onWarning = vi.fn<(warning: HtmlWarning) => void>();
    convert(source, { onWarning });
    return onWarning.mock.calls.map(([warning]) => warning);
};

describe("htmlToContent: links", () => {
    it("writes a link to a web address as a hyperlink in Word's Hyperlink style", () => {
        expect(html('<p>See <a href="https://example.com/a?b=1&amp;c=2">this</a>.</p>')).toBe(
            formatted([
                new Paragraph({
                    children: [
                        text("See "),
                        new ExternalHyperlink({ link: "https://example.com/a?b=1&c=2", children: [link("this")] }),
                        text("."),
                    ],
                }),
            ]),
        );
    });

    it("keeps the formatting of the text in a link, and of the link", () => {
        expect(html('<p><a href="https://example.com" style="color: red"><b>a</b>b</a></p>')).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({
                            link: "https://example.com",
                            children: [link("a", { bold: true, color: "FF0000" }), link("b", { color: "FF0000" })],
                        }),
                    ],
                }),
            ]),
        );
    });

    it("keeps the Hyperlink style's colour in text with a colour", () => {
        const linkOf = (source: string, options?: HtmlOptions): string => html(`<p>${source}</p>`, options);
        const colored = (color?: string): string =>
            formatted([
                new Paragraph({
                    children: [
                        text("a ", { color: "333333" }),
                        new ExternalHyperlink({ link: "https://example.com", children: [link("b", color ? { color } : {})] }),
                    ],
                }),
            ]);
        const stylesheet = "p { color: #333 }";
        expect(linkOf('a <a href="https://example.com">b</a>', { stylesheet })).toBe(colored());
        expect(linkOf('<span style="color: #333">a <a href="https://example.com">b</a></span>')).toBe(colored());
        // Its own colour, or the text's when its CSS says it inherits it
        expect(linkOf('a <a href="https://example.com"><span style="color: red">b</span></a>', { stylesheet })).toBe(colored("FF0000"));
        expect(linkOf('a <a href="https://example.com">b</a>', { stylesheet: `${stylesheet} a { color: inherit }` })).toBe(
            colored("333333"),
        );
    });

    it("gives a link to an id the document hasn't the Hyperlink style's colour", () => {
        expect(html('<p style="color: #333"><a href="#missing">a</a></p>')).toBe(
            formatted([new Paragraph({ children: [new InternalHyperlink({ anchor: "missing", children: [link("a")] })] })]),
        );
    });

    it("gives an <a> that isn't written as a link the colour of the text around it", () => {
        const colored = (color: string): string => formatted([new Paragraph({ children: [text("a", { color })] })]);
        for (const attribute of ['name="top-of-page"', 'href=""', 'href="javascript:alert(1)"']) {
            expect(html(`<p style="color: #333"><a ${attribute}>a</a></p>`)).toBe(colored("333333"));
            expect(html(`<p style="color: #333"><a ${attribute}>a</a></p>`, { stylesheet: "a { color: red }" })).toBe(colored("FF0000"));
        }
        // A note's reference, when the note is hidden
        const reference = '<p style="color: #333"><a href="#note" id="reference">a</a></p>';
        expect(html(`${reference}<p id="note" hidden>a <a href="#reference">Back</a></p>`)).toBe(colored("333333"));
    });

    it("writes a link in formatting, and formatting in a link, as links", () => {
        expect(
            html(
                '<p><strong><a href="https://a.com">a</a></strong> <a href="https://b.com"><strong>b</strong></a> <span><b><a href="https://c.com">c</a></b></span></p>',
            ),
        ).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: "https://a.com", children: [link("a", { bold: true })] }),
                        text(" "),
                        new ExternalHyperlink({ link: "https://b.com", children: [link("b", { bold: true })] }),
                        text(" "),
                        new ExternalHyperlink({ link: "https://c.com", children: [link("c", { bold: true })] }),
                    ],
                }),
            ]),
        );
    });

    it("writes links next to each other as hyperlinks of their own", () => {
        expect(html('<p><a href="https://a.com">a</a><a href="https://a.com">b</a></p>')).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: "https://a.com", children: [link("a")] }),
                        new ExternalHyperlink({ link: "https://a.com", children: [link("b")] }),
                    ],
                }),
            ]),
        );
    });

    it("keeps mailto: and tel: links, and resolves relative links against baseUrl", () => {
        expect(
            html('<p><a href="mailto:a@b.com">m</a><a href="tel:+441234">t</a><a href="../x">r</a></p>', {
                baseUrl: "https://example.com/a/b/",
            }),
        ).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: "mailto:a@b.com", children: [link("m")] }),
                        new ExternalHyperlink({ link: "tel:+441234", children: [link("t")] }),
                        new ExternalHyperlink({ link: "https://example.com/a/x", children: [link("r")] }),
                    ],
                }),
            ]),
        );
    });

    it("keeps a relative link as it is without baseUrl", () => {
        expect(html('<p><a href="docs/a.html">a</a></p>')).toBe(
            formatted([new Paragraph({ children: [new ExternalHyperlink({ link: "docs/a.html", children: [link("a")] })] })]),
        );
    });

    it("leaves out links that could run code, keeping their text, with a warning", () => {
        expect(
            html(
                '<p><a href="javascript:alert(1)">a</a><a href=" JavaScript:x">b</a><a href="data:text/html,x">c</a><a href="vbscript:x">d</a></p>',
            ),
        ).toBe(formatted([new Paragraph({ children: [text("abcd")] })]));
        expect(warningsOf('<a href="javascript:alert(1)">a</a>')).toEqual([
            { code: "unsafe-link", message: 'The link to "javascript:alert(1)" could run code, so its text is kept without it' },
        ]);
    });

    it("leaves out links that could run code once a URL parser reads them, with tabs, new lines or controls in them", () => {
        const links = [
            '<a href="java&#9;script:alert(1)">a</a>',
            '<a href="java\nscript:alert(1)">b</a>',
            '<a href="&#1;&#31; javascript:alert(1)">c</a>',
            '<a href="VBScript&#13;:x">d</a>',
        ].join("");
        const withoutLinks = formatted([new Paragraph({ children: [text("abcd")] })]);
        expect(html(`<p>${links}</p>`)).toBe(withoutLinks);
        expect(html(`<p>${links}</p>`, { baseUrl: "https://example.com/blog/" })).toBe(withoutLinks);
        expect(warningsOf('<a href="java&#9;script:alert(1)">a</a>').map(({ code }) => code)).toEqual(["unsafe-link"]);
    });

    it("writes a link's address as a URL parser reads it, without spaces around it and with a delete character percent-encoded", async () => {
        expect(html('<p><a href=" https://exa&#9;mple.com/a&#127;b ">a</a><a href="#se&#10;ction">b</a></p><p id="section">c</p>')).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: "https://example.com/a%7Fb", children: [link("a")] }),
                        new InternalHyperlink({ anchor: "section", children: [link("b")] }),
                    ],
                }),
                new Paragraph({ children: [new Bookmark({ id: "section", children: [] }), text("c")] }),
            ]),
        );
        expect(await addressesOf('<p><a href=" https://exa&#9;mple.com/a&#127;b ">a</a></p>')).toEqual(["https://example.com/a%7Fb"]);
    });

    it("leaves out of a link's address, and the id it goes to, the characters XML doesn't allow, which would make Word say the document is unreadable", async () => {
        expect(await addressesOf('<p><a href="https://example.com/a&#1;b&#xFFFE;c">a</a><a href="d&#xFFFF;e">b</a></p>')).toEqual([
            "https://example.com/abc",
            "de",
        ]);
        const toSection = formatted([
            new Paragraph({ children: [new InternalHyperlink({ anchor: "section", children: [link("a")] })] }),
            new Paragraph({ children: [new Bookmark({ id: "section", children: [] }), text("b")] }),
        ]);
        expect(html('<p><a href="#se&#1;ction">a</a></p><p id="sec&#xFFFE;tion">b</p>')).toBe(toSection);
        // Percent-encoded in the fragment, which is read after the HTML is
        expect(html('<p><a href="#se%01ction">a</a></p><p id="sec&#1;tion">b</p>')).toBe(toSection);
        expect(html('<p><a href="#sec%EF%BF%BEtion">a</a></p><p id="se&#xFFFF;ction">b</p>')).toBe(toSection);
    });

    it("writes a link's title as the ScreenTip Word shows over the hyperlink, as a browser shows it over the link", () => {
        expect(
            html('<p><a href="https://example.com" title="Example Domain">a</a><a href="#b" title="Go to B">b</a></p><p id="b">c</p>'),
        ).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: "https://example.com", tooltip: "Example Domain", children: [link("a")] }),
                        new InternalHyperlink({ anchor: "b", tooltip: "Go to B", children: [link("b")] }),
                    ],
                }),
                new Paragraph({ children: [new Bookmark({ id: "b", children: [] }), text("c")] }),
            ]),
        );
        expect(runs('<a href="https://example.com" title="Example Domain">a</a>')).toContain('w:tooltip="Example Domain"');
    });

    it("leaves a link's target out of the hyperlink", () => {
        expect(
            html(
                '<p><a href="https://example.com" title="Example Domain" target="_blank">a</a><a href="#b" target="_top">b</a></p><p id="b">c</p>',
            ),
        ).toBe(html('<p><a href="https://example.com" title="Example Domain">a</a><a href="#b">b</a></p><p id="b">c</p>'));
        expect(runs('<a href="#b" target="_top">b</a>')).not.toContain("w:tgtFrame");
    });

    it("writes no ScreenTip for a title with no text, which a browser shows none for", () => {
        expect(html('<p><a href="https://a.com" title="">a</a><a href="https://b.com" title="  ">b</a></p>')).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: "https://a.com", children: [link("a")] }),
                        new ExternalHyperlink({ link: "https://b.com", children: [link("b")] }),
                    ],
                }),
            ]),
        );
    });

    it("leaves out of a link's title the characters XML doesn't allow, which would make Word say the document is unreadable", () => {
        expect(
            html('<p><a href="https://a.com" title="a&#xFFFE;b\uD800&#1;">a</a><a href="#b" title="&#xFFFF;">b</a></p><p id="b">c</p>'),
        ).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: "https://a.com", tooltip: "ab", children: [link("a")] }),
                        new InternalHyperlink({ anchor: "b", children: [link("b")] }),
                    ],
                }),
                new Paragraph({ children: [new Bookmark({ id: "b", children: [] }), text("c")] }),
            ]),
        );
    });

    it("writes an <a> with no href, or an empty one, as its text", () => {
        expect(html('<p><a>a</a><a href="">b</a><a href="  ">c</a></p>')).toBe(formatted([new Paragraph({ children: [text("abc")] })]));
    });

    it("takes the Hyperlink style's underline off a link that CSS takes it off", () => {
        expect(html('<p><a href="https://a.com" style="text-decoration: none">a</a></p>')).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new ExternalHyperlink({
                            link: "https://a.com",
                            children: [link("a", { underline: { type: UnderlineType.NONE } })],
                        }),
                    ],
                }),
            ]),
        );
    });

    it("takes it off for any text-decoration without an underline, as a browser does", () => {
        const styled = (style: string): string => html(`<p><a href="https://a.com" style="${style}">a</a></p>`);
        const none = styled("text-decoration: none");
        for (const value of ["inherit", "initial", "unset", "INHERIT"]) {
            expect(styled(`text-decoration: ${value}`)).toBe(none);
        }
        expect(styled("text-decoration-line: sideways; text-decoration-line: none")).toBe(none);
        expect(styled("text-decoration: none; text-decoration-line: sideways")).toBe(none);
        // Tailwind CSS's reset, which a class gives the underline back to
        const reset = "a { text-decoration: inherit } .underline { text-decoration-line: underline }";
        expect(html('<p><a href="https://a.com">a</a></p>', { stylesheet: reset })).toBe(none);
        expect(html('<p><a href="https://a.com" class="underline">a</a></p>', { stylesheet: reset })).toContain('<w:u w:val="single"/>');

        const struck = styled("text-decoration: line-through");
        expect(struck).toContain("<w:strike/>");
        expect(struck).toContain('<w:u w:val="none"/>');
    });

    it("keeps it on a link that CSS doesn't take it off", () => {
        const plain = html('<p><a href="https://a.com">a</a></p>');
        for (const value of ["revert", "revert-layer"]) {
            expect(html(`<p><a href="https://a.com" style="text-decoration: ${value}">a</a></p>`)).toBe(plain);
        }
        // Values that aren't valid, as a line can only be there once, and "none" only by itself
        for (const value of ["sideways", "overline overline", "none overline", ""]) {
            expect(html(`<p><a href="https://a.com" style="text-decoration-line: ${value}">a</a></p>`)).toBe(plain);
        }
        for (const value of ["bold", "none !ie", "none overline"]) {
            expect(html(`<p><a href="https://a.com" style="text-decoration: ${value}">a</a></p>`)).toBe(plain);
        }
        // One that inherits the underline of the element it is in
        expect(html('<p><u><a href="https://a.com" style="display: inline-block; text-decoration: inherit">a</a></u></p>')).toBe(plain);
    });

    it("takes it off the elements in the link too, but not off ones that have an underline of their own", () => {
        const inLink = (content: string): string => html(`<p><a href="https://a.com" style="text-decoration: none">${content}</a></p>`);
        const bold = inLink("<b>a</b>");
        expect(bold).toContain("<w:b/>");
        expect(bold.replace(/<w:b\/>|<w:bCs\/>/g, "")).toBe(inLink("a"));
        expect(inLink("<span><b>a</b></span>")).toBe(bold);
        expect(inLink("<u>a</u>")).toContain('<w:u w:val="single"/>');
    });

    it("takes it off the blocks in a link that is a block", () => {
        expect(html('<a href="https://a.com" style="display: block; text-decoration: none"><div>a</div></a>')).toBe(
            html('<div><a href="https://a.com" style="text-decoration: none">a</a></div>'),
        );
    });

    describe("in the document", () => {
        it("writes a link to an element's id as a link to a bookmark at the element", () => {
            expect(html('<p><a href="#intro">Go</a></p><h2 id="intro">Intro</h2>')).toBe(
                formatted([
                    new Paragraph({ children: [new InternalHyperlink({ anchor: "intro", children: [link("Go")] })] }),
                    new Paragraph({ heading: "Heading2", children: [new Bookmark({ id: "intro", children: [] }), text("Intro")] }),
                ]),
            );
        });

        it("writes a bookmark at an <a name>", () => {
            expect(html('<p><a name="here"></a>Here</p><p><a href="#here">back</a></p>')).toBe(
                formatted([
                    new Paragraph({ children: [new Bookmark({ id: "here", children: [] }), text("Here")] }),
                    new Paragraph({ children: [new InternalHyperlink({ anchor: "here", children: [link("back")] })] }),
                ]),
            );
        });

        it("writes a bookmark at an item of a list", () => {
            expect(html('<ol><li>One</li><li id="second">Two</li></ol><p><a href="#second">See</a></p>')).toMatch(
                /<w:numId w:val="\{list-0\}"\/><\/w:numPr><\/w:pPr><w:bookmarkStart w:name="second" w:id="0"\/><w:bookmarkEnd w:id="0"\/><w:r><w:t xml:space="preserve">Two<\/w:t>/,
            );
        });

        it("only writes bookmarks at ids that links go to", () => {
            expect(html('<p id="unused">a</p>')).toBe(formatted([new Paragraph({ children: [text("a")] })]));
        });

        it("gives bookmarks names Word allows: letters, digits and underscores, starting with a letter, of at most 40", () => {
            const id = `1 two-three.${"x".repeat(50)}`;
            const written = html(
                `<p><a href="#${encodeURIComponent(id)}">a</a><a href="#déjà vu">b</a></p><p id="${id}">c</p><p id="déjà vu">d</p>`,
            );
            expect(written).toContain(`w:anchor="_1_two_three_${"x".repeat(27)}"`);
            expect(written).toContain(`w:name="_1_two_three_${"x".repeat(27)}"`);
            expect(written).toContain('w:anchor="déjà_vu"');
            expect(written).toContain('w:name="déjà_vu"');
        });

        it("gives ids that are the same in Word's names names of their own", () => {
            const written = html(
                '<p><a href="#a-b">1</a><a href="#a_b">2</a><a href="#A_B">3</a></p><p id="a-b">x</p><p id="a_b">y</p><p id="A_B">z</p>',
            );
            expect([...written.matchAll(/w:anchor="([^"]*)"/g)].map(([, name]) => name)).toEqual(["a_b", "a_b_2", "A_B_3"]);
            expect([...written.matchAll(/w:name="([^"]*)"/g)].map(([, name]) => name)).toEqual(["a_b", "a_b_2", "A_B_3"]);
        });

        it("writes a link to #top as one to an element whose id is top, when there is one", () => {
            expect(html('<p id="top">a</p><p><a href="#top">b</a></p><p id="">c</p>')).toContain('<w:bookmarkStart w:name="top"');
            expect(html('<p id="">a</p><p><a href="#">b</a></p>')).not.toContain("bookmarkStart");
        });

        it("writes a link to # or #top as one to the top of the document, as Word's _top bookmark is", () => {
            expect(html('<p><a href="#">a</a><a href="#top">b</a></p>')).toBe(
                formatted([
                    new Paragraph({
                        children: [
                            new InternalHyperlink({ anchor: "_top", children: [link("a")] }),
                            new InternalHyperlink({ anchor: "_top", children: [link("b")] }),
                        ],
                    }),
                ]),
            );
        });

        it("writes a link to an id that isn't in the HTML to a bookmark of that name, which the document may have", () => {
            expect(html('<p><a href="#other">a</a></p>')).toContain('w:anchor="other"');
        });

        it("reads a link's id that isn't encoded well as it is written", () => {
            expect(html('<p><a href="#a%zz">a</a></p><p id="a%zz">b</p>')).toContain('w:anchor="a_zz"');
        });

        it("writes a bookmark at an element with nothing in it before the next paragraph, or after the last", () => {
            expect(html('<p><a href="#x">a</a><a href="#y">b</a></p><span id="x"></span><p>c</p><span id="y"></span>')).toBe(
                formatted([
                    new Paragraph({
                        children: [
                            new InternalHyperlink({ anchor: "x", children: [link("a")] }),
                            new InternalHyperlink({ anchor: "y", children: [link("b")] }),
                        ],
                    }),
                    new Paragraph({
                        children: [new Bookmark({ id: "x", children: [] }), text("c"), new Bookmark({ id: "y", children: [] })],
                    }),
                ]),
            );
        });

        it("writes the bookmarks of anchors alone in a paragraph in it, as Markdown makes one of a line with only anchors", () => {
            expect(html('<p><a href="#x">a</a><a href="#y">b</a></p><p><a name="x"></a> <a name="y"></a></p><h2>c</h2>')).toBe(
                formatted([
                    new Paragraph({
                        children: [
                            new InternalHyperlink({ anchor: "x", children: [link("a")] }),
                            new InternalHyperlink({ anchor: "y", children: [link("b")] }),
                        ],
                    }),
                    new Paragraph({ children: [new Bookmark({ id: "x", children: [] }), new Bookmark({ id: "y", children: [] })] }),
                    new Paragraph({ heading: "Heading2", children: [text("c")] }),
                ]),
            );
        });

        it("writes the bookmarks of anchors alone in blocks, in each other or not, in the paragraph after them", () => {
            const links = '<p><a href="#x">a</a><a href="#y">b</a></p>';
            const anchors = '<a name="x"></a><a name="y"></a>';
            const expected = html(`${links}<h2>${anchors}c</h2>`);
            expect(expected).toMatch(/w:name="x".*w:name="y"/);
            expect(html(`${links}<div>${anchors}</div><h2>c</h2>`)).toBe(expected);
            expect(html(`${links}<div><a name="x"></a></div> <div id="y"></div><h2>c</h2>`)).toBe(expected);
            expect(html(`${links}<div><section><div><a name="x"></a></div></section></div><ul><a name="y"></a></ul><h2>c</h2>`)).toBe(
                expected,
            );
            expect(html(`${links}<div>${anchors}</div>c`)).toBe(html(`${links}<p>${anchors}c</p>`));
        });

        it("writes the bookmark of an anchor alone in the last block after the last paragraph", () => {
            expect(html('<p><a href="#x">a</a></p><p>b</p><div><div><a name="x"></a></div></div>')).toBe(
                html('<p><a href="#x">a</a></p><p>b<a name="x"></a></p>'),
            );
        });

        it("writes the bookmark of an anchor alone before a table, or in its caption, in the paragraph after the table", () => {
            const table = (caption = ""): string => `<table>${caption}<tr><td>b</td></tr></table>`;
            const expected = html(`<p><a href="#x">a</a></p>${table()}<p><a name="x"></a>c</p>`);
            expect(html(`<p><a href="#x">a</a></p><div><a name="x"></a>${table()}</div><p>c</p>`)).toBe(expected);
            expect(html(`<p><a href="#x">a</a></p>${table('<caption><a name="x"></a></caption>')}<p>c</p>`)).toBe(expected);
        });

        it("writes the bookmark of an anchor alone in a list item in the item, which keeps its bullet", () => {
            const item = (content: string): string => html(`<p><a href="#x">a</a></p><ul><li>${content}</li><li>b</li></ul>`);
            const bookmarked = /<\/w:numPr><\/w:pPr><w:bookmarkStart w:name="x" w:id="0"\/><w:bookmarkEnd w:id="0"\/><\/w:p>/;
            expect(item('<a name="x"></a>')).toMatch(bookmarked);
            for (const content of [
                '<a name="x"></a>',
                '<div><a name="x"></a></div>',
                '<a name="x"></a><table><tr><td>c</td></tr></table>',
            ]) {
                const without = item(content.replace('<a name="x"></a>', ""));
                expect(item(content), content).toMatch(bookmarked);
                expect(item(content).replace(/<w:bookmark[^>]*>/g, ""), content).toBe(without.replace("<w:p/>", "<w:p></w:p>"));
            }
        });

        it("writes the bookmark of an anchor alone in a cell in the empty paragraph the cell has", () => {
            const cell = (content: string): string =>
                html(`<p><a href="#x">a</a></p><table><tr><td>${content}</td><td>b</td></tr></table>`);
            const end = '<w:p><w:bookmarkStart w:name="x" w:id="0"/><w:bookmarkEnd w:id="0"/></w:p></w:tc>';
            for (const content of [
                '<a name="x"></a>',
                '<div><a name="x"></a></div>',
                '<div><a name="x"></a></div><div style="break-after: page"></div>',
            ]) {
                expect(cell(content), content).toContain(end);
                expect(cell(content).replace(end, "<w:p/></w:tc>"), content).toBe(cell(""));
            }
        });

        it("writes the bookmark of an anchor alone in a cell with a table at the start of that table", () => {
            const cell = (content: string): string => html(`<p><a href="#x">a</a></p><table><tr><td>${content}</td></tr></table>`);
            const table = (content: string): string => `<table><tr><td>${content}</td><td>d</td></tr><tr><td>e</td><td>f</td></tr></table>`;
            const anchor = '<a name="x"></a>';
            expect(cell(anchor + table("c"))).toBe(cell(table(`${anchor}c`)));
            expect(cell(`<div>${anchor}</div>${table("")}`)).toBe(cell(table(anchor)));
            expect(cell(anchor + table(table("c")))).toBe(cell(table(table(`${anchor}c`))));
            // The page break before the table is still written
            const broken = `<div style="break-before: page">${table("c")}</div>`;
            expect(cell(anchor + broken).replace(/<w:bookmark[^>]*>/g, "")).toBe(cell(broken));
        });

        /** What HTML is written as, in short: `{x}` is a bookmark, `¶` the end of a paragraph, and `|` the end of a cell */
        const outline = (source: string): string =>
            [
                ...html(source).matchAll(
                    /<w:bookmarkStart w:name="([^"]*)"|<w:t [^>]*>([^<]*)<|(<(?:w:drawing|m:oMath|w:br|w:pageBreakBefore)\b)|<\/w:p>|(<\/w:tc>)/g,
                ),
            ]
                .map(([, bookmark, value, element, cell]) =>
                    bookmark ? `{${bookmark}}` : (value ?? (element ? `${element}>` : cell ? "|" : "¶")),
                )
                .join("");

        it.each([
            ["an image", '<p>a<img id="x" src="data:image/png;base64,iVBORw0KGgo=" width="9" height="9"></p>', "a{x}<w:drawing>¶"],
            ["an image that can't be read", '<p>a<img id="x"></p>', "a{x}¶"],
            ["an SVG image that is a block", '<p>a</p><svg id="x" width="9" height="9" style="display: block"></svg>', "a¶{x}<w:drawing>¶"],
            ["a formula", '<p>a<math id="x"><mi>b</mi></math></p>', "a{x}<m:oMath>¶"],
            ["an input", '<p>a<input id="x" value="b"></p>', "a{x}b¶"],
            ["a quote", '<p>a<q id="x">b</q></p>', "a{x}“b”¶"],
            ["a line break", '<p>a<br id="x">b</p>', "a{x}<w:br>b¶"],
            ["a page break", '<p>a</p><br id="x" style="break-before: page"><p>b</p>', "a¶<w:pageBreakBefore>{x}b¶"],
            ["a rule", '<p>a</p><hr id="x">', "a¶{x}¶"],
            ["an element that is left out", '<p>a<video id="x"></video>b</p>', "a{x}b¶"],
            ["an empty block", 'a<div id="x"></div>b', "a¶{x}b¶"],
            ["an item with only a list in it", '<ul><li id="x"><ul><li>a</li></ul></li></ul>', "{x}a¶"],
            ["the body", '<body id="x"><p>a</p></body>', "{x}a¶"],
            ["a table", 'a<table id="x"><tr><td>b</td><td>c</td></tr></table>', "a¶{x}b¶|c¶|"],
            ["a table on a new page", '<table id="x" style="break-before: page"><tr><td>a</td></tr></table>', "<w:pageBreakBefore>{x}a¶|"],
            ["a table with a caption", '<table id="x"><caption>a</caption><tr><td>b</td></tr></table>', "{x}a¶b¶|"],
            ["a block that starts with a table", '<div id="x"><table><tr><td>a</td></tr></table></div><p>b</p>', "{x}a¶|b¶"],
            ["an anchor with a space before its table", '<a name="x"> <table><tr><td>a</td></tr></table></a><p>b</p>', "{x}a¶|b¶"],
            [
                "a table with only an anchor in its caption",
                '<table id="x"><caption><a id="y" href="#y"></a></caption><tr><td>a</td></tr></table><p>b</p>',
                "{x}a¶|{y}b¶",
            ],
            ["a caption", '<table><caption id="x">a</caption><tr><td>b</td></tr></table>', "{x}a¶b¶|"],
            ["a column group", '<table><colgroup id="x"><col></colgroup><tr><td>a</td></tr></table>', "{x}a¶|"],
            ["a row group", '<table><tr><td>a</td></tr><tbody id="x"><tr><td>b</td></tr></tbody></table>', "a¶|{x}b¶|"],
            ["a row", '<table><tr><td>a</td></tr><tr id="x"><td>b</td><td>c</td></tr></table>', "a¶||{x}b¶|c¶|"],
            ["a cell", '<table><tr><td>a</td><td id="x">b</td></tr></table>', "a¶|{x}b¶|"],
            ["a cell with nothing in it", '<table><tr><td>a</td><th id="x"></th></tr></table>', "a¶|{x}¶|"],
            ["a cell that starts with a table", '<table><tr><td id="x"><table><tr><td>a</td></tr></table></td></tr></table>', "{x}a¶||"],
        ])("writes a bookmark at %s", (_, source, expected) => {
            expect(outline(`${source}<p><a href="#x"></a></p>`)).toBe(expected);
        });

        it("writes the bookmarks of a table and its parts in the first cell, in their order", () => {
            const links = '<p><a href="#a"></a><a href="#b"></a><a href="#c"></a><a href="#d"></a></p>';
            expect(outline(`<table id="a"><tbody id="b"><tr id="c"><td id="d">e</td></tr></tbody></table>${links}`)).toBe(
                "{a}{b}{c}{d}e¶|",
            );
        });

        it("writes the bookmark of a row with no cells in the next row, or after the table", () => {
            const spanned = '<tr><td rowspan="2">a</td></tr><tr id="x"></tr>';
            expect(outline(`<table>${spanned}<tr><td>b</td></tr></table><p><a href="#x"></a></p>`)).toBe("a¶||{x}b¶|");
            expect(outline(`<table>${spanned}</table><p><a href="#x"></a></p>`)).toBe("a¶||{x}¶");
            expect(outline('<table><tbody id="x"></tbody></table><p><a href="#x"></a></p>')).toBe("{x}¶");
        });

        it("writes the bookmarks in the blocks that are left out of a hidden note's reference", () => {
            const reference = (block: string): string =>
                outline(
                    `<div>a<a role="doc-noteref" href="#n">${block}</a>b</div><aside id="n" role="doc-footnote" style="display: none">c</aside><p><a href="#x"></a></p>`,
                );
            expect(reference('<div id="x"><table><tr><td>1</td></tr></table></div>')).toBe("a{x}b¶");
            expect(reference('<table><tr><td>1</td><td><p id="x">2</p></td></tr></table>')).toBe("a{x}b¶");
            expect(reference('<div id="x">1</div>')).toBe("a{x}b¶");
            expect(reference('<div id="x" style="break-before: page">1</div>')).toBe("a{x}b¶");
        });

        it("leaves out a bookmark with no paragraph to go in", () => {
            expect(html('<a href="#x"></a><span id="x"></span>')).toBe("");
        });
    });
});

describe("htmlToContent: checkboxes and inputs", () => {
    it("writes checkboxes, checked or not", () => {
        expect(html('<p><input type="checkbox" checked> a <input type="CHECKBOX"> b</p>')).toBe(
            formatted([
                new Paragraph({ children: [new CheckBox({ checked: true }), text(" a "), new CheckBox({ checked: false }), text(" b")] }),
            ]),
        );
    });

    it("writes radio buttons as checkboxes with circles", () => {
        expect(html('<p><input type="radio" checked><input type="radio"></p>')).toBe(
            formatted([
                new Paragraph({
                    children: [
                        new CheckBox({
                            checked: true,
                            checkedState: { value: "25C9", font: "Segoe UI Symbol" },
                            uncheckedState: { value: "25CB", font: "Segoe UI Symbol" },
                        }),
                        text(" "),
                        new CheckBox({
                            checked: false,
                            checkedState: { value: "25C9", font: "Segoe UI Symbol" },
                            uncheckedState: { value: "25CB", font: "Segoe UI Symbol" },
                        }),
                    ],
                }),
            ]),
        );
    });
});

describe("htmlToContent: tracked changes", () => {
    it("underlines <ins> and strikes <del> through without trackChanges, as a browser shows them", () => {
        expect(html("<p><ins>a</ins><del>b</del></p>")).toBe(
            formatted([
                new Paragraph({ children: [text("a", { underline: { type: UnderlineType.SINGLE } }), text("b", { strike: true })] }),
            ]),
        );
    });

    it("writes <ins> and <del> as Word's tracked changes with trackChanges, at their datetime", () => {
        const written = html('<p>a<ins datetime="2026-01-02T03:04:05Z">b</ins><del>c</del></p>', {
            trackChanges: { author: "Ada", date: "2026-10-13T09:00:00Z" },
        });
        expect(written).toBe(
            '<w:p><w:r><w:t xml:space="preserve">a</w:t></w:r>' +
                '<w:ins w:id="0" w:author="Ada" w:date="2026-01-02T03:04:05Z"><w:r><w:t xml:space="preserve">b</w:t></w:r></w:ins>' +
                '<w:del w:id="0" w:author="Ada" w:date="2026-10-13T09:00:00Z"><w:r><w:delText xml:space="preserve">c</w:delText></w:r></w:del></w:p>',
        );
    });

    it("writes a tracked change's datetime as Word writes dates: a date, or a date and time in UTC, without its fraction", () => {
        const dateOf = (datetime: string, date?: string): string | undefined =>
            /w:date="([^"]*)"/.exec(html(`<p><ins datetime="${datetime}">a</ins></p>`, { trackChanges: { author: "Ada", date } }))?.[1];
        expect(dateOf("2026-10-13")).toBe("2026-10-13T00:00:00Z");
        expect(dateOf("2026-10-13T09:30")).toBe("2026-10-13T09:30:00Z");
        expect(dateOf("2026-10-13 09:30:15.25")).toBe("2026-10-13T09:30:15Z");
        expect(dateOf("2026-10-13T09:30:00+02:00")).toBe("2026-10-13T07:30:00Z");
        expect(dateOf("2026-10-13T23:30-0130")).toBe("2026-10-14T01:00:00Z");
        expect(dateOf(" 2026-10-13T09:30:00z ")).toBe("2026-10-13T09:30:00Z");
        expect(dateOf("2024-02-29")).toBe("2024-02-29T00:00:00Z");
    });

    it("writes the time of trackChanges, or now, for a tracked change's datetime that isn't a date there is", () => {
        const dateOf = (datetime: string, date?: string): string | undefined =>
            /w:date="([^"]*)"/.exec(html(`<p><ins datetime="${datetime}">a</ins></p>`, { trackChanges: { author: "Ada", date } }))?.[1];
        for (const datetime of [
            "yesterday",
            "2026-02-30",
            "2025-02-29",
            "2026-13-01",
            "2026-10-13T24:00",
            "2026-10-13T09:60",
            "0050-01-01",
            "13/10/2026",
        ]) {
            expect(dateOf(datetime, "2026-10-13T09:00:00.123+01:00")).toBe("2026-10-13T08:00:00Z");
        }
        expect(dateOf("yesterday", "today")).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    });

    it("writes the time of a tracked change as now when neither its datetime nor trackChanges gives one", () => {
        const written = html("<p><ins>a</ins></p>", { trackChanges: { author: "Ada" } });
        expect(written).toMatch(/<w:ins w:id="0" w:author="Ada" w:date="\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ">/);
    });

    it("keeps the formatting of the text in a tracked change, and tracks the blocks in it", () => {
        const written = html("<ins><p><b>a</b></p></ins>", { trackChanges: { author: "Ada", date: "2026-10-13T09:00:00Z" } });
        expect(written).toBe(
            '<w:p><w:ins w:id="0" w:author="Ada" w:date="2026-10-13T09:00:00Z"><w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t xml:space="preserve">a</w:t></w:r></w:ins></w:p>',
        );
    });

    it("gives each tracked change an id no other has", () => {
        const written = formatted(
            htmlToContent("<p><ins>a</ins><ins>b</ins></p>", { trackChanges: { author: "Ada", date: "2026-10-13T09:00:00Z" } }),
        );
        expect(written.match(/<w:ins /g)).toHaveLength(2);
        const raw = htmlToContent("<p><ins>a</ins><ins>b</ins></p>", { trackChanges: { author: "Ada", date: "2026-10-13T09:00:00Z" } });
        expect(raw).toHaveLength(1);
    });
});

describe("htmlToContent: math", () => {
    it("writes KaTeX's math from its LaTeX, leaving out its HTML", () => {
        const katex =
            '<p>Euler: <span class="katex"><span class="katex-mathml"><math><semantics><mrow><msup><mi>e</mi><mrow><mi>i</mi><mi>π</mi></mrow></msup></mrow><annotation encoding="application/x-tex">e^{i\\pi}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base">e iπ</span></span></span></p>';
        const written = html(katex);
        expect(written).toContain("<m:oMath><m:sSup>");
        expect(written).not.toContain("e iπ");
    });

    it("writes the LaTeX of Quill's formulas, TipTap's math and CKEditor's", () => {
        for (const source of [
            '<p><span class="ql-formula" data-value="x^2"></span></p>',
            '<p><span data-type="inline-math" data-latex="x^2"></span></p>',
            '<p><span class="math-tex">\\(x^2\\)</span></p>',
            '<p><script type="math/tex">x^2</script></p>',
        ]) {
            expect(html(source), source).toContain(
                "<m:oMath><m:sSup><m:sSupPr/><m:e><m:r><m:t>x</m:t></m:r></m:e><m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup></m:oMath>",
            );
        }
    });

    it("writes a MathJax script in line with its text, unless its type says mode=display", () => {
        const formula = (): DocxMath => new DocxMath({ children: [new MathRun("x")] });
        expect(html('<p>so <script type="math/tex">x</script> is</p>')).toBe(
            formatted([new Paragraph({ children: [text("so "), formula(), text(" is")] })]),
        );
        for (const type of ["math/tex; mode=display", "math/tex;mode=display", "math/tex; MODE = DISPLAY"]) {
            expect(html(`<p>so <script type="${type}">x</script> is</p>`), type).toBe(
                formatted([
                    new Paragraph({ children: [text("so")] }),
                    new Paragraph({ children: [formula()] }),
                    new Paragraph({ children: [text("is")] }),
                ]),
            );
        }
    });

    it("keeps the text of LaTeX it can't read, with a warning", () => {
        expect(html('<p><span data-latex="\\nonsense{x}"></span></p>')).toBe(
            formatted([new Paragraph({ children: [text("\\nonsense{x}")] })]),
        );
        expect(warningsOf('<span data-latex="\\nonsense{x}"></span>').map(({ code }) => code)).toEqual(["invalid-math"]);
    });

    it("writes MathML without LaTeX element by element", () => {
        const written = html("<p><math><mfrac><mn>1</mn><mi>x</mi></mfrac></math></p>");
        expect(written).toContain("<m:f><m:num><m:r><m:t>1</m:t></m:r></m:num><m:den><m:r><m:t>x</m:t></m:r></m:den></m:f>");
    });

    it("reads MathML from its LaTeX annotation's when it can't read the LaTeX", () => {
        const written = html('<p><math><semantics><mi>y</mi><annotation encoding="TeX">\\nonsense</annotation></semantics></math></p>');
        expect(written).toContain("<m:t>y</m:t>");
    });

    it("writes display math in a paragraph of its own", () => {
        expect(html('<p>a<math display="block"><mi>x</mi></math>b</p>').match(/<w:p>/g)).toHaveLength(3);
    });
});

describe("htmlToContent: unsupported content", () => {
    it.each(["iframe", "video", "audio", "canvas", "object", "embed"])("leaves out <%s> with a warning", (name) => {
        expect(html(`<p>a<${name}>${name === "embed" ? "" : "fallback"}</${name}>b</p>`)).toBe(
            formatted([new Paragraph({ children: [text("ab")] })]),
        );
        expect(warningsOf(`<${name}></${name}>`)).toEqual([
            { code: "unsupported-element", message: `A document can't have an <${name}>, so it is left out` },
        ]);
    });

    it("doesn't throw for HTML without onWarning", () => {
        expect(() => htmlToContent('<video></video><img src="x"><a href="javascript:x">a</a>')).not.toThrow();
    });
});

describe("htmlToRuns", () => {
    it("writes inline HTML as the content of a paragraph", () => {
        expect(runs("Total: <b>£120</b>")).toBe(formatted([new Paragraph({ children: [text("Total: "), text("£120", { bold: true })] })]));
    });

    it("writes the HTML's paragraphs as lines of the paragraph", () => {
        expect(runs("<p>a</p><p><i>b</i></p><p>c</p>")).toBe(
            formatted([
                new Paragraph({
                    children: [
                        text("a"),
                        new TextRun({ break: 1, italics: true, children: ["b"] }),
                        new TextRun({ break: 1, children: ["c"] }),
                    ],
                }),
            ]),
        );
    });

    it("keeps the content of tables and lists, without them, with a warning", () => {
        expect(runs("<ul><li>a</li></ul><table><tr><td>b</td><td>c</td></tr></table>")).toBe(
            formatted([
                new Paragraph({
                    children: [text("a"), new TextRun({ break: 1, children: ["b"] }), new TextRun({ break: 1, children: ["c"] })],
                }),
            ]),
        );
        expect(warningsOf("<ul><li>a</li></ul>", htmlToRuns)).toEqual([
            {
                code: "block-in-paragraph",
                message: "A paragraph can't have the HTML's tables and lists, so their content is kept without them",
            },
        ]);
        expect(() => htmlToRuns("<table><tr><td>a</td></tr></table>")).not.toThrow();
    });

    it("writes a link and an image", () => {
        expect(runs('<a href="https://a.com">a</a>')).toBe(
            formatted([new Paragraph({ children: [new ExternalHyperlink({ link: "https://a.com", children: [link("a")] })] })]),
        );
    });

    it("writes nothing for empty HTML", () => {
        expect(htmlToRuns("")).toEqual([]);
    });

    it("keeps the bookmarks of anchors alone in cells, without lines for them", () => {
        const breaksIn = (written: string): number => written.split("<w:br/>").length - 1;
        const row = (first: string, last: string): string =>
            runs(`<p><a href="#x">a</a></p><table><tr><td>${first}</td><td>${last}</td></tr></table>`);
        const nested = (content: string): string => `<table><tr><td>${content}</td><td>d</td></tr></table>`;
        const anchor = '<a name="x"></a>';
        for (const [written, without] of [
            [row(anchor, "b"), row("", "b")],
            [row("b", anchor), row("b", "")],
            [row("<p></p>", anchor), row("<p></p>", "")],
            [row(anchor + nested(""), "b"), row(nested(""), "b")],
            [row(anchor + nested("c"), "b"), row(nested("c"), "b")],
        ]) {
            expect(written).toContain('<w:bookmarkStart w:name="x"');
            expect(breaksIn(written), written).toBe(breaksIn(without));
        }
    });

    it("writes a break after a paragraph with no text in the paragraph's formatting", () => {
        expect(runs('<p><input type="checkbox"></p><p>a</p>')).toBe(
            formatted([new Paragraph({ children: [new CheckBox({ checked: false }), new TextRun({ break: 1, children: ["a"] })] })]),
        );
    });
});
