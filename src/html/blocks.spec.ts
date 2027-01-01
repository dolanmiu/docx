import { describe, expect, it } from "vitest";

import {
    AlignmentType,
    BorderStyle,
    ColumnBreak,
    ExternalHyperlink,
    HeadingLevel,
    LineRuleType,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
} from "docx";
import { formatted } from "tests/html";

import { htmlToContent } from "./html-to-content";
import type { HtmlOptions } from "./options";

const html = (source: string, options?: HtmlOptions): string => formatted(htmlToContent(source, options));
const paragraphs = (...children: readonly Paragraph[]): string => formatted(children);
const text = (value: string, options: Omit<ConstructorParameters<typeof TextRun>[0] & object, "children" | "text"> = {}): TextRun =>
    new TextRun({ ...options, children: [value] });
const paragraph = (
    value: string,
    options: Omit<ConstructorParameters<typeof Paragraph>[0] & object, "children" | "text"> = {},
): Paragraph => new Paragraph({ ...options, children: [text(value)] });

describe("htmlToContent: blocks", () => {
    describe("paragraphs and headings", () => {
        it("writes each <p> as a paragraph", () => {
            expect(html("<p>a</p><p>b</p>")).toBe(paragraphs(paragraph("a"), paragraph("b")));
        });

        it.each([1, 2, 3, 4, 5, 6])("writes <h%i> in the Heading %i style", (level) => {
            expect(html(`<h${level}>a</h${level}>`)).toBe(paragraphs(paragraph("a", { heading: `Heading${level}` as "Heading1" })));
        });

        it("writes an element with role heading and aria-level in its Heading style", () => {
            expect(html('<div role="heading" aria-level="3">a</div><div role="heading">b</div>')).toBe(
                paragraphs(paragraph("a", { heading: "Heading3" }), paragraph("b", { heading: "Heading2" })),
            );
        });

        it.each([1, 2, 3, 4, 5, 6])("keeps the size of the Heading %i style in an element with a font size", (level) => {
            expect(html(`<div style="font-size: 14px"><h${level}>a <b>b</b></h${level}><p>c</p></div>`)).toBe(
                paragraphs(
                    new Paragraph({ heading: `Heading${level}` as "Heading1", children: [text("a "), text("b", { bold: true })] }),
                    new Paragraph({ children: [text("c", { size: 21 })] }),
                ),
            );
        });

        it("writes the font size that a heading's own CSS gives it, relative to the text around it", () => {
            const sizeOf = (css: string): string => html("<body><h1>a</h1></body>", { stylesheet: `body { font-size: 14px } ${css}` });
            const heading = (size: number): string => paragraphs(new Paragraph({ heading: "Heading1", children: [text("a", { size })] }));
            expect(sizeOf("h1 { font-size: 24px }")).toBe(heading(36));
            expect(sizeOf("h1 { font-size: 2em }")).toBe(heading(42));
            expect(sizeOf("h1 { font-size: inherit }")).toBe(heading(21));
        });

        it("doesn't write heading formatting into the paragraph after a heading", () => {
            expect(html("<h1>a</h1>b")).toBe(paragraphs(paragraph("a", { heading: "Heading1" }), paragraph("b")));
        });

        it("writes text next to blocks in an element as paragraphs of its own", () => {
            expect(html("<div>a<p>b</p>c</div>")).toBe(paragraphs(paragraph("a"), paragraph("b"), paragraph("c")));
        });

        it("writes text that isn't in an element as a paragraph", () => {
            expect(html("just text")).toBe(paragraphs(paragraph("just text")));
        });

        it("keeps an inline element's formatting for the blocks in it", () => {
            expect(html("<b>a<p>b</p>c</b>")).toBe(
                paragraphs(
                    new Paragraph({ children: [text("a", { bold: true })] }),
                    new Paragraph({ children: [text("b", { bold: true })] }),
                    new Paragraph({ children: [text("c", { bold: true })] }),
                ),
            );
        });

        it("keeps a link for the blocks in it", () => {
            expect(html('<a href="https://example.com"><p>a</p></a>')).toBe(
                paragraphs(
                    new Paragraph({
                        children: [new ExternalHyperlink({ link: "https://example.com", children: [text("a", { style: "Hyperlink" })] })],
                    }),
                ),
            );
        });

        it("writes an element whose CSS makes it a block as a block, and a block whose CSS makes it inline as inline", () => {
            expect(html('<div>a<span style="display: block">b</span><p style="display: inline">c</p>d</div>')).toBe(
                paragraphs(paragraph("a"), paragraph("b"), paragraph("cd")),
            );
        });

        it("writes flex and grid containers as blocks", () => {
            expect(html('<span style="display: flex">a</span><span style="display: grid">b</span>')).toBe(
                paragraphs(paragraph("a"), paragraph("b")),
            );
        });

        it("writes the items of flex and grid containers as blocks", () => {
            const items = paragraphs(paragraph("Total"), paragraph("$5"));
            expect(html('<div style="display: flex"><span>Total</span><span>$5</span></div>')).toBe(items);
            expect(html('<div style="display: grid"><span>Total</span><span>$5</span></div>')).toBe(items);
            expect(html('<div style="display: flex">Total<span>$5</span></div>')).toBe(items);
        });

        it("keeps the link of a link that is a block, or an item of a flex container", () => {
            const linked = (name: string): Paragraph =>
                new Paragraph({
                    children: [
                        new ExternalHyperlink({ link: `https://example.com/${name}`, children: [text(name, { style: "Hyperlink" })] }),
                    ],
                });
            expect(html('<a href="https://example.com/a" style="display: block">a</a>')).toBe(paragraphs(linked("a")));
            expect(
                html('<nav style="display: flex"><a href="https://example.com/a">a</a> <a href="https://example.com/b">b</a></nav>'),
            ).toBe(paragraphs(linked("a"), linked("b")));
        });

        it("keeps the underline off a link that is a block and that its CSS takes it off", () => {
            const link = (display: string): string =>
                html(`<div><a href="https://example.com" style="display: ${display}; text-decoration: none">a</a></div>`);
            expect(link("block")).toBe(link("inline"));
        });

        it("keeps the tracked change of an <ins> or <del> that is a block", () => {
            const change = (display: string): string =>
                html(`<div><del datetime="2026-10-13T09:30:00Z" style="display: ${display}">a</del></div>`, {
                    trackChanges: { author: "Ada" },
                }).replace(/w:id="\d+"/g, "");
            expect(change("block")).toContain("<w:del ");
            expect(change("block")).toBe(change("inline"));
        });

        it("writes items with no text, and those of inline containers, in line with the text next to them", () => {
            expect(html('<div style="display: flex">a<i></i><input value="b"></div>')).toBe(paragraphs(paragraph("ab")));
            expect(html('<p>a <span style="display: inline-flex"><span>b</span></span> c</p>')).toBe(paragraphs(paragraph("a b c")));
        });

        it("writes an item next to an icon, picture or checkbox in line with it, such as its label", () => {
            const image = `<img src="data:image/png;base64,iVBORw0KGgo=" width="9" height="9">`;
            const svg = '<svg width="9" height="9"><title>Icon</title></svg>';
            for (const items of [
                '<input type="checkbox"><span>Task</span>',
                '<input type="radio"> <!-- no text --> <span>Task</span>',
                '<input type="checkbox"><input><span>Task</span>',
                `${image}<i></i><span>Label</span>`,
                `<span>${svg}</span><span>Label</span>`,
                '<svg width="9" height="9"><foreignObject><input value="Ada"></foreignObject></svg><span>Label</span>',
                `<a href="https://example.com">More</a>${svg}`,
            ]) {
                expect(html(`<div style="display: flex">${items}</div>`), items).toBe(html(`<div>${items}</div>`));
            }
        });

        it("writes the items of an inline container that is an item itself as blocks", () => {
            for (const display of ["inline-flex", "inline-grid"]) {
                expect(html(`<div style="display: flex"><span style="display: ${display}"><span>a</span><span>b</span></span></div>`)).toBe(
                    paragraphs(paragraph("a"), paragraph("b")),
                );
            }
        });

        it("writes an item after an input's value as a block, though a checkbox is before the input", () => {
            const inputs = '<input type="checkbox"><input value="Ada">';
            const written = html(`<div>${inputs}</div><div>Total</div>`);
            expect(html(`<div style="display: flex">${inputs}<span>Total</span></div>`)).toBe(written);
            expect(html(`<div style="display: flex"><span>${inputs}</span><span>Total</span></div>`)).toBe(written);
        });

        it("writes the items after a label, and those next to other inputs, as blocks", () => {
            expect(html('<div style="display: flex"><input type="checkbox"><span>Total</span><span>$5</span></div>')).toBe(
                html('<div><input type="checkbox"><span>Total</span></div><div>$5</div>'),
            );
            expect(html('<div style="display: flex"><span>Name</span><input value="Ada"></div>')).toBe(
                paragraphs(paragraph("Name"), paragraph("Ada")),
            );
        });

        it("writes the items of a container's child with display: contents as blocks", () => {
            expect(html('<div style="display: flex"><span style="display: contents">a<b>b</b></span></div>')).toBe(
                paragraphs(paragraph("a"), new Paragraph({ children: [text("b", { bold: true })] })),
            );
        });

        it("keeps a label in line with the checkbox next to it when either is in elements with display: contents", () => {
            const wrap = (content: string): string => `<span style="display: contents">${content}</span>`;
            const [checkbox, label] = ['<input type="checkbox">', "<span>a</span>"];
            const inline = html(`<div style="display: flex">${checkbox}${label}</div>`);
            expect(inline.match(/<w:p>/g)).toHaveLength(1);
            for (const content of [
                checkbox + wrap(label),
                checkbox + wrap(`<i></i>${wrap(label)}`),
                wrap(checkbox) + label,
                wrap(checkbox) + wrap(label),
            ]) {
                expect(html(`<div style="display: flex">${content}</div>`), content).toBe(inline);
            }
            // Not when there is text between them
            const blocks = html('<div style="display: flex"><span>a</span></div>');
            expect(html(`<div style="display: flex">${wrap("<span>a</span>")}</div>`)).toBe(blocks);
            expect(html(`<div style="display: flex">${checkbox}b${wrap(label)}</div>`).match(/<w:p>/g)).toHaveLength(2);
        });

        it("reads tables in each other in which everything has display: contents", () => {
            const tables = (count: number): string =>
                count === 0
                    ? "<span>a</span>"
                    : `<table><tbody><tr><td>${tables(count - 1)}</td></tr></tbody></table>`.replace(
                          /<(table|tbody|tr|td)>/g,
                          '<$1 style="display: contents">',
                      );
            const source = `<html style="display: flex"><body style="display: contents">${tables(4)}</body></html>`;
            expect(html(source).match(/<w:tbl>/g)).toHaveLength(4);
        });

        it("writes the content of an element with display: contents in the element it is in", () => {
            expect(html('<p>a<span style="display: contents; font-weight: bold">b</span></p>')).toBe(
                paragraphs(new Paragraph({ children: [text("a"), text("b", { bold: true })] })),
            );
        });

        it("writes nothing for an empty <div>, and nothing for HTML with no content", () => {
            expect(html("<div></div><div> </div>")).toBe("");
            expect(htmlToContent("")).toEqual([]);
            expect(htmlToContent("   \n ")).toEqual([]);
        });

        it("ends the line at a block with nothing to write, such as an empty <div>", () => {
            for (const block of [
                "<div></div>",
                "<div> <span></span> </div>",
                '<div style="clear: both"></div>',
                '<div style="visibility: hidden">c</div>',
                "<ul></ul>",
                "<table></table>",
            ]) {
                expect(html(`a${block}b`), block).toBe(paragraphs(paragraph("a"), paragraph("b")));
                expect(html(`<p>a</p>${block}<p>b</p>`), block).toBe(paragraphs(paragraph("a"), paragraph("b")));
            }
            expect(html("<i>a <div></div> b</i>")).toBe(html("<p><i>a</i></p><p><i>b</i></p>"));
        });

        it("keeps the line around a box with nothing to write that is beside the text, such as a float", () => {
            for (const style of ["float: right", "position: absolute", "position: fixed", "display: inline-block"]) {
                for (const box of [`<div style="${style}"></div>`, `<span style="${style}"><div></div></span>`]) {
                    expect(html(`a${box}b`), box).toBe(paragraphs(paragraph("ab")));
                }
            }
            expect(html("<button>a<div></div></button>b")).toBe(paragraphs(paragraph("ab")));
            expect(html('<q style="display: inline-block">a<div></div></q>b')).toBe(html("<q>a</q>b"));
            expect(html('<ruby>a<rt style="display: inline-block">b<div></div></rt></ruby>c')).toBe(html("<ruby>a<rt>b</rt></ruby>c"));
            expect(html('a<div style="position: relative"></div>b')).toBe(paragraphs(paragraph("a"), paragraph("b")));

            const image = '<img src="data:image/png;base64,iVBORw0KGgo=" width="9" height="9">';
            expect(html(`<div style="display: flex">${image}<div></div><label><div></div>Label</label></div>`)).toBe(
                html(`<div>${image}<label>Label</label></div>`),
            );
        });

        it("writes the bookmark of a block with nothing to write in the paragraph after it", () => {
            expect(html('<a href="#b">a</a><div id="b"></div>b')).toBe(html('<a href="#b">a</a><p id="b">b</p>'));
        });

        it("reads a whole document, as well as some of its body", () => {
            expect(html("<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'></head><body><p>a</p></body></html>")).toBe(
                paragraphs(new Paragraph({ children: [text("a", { language: { value: "en" } })] })),
            );
        });

        it("writes nothing for a body that is hidden", () => {
            expect(htmlToContent('<body style="display: none"><p>a</p></body>')).toEqual([]);
        });

        it("writes the body's CSS into its text", () => {
            expect(html('<body style="font-family: Arial; color: #333"><p>a</p></body>')).toBe(
                paragraphs(new Paragraph({ children: [text("a", { color: "333333", font: "Arial" })] })),
            );
        });

        it("writes <address> in italics, and <dt> and <dd> with <dd> indented", () => {
            expect(html("<address>a</address><dl><dt>b</dt><dd>c</dd></dl>")).toBe(
                paragraphs(
                    new Paragraph({ children: [text("a", { italics: true })] }),
                    paragraph("b"),
                    paragraph("c", { indent: { left: 720 } }),
                ),
            );
        });

        it("writes <details> with its <summary>, and <figure> with its <figcaption>", () => {
            expect(html("<details><summary>a</summary>b</details><figure>c<figcaption>d</figcaption></figure>")).toBe(
                paragraphs(paragraph("a"), paragraph("b"), paragraph("c"), paragraph("d")),
            );
        });

        it("writes a <select>'s selected option, or its first, and an input's value", () => {
            expect(
                html(
                    '<p><select><option>a</option><option selected>b</option></select> <select><optgroup><option>c</option></optgroup></select> <select></select><input value="d"> <input type="hidden" value="e"><input></p>',
                ),
            ).toBe(paragraphs(paragraph("b c d")));
        });
    });

    describe("paragraph formatting", () => {
        it.each([
            ["left", AlignmentType.LEFT],
            ["right", AlignmentType.RIGHT],
            ["center", AlignmentType.CENTER],
            ["justify", AlignmentType.JUSTIFIED],
            ["start", AlignmentType.START],
            ["end", AlignmentType.END],
            ["-webkit-center", AlignmentType.CENTER],
        ] as const)("writes text-align: %s", (align, alignment) => {
            expect(html(`<p style="text-align: ${align}">a</p>`)).toBe(paragraphs(paragraph("a", { alignment })));
        });

        it("writes the align attribute, and a parent's text-align, which paragraphs inherit", () => {
            expect(html('<p align="right">a</p><div style="text-align: center"><p>b</p></div>')).toBe(
                paragraphs(paragraph("a", { alignment: AlignmentType.RIGHT }), paragraph("b", { alignment: AlignmentType.CENTER })),
            );
        });

        it("writes margins and padding on the left and right as indents", () => {
            expect(html('<p style="margin-left: 1in; padding-left: 36pt; margin-right: 0.5in">a</p>')).toBe(
                paragraphs(paragraph("a", { indent: { left: 2160, right: 720 } })),
            );
        });

        it("leaves out a shorthand that isn't valid as a whole, as a browser does", () => {
            expect(
                html(`<p style="margin: 20px; margin: 0 10; background: #eee; background: -moz-linear-gradient(top, #fff, #000);
                    font: bold 12px Arial; font: 14px/1.5 inherit">a</p>`),
            ).toBe(
                paragraphs(
                    new Paragraph({
                        indent: { left: 300, right: 300 },
                        spacing: { before: 300, after: 300 },
                        shading: { type: ShadingType.CLEAR, color: "auto", fill: "EEEEEE" },
                        children: [text("a", { bold: true, font: "Arial", size: 18 })],
                    }),
                ),
            );
        });

        it("adds the indents of the blocks a paragraph is in", () => {
            expect(html('<div style="margin-left: 1in"><blockquote><p>a</p></blockquote></div>')).toBe(
                paragraphs(paragraph("a", { indent: { left: 2160, right: 720 } })),
            );
        });

        it("indents TinyMCE's paragraphs, which it indents with padding-left", () => {
            expect(html('<p style="padding-left: 40px;">a</p>')).toBe(paragraphs(paragraph("a", { indent: { left: 600 } })));
        });

        it("writes text-indent as the first line's indent, and a negative one as a hanging indent", () => {
            expect(html('<p style="text-indent: 2em">a</p><p style="text-indent: -18pt; margin-left: 36pt">b</p>')).toBe(
                paragraphs(paragraph("a", { indent: { firstLine: 480 } }), paragraph("b", { indent: { left: 720, hanging: 360 } })),
            );
        });

        it("writes margins and padding above and below as space before and after", () => {
            // The padding is under the margin of the paragraph above, so that is added to it
            expect(html('<p style="margin: 12pt 0 6pt">a</p><p style="padding-top: 10px">b</p>')).toBe(
                paragraphs(paragraph("a", { spacing: { before: 240, after: 120 } }), paragraph("b", { spacing: { before: 270 } })),
            );
        });

        it("leaves out negative space above and below", () => {
            expect(html('<p style="margin-top: -10px">a</p>')).toBe(paragraphs(paragraph("a")));
        });

        it("writes a margin of 0 as no space, rather than leaving the Word style's, for the block's own paragraphs", () => {
            expect(html('<p style="margin: 0">a</p><p style="margin-bottom: 0">b</p><h1 style="margin-top: 0">c</h1>')).toBe(
                paragraphs(
                    paragraph("a", { spacing: { before: 0, after: 0 } }),
                    paragraph("b", { spacing: { after: 0 } }),
                    paragraph("c", { heading: HeadingLevel.HEADING_1, spacing: { before: 0 } }),
                ),
            );
            expect(html('<div style="margin: 0">a<p>b</p></div><div style="margin: 0"><p>c</p></div>')).toBe(
                paragraphs(paragraph("a", { spacing: { before: 0 } }), paragraph("b"), paragraph("c")),
            );
            expect(html('<div style="margin: 10pt 0"><p style="margin: 0">a</p></div>')).toBe(
                paragraphs(paragraph("a", { spacing: { before: 200, after: 200 } })),
            );
            expect(html('<p style="margin: 0; padding-top: 6pt">a</p>')).toBe(
                paragraphs(paragraph("a", { spacing: { before: 120, after: 0 } })),
            );
        });

        it("writes a block's margins above its first paragraph and below its last", () => {
            expect(html('<div style="margin: 20pt 0"><p>a</p><p>b</p></div>')).toBe(
                paragraphs(paragraph("a", { spacing: { before: 400 } }), paragraph("b", { spacing: { after: 400 } })),
            );
        });

        it("joins a block's margins with those of the first and last blocks in it, as a browser does", () => {
            const spaced = (before: number, after: number): string => paragraphs(paragraph("a", { spacing: { before, after } }));
            expect(html('<div style="margin: 20pt 0"><p style="margin: 10pt 0">a</p><p style="margin: 10pt 0">b</p></div>')).toBe(
                paragraphs(
                    paragraph("a", { spacing: { before: 400, after: 200 } }),
                    paragraph("b", { spacing: { before: 200, after: 400 } }),
                ),
            );
            expect(html('<div style="margin: 5pt 0"><div><p style="margin: 10pt 0">a</p></div></div>')).toBe(spaced(200, 200));
            expect(html('<div style="margin: 5pt 0"><div style="display: contents"><p style="margin: 10pt 0">a</p></div></div>')).toBe(
                spaced(200, 200),
            );
            // The paragraph's padding is inside its margin
            expect(html('<div style="margin: 20pt 0"><p style="margin: 10pt 0; padding: 5pt 0">a</p></div>')).toBe(spaced(500, 500));
        });

        it("joins the margins of a list, its items and their paragraphs", () => {
            const list = (margins: string): string =>
                html(`<style>${margins}</style><ul><li><p>a</p></li><li><p>b</p></li></ul>`).replace(/<w:numId [^>]*>/g, "");
            expect(list("ul, li, p { margin: 12pt 0 }")).toBe(list("p { margin: 12pt 0 }"));
        });

        it.each([
            ["padding", "padding: 1pt 0", 620, 620],
            ["padding on one side", "padding-top: 1pt", 620, 400],
            ["a flow root", "display: flow-root", 600, 600],
            ["a flex container", "display: flex", 600, 600],
            ["a block that scrolls", "overflow: hidden", 600, 600],
            ["a block that scrolls one way", "overflow: hidden auto", 600, 600],
            ["a block that scrolls down", "overflow-y: auto", 600, 600],
            ["columns", "columns: 2", 600, 600],
            ["columns of a width", "column-width: 100pt", 600, 600],
            ["no columns", "column-count: auto", 400, 400],
            ["a floating block", "float: left", 600, 600],
            ["a positioned block", "position: absolute", 600, 600],
            ["a transparent border", "border: 1px solid transparent", 600, 600],
            ["a border's colour without a border", "border-color: transparent", 400, 400],
            ["a transparent border without a width", "border: 0 solid transparent", 400, 400],
            ["a height, which the last margin is in", "height: 100pt", 400, 600],
            ["a minimum height", "min-height: 100pt", 400, 600],
            ["a height of 0", "height: 0", 400, 400],
            ["a height that depends on what is in it", "height: auto", 400, 400],
            ["no minimum height", "min-height: 0", 400, 400],
            ["a block that doesn't scroll", "overflow: visible", 400, 400],
            ["a block that is clipped", "overflow: clip", 400, 400],
        ])("adds the margins of a block and the one in it only when they don't touch: %s", (_, css, before, after) => {
            expect(html(`<div style="margin: 20pt 0; ${css}"><p style="margin: 10pt 0">a</p></div>`)).toBe(
                paragraphs(paragraph("a", { spacing: { before, after } })),
            );
        });

        it.each([
            ["a border", '<div style="border: 1px solid"><p style="margin: 10pt 0">a</p></div>'],
            ["a <fieldset>", '<fieldset><p style="margin: 10pt 0">a</p></fieldset>'],
            ["a <fieldset> with a display", '<fieldset style="display: block"><p style="margin: 10pt 0">a</p></fieldset>'],
            ["an inline block", '<span style="display: inline-block"><p style="margin: 10pt 0">a</p></span>'],
            ["a floating paragraph", '<p style="float: left; margin: 10pt 0">a</p>'],
            ["a positioned paragraph", '<p style="position: absolute; margin: 10pt 0">a</p>'],
        ])("keeps a margin apart from that of a block further out: %s", (_, content) => {
            expect(html(`<div style="margin: 20pt 0">${content}</div>`)).toContain('<w:spacing w:after="600" w:before="600"/>');
        });

        it.each([
            ["padding on both", "padding-bottom: 10pt", "padding-top: 10pt", 200, 400],
            ["a margin and padding", "margin-bottom: 20pt", "padding-top: 20pt", 400, 800],
            ["padding and a margin", "padding-bottom: 20pt", "margin-top: 20pt", 400, 800],
            ["margins, and padding on both", "margin-bottom: 20pt; padding-bottom: 5pt", "margin-top: 10pt; padding-top: 5pt", 500, 600],
            ["padding next to the smaller margin", "margin-bottom: 20pt", "margin-top: 10pt; padding-top: 5pt", 400, 500],
            ["a margin and that of a floating block", "margin-bottom: 10pt", "float: left; margin-top: 10pt", 200, 400],
        ])(
            "adds what is between the margins of two paragraphs, as Word shows only the larger space: %s",
            (_, first, second, after, before) => {
                expect(html(`<p style="${first}">a</p><p style="${second}">b</p>`)).toBe(
                    paragraphs(paragraph("a", { spacing: { after } }), paragraph("b", { spacing: { before } })),
                );
            },
        );

        it.each([
            ["margins only", "margin-bottom: 20pt", "margin-top: 10pt", 400, 200],
            ["padding next to the larger margin", "margin-bottom: 10pt", "margin-top: 20pt; padding-top: 5pt", 200, 500],
            ["no space after the first", "margin-bottom: 0", "padding-top: 10pt", 0, 200],
        ])("leaves the space of two paragraphs as it is when the larger is what a browser shows: %s", (_, first, second, after, before) => {
            expect(html(`<p style="${first}">a</p><p style="${second}">b</p>`)).toBe(
                paragraphs(paragraph("a", { spacing: { after } }), paragraph("b", { spacing: { before } })),
            );
        });

        it("leaves padding as it is next to a paragraph with the space of its Word style", () => {
            expect(html('<p>a</p><p style="padding: 10pt 0">b</p><p>c</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b", { spacing: { before: 200, after: 200 } }), paragraph("c")),
            );
        });

        it("adds the padding of the blocks that two paragraphs are in, and the margins that it keeps apart", () => {
            expect(
                html('<p style="margin-bottom: 6pt">a</p><section style="padding-top: 18pt"><p style="margin-top: 15pt">b</p></section>'),
            ).toBe(paragraphs(paragraph("a", { spacing: { after: 120 } }), paragraph("b", { spacing: { before: 780 } })));
            expect(
                html('<div style="padding-bottom: 6pt"><p style="margin-bottom: 12pt">a</p></div><p style="margin-top: 24pt">b</p>'),
            ).toBe(paragraphs(paragraph("a", { spacing: { after: 360 } }), paragraph("b", { spacing: { before: 840 } })));
            expect(
                html('<p style="margin-bottom: 12pt">a</p><div style="display: flow-root"><p style="margin-top: 12pt">b</p></div>'),
            ).toBe(paragraphs(paragraph("a", { spacing: { after: 240 } }), paragraph("b", { spacing: { before: 480 } })));
        });

        it.each([
            ["floats", '<p style="float: left; margin-bottom: 10pt">a</p>'],
            ["is positioned", '<p style="position: absolute; margin-bottom: 10pt">a</p>'],
            ["floats, with a block in it", '<div style="float: right"><p style="margin-bottom: 10pt">a</p></div>'],
            ["floats and isn't a block", '<span style="float: left"><p style="margin-bottom: 10pt">a</p></span>'],
        ])("adds nothing after a block that %s, which the paragraph after it isn't below in a browser", (_, first) => {
            expect(html(`${first}<p style="margin-top: 10pt">b</p>`)).toBe(
                paragraphs(paragraph("a", { spacing: { after: 200 } }), paragraph("b", { spacing: { before: 200 } })),
            );
        });

        it.each(["float: left", "position: absolute"])("adds nothing after an <hr> with %s", (css) => {
            expect(html(`<hr style="${css}; margin: 10pt 0"><p style="margin-top: 5pt; padding-top: 10pt">b</p>`)).toBe(
                paragraphs(
                    new Paragraph({
                        thematicBreak: true,
                        spacing: { before: 200, after: 200, line: 20, lineRule: LineRuleType.EXACT },
                    }),
                    paragraph("b", { spacing: { before: 300 } }),
                ),
            );
        });

        it.each([
            ["overflow", "hidden"],
            ["columns", "2"],
        ])("keeps margins apart in a block that inherits its %s", (property, value) => {
            const inherits = `<div style="${property}: inherit; margin: 20pt 0"><p style="margin: 10pt 0">a</p></div>`;
            expect(html(`<div style="${property}: ${value}">${inherits}</div>`)).toBe(
                paragraphs(paragraph("a", { spacing: { before: 600, after: 600 } })),
            );
            expect(html(`<div>${inherits}</div>`)).toBe(paragraphs(paragraph("a", { spacing: { before: 400, after: 400 } })));
        });

        it("writes a multiple of line-height as Word's line spacing, of a browser's normal line height of 1.2", () => {
            expect(html('<p style="line-height: 1.5">a</p><p style="line-height: 1.38">b</p><p style="line-height: 1.2">c</p>')).toBe(
                paragraphs(
                    paragraph("a", { spacing: { line: 300, lineRule: LineRuleType.AUTO } }),
                    paragraph("b", { spacing: { line: 276, lineRule: LineRuleType.AUTO } }),
                    paragraph("c", { spacing: { line: 240, lineRule: LineRuleType.AUTO } }),
                ),
            );
        });

        it("writes a calc() of line-height that comes to a number as a multiple, as Tailwind's text sizes have", () => {
            const css = ".text-sm { font-size: 0.875rem; line-height: var(--leading, calc(1.25 / 0.875)) }";
            expect(html(`<style>${css}</style><p class="text-sm">a</p>`)).toBe(
                html(`<p style="font-size: 0.875rem; line-height: ${1.25 / 0.875}">a</p>`),
            );
            expect(html('<p style="line-height: calc(3 / 2)">a</p>')).toBe(html('<p style="line-height: 1.5">a</p>'));
            expect(html('<p style="line-height: calc(3 / 2)">a</p>')).not.toBe(html("<p>a</p>"));
        });

        it("writes a length of line-height as at least that line height", () => {
            expect(html('<p style="line-height: 24px">a</p><p style="line-height: normal">c</p>')).toBe(
                paragraphs(paragraph("a", { spacing: { line: 360, lineRule: LineRuleType.AT_LEAST } }), paragraph("c")),
            );
        });

        it("writes a percentage of line-height as Word's lines, as Word writes its line spacing in HTML", () => {
            expect(html('<p style="line-height: 107%">a</p><p style="line-height: 150%">b</p>')).toBe(
                paragraphs(
                    paragraph("a", { spacing: { line: 257, lineRule: LineRuleType.AUTO } }),
                    paragraph("b", { spacing: { line: 360, lineRule: LineRuleType.AUTO } }),
                ),
            );
        });

        it("writes a block's background as the shading of its paragraphs", () => {
            const shading = { type: ShadingType.CLEAR, fill: "EEEEEE", color: "auto" } as const;
            expect(html('<div style="background-color: #eee"><p>a</p><p>b</p></div>')).toBe(
                paragraphs(paragraph("a", { shading }), paragraph("b", { shading })),
            );
        });

        it("writes a block's borders on its paragraphs, which Word draws around them all, with its padding inside them", () => {
            const side = { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC", space: 6 };
            expect(html('<div style="border: 1px solid #ccc; padding: 6pt"><p>a</p><p>b</p></div>')).toBe(
                paragraphs(
                    paragraph("a", { border: { top: side, right: side, bottom: side, left: side } }),
                    paragraph("b", { border: { top: side, right: side, bottom: side, left: side } }),
                ),
            );
        });

        it("writes the borders of Word's paragraphs, which its HTML gives a <div> around them, in windowtext", () => {
            const side = (space: number) => ({ style: BorderStyle.SINGLE, size: 8, color: "000000", space });
            expect(
                html(
                    `<div style='border:none;border-bottom:solid windowtext 1.0pt;padding:0in 0in 1.0pt 0in'><p class=MsoNormal style='border:none;padding:0in'>a</p></div>`,
                ),
            ).toBe(paragraphs(paragraph("a", { border: { bottom: side(1) } })));
            expect(
                html(
                    `<div style='border:solid windowtext 1.0pt;padding:1.0pt 4.0pt 1.0pt 4.0pt'><p class=MsoNormal style='border:none;padding:0in'>a</p></div>`,
                ),
            ).toBe(paragraphs(paragraph("a", { border: { top: side(1), right: side(4), bottom: side(1), left: side(4) } })));
        });

        it("writes a blockquote's left border, as many editors' style sheets give it", () => {
            expect(
                html('<blockquote style="border-left: 4px solid #ddd; padding-left: 1em; margin-left: 0; margin-right: 0">a</blockquote>'),
            ).toBe(paragraphs(paragraph("a", { border: { left: { style: BorderStyle.SINGLE, size: 24, color: "DDDDDD", space: 12 } } })));
        });

        it("writes the borders of border-inline and border-block, and their longhands", () => {
            const side = { style: BorderStyle.SINGLE, size: 6, color: "FF0000", space: 0 };
            expect(html('<p style="border-inline: 1px solid red">a</p><p style="border-block: 1px solid red">b</p>')).toBe(
                paragraphs(
                    paragraph("a", { border: { left: side, right: side } }),
                    paragraph("b", { border: { top: side, bottom: side } }),
                ),
            );
            expect(html('<p style="border-inline-start: 1px solid; border-inline-start-color: red">a</p>')).toBe(
                paragraphs(paragraph("a", { border: { left: side } })),
            );
        });

        it("keeps the value of a var() apart from what is next to it, such as minified CSS's, which has no space there", () => {
            const inParagraph = (style: string): string => html(`<p style="--gap: 1em; --note: #eef3fb; --n: 2; ${style}">a</p>`);
            expect(inParagraph("margin:var(--gap)0")).toBe(paragraphs(paragraph("a", { spacing: { before: 240, after: 240 } })));
            expect(inParagraph("background:var(--note)url(a.png)")).toBe(
                paragraphs(paragraph("a", { shading: { type: ShadingType.CLEAR, color: "auto", fill: "EEF3FB" } })),
            );
            // Neither is a length, as `2 px` and the function `-var()` aren't
            expect(inParagraph("margin-left:var(--n)px")).toBe(paragraphs(paragraph("a")));
            expect(inParagraph("margin-left:-var(--gap)")).toBe(paragraphs(paragraph("a")));
            // A calc() needs a space on both sides of its + too
            expect(inParagraph("margin-left:calc(1em +var(--gap))")).toBe(paragraphs(paragraph("a")));
            expect(inParagraph("margin-left:calc(1em + var(--gap))")).toBe(paragraphs(paragraph("a", { indent: { left: 480 } })));
            // A custom property can have one without them, so it has no fallback, but what uses it isn't valid
            expect(inParagraph("--sum:1em +var(--gap);margin-left:var(--sum,20px)")).toBe(paragraphs(paragraph("a")));
            expect(inParagraph("--sum:var(--gap)+;margin-left:calc(var(--sum,20px) 1em)")).toBe(paragraphs(paragraph("a")));
        });

        it("leaves out a logical border's longhand that is empty once its var() is replaced", () => {
            expect(html('<p style="border-inline: 1px solid red; border-inline-style: var(--missing,)">a</p>')).toBe(
                html('<p style="border-inline: 1px solid red">a</p>'),
            );
        });

        it("writes a border whose width is in ems or rems, such as a blockquote's in GitHub's style sheet", () => {
            const css =
                "blockquote { margin: 0; border-left: .25em solid #ddd } .large { font-size: 24pt } .rem { border-left: .375rem solid #ddd }";
            const quotes = '<blockquote>a</blockquote><blockquote class="large">b</blockquote><blockquote class="large rem">c</blockquote>';
            const left = { style: BorderStyle.SINGLE, color: "DDDDDD", space: 0 };
            const spacing = { before: 0, after: 0 };
            expect(html(`<style>${css}</style>${quotes}`)).toBe(
                paragraphs(
                    paragraph("a", { border: { left: { ...left, size: 24 } }, spacing }),
                    new Paragraph({ border: { left: { ...left, size: 48 } }, spacing, children: [text("b", { size: 48 })] }),
                    new Paragraph({ border: { left: { ...left, size: 36 } }, spacing, children: [text("c", { size: 48 })] }),
                ),
            );
        });

        it("works out a min(), max() or clamp() of different units from the paragraph's font size", () => {
            const same = (style: string, points: string): void => {
                const inParagraph = (value: string): string => html(`<p style="font-size: 10pt; ${value}">a</p>`);
                expect(inParagraph(style), style).toBe(inParagraph(points));
                expect(inParagraph(style), style).not.toBe(inParagraph(""));
            };
            same("margin-left: max(1em, 12pt)", "margin-left: 12pt");
            same("padding: min(2em, 30pt) clamp(5pt, 3em, 2rem)", "padding: 20pt 24pt");
            same("text-indent: calc(2em + 4pt)", "text-indent: 24pt");
            same("line-height: max(150%, 12pt)", "line-height: 15pt");
            same("border-left: max(1pt, 0.3em) solid red", "border-left: 3pt solid red");
        });

        it("reads minified CSS, which has no space where CSS needs none", () => {
            const css = `margin:0-15px 1em;font:700 12px/1.5"Open Sans",serif;border-left:2px solid#ccc;background:url(a.png)#eee`;
            expect(html(`<p style='${css}'>a</p>`)).toBe(
                paragraphs(
                    new Paragraph({
                        spacing: { before: 0, after: 180, line: 300, lineRule: LineRuleType.AUTO },
                        indent: { left: -225, right: -225 },
                        border: { left: { style: BorderStyle.SINGLE, size: 12, color: "CCCCCC", space: 0 } },
                        shading: { type: ShadingType.CLEAR, color: "auto", fill: "EEEEEE" },
                        children: [text("a", { bold: true, font: "Open Sans", size: 18 })],
                    }),
                ),
            );
        });

        it("takes a border's negative calc() width as zero, and leaves out a border with a negative width", () => {
            const red = { style: BorderStyle.SINGLE, size: 12, color: "FF0000", space: 0 };
            const quote = (width: string): string => html(`<p style="border-left: 2px solid red; border-left: ${width} solid blue">a</p>`);
            expect(quote("calc(1px - 2px)")).toBe(paragraphs(paragraph("a")));
            expect(quote("calc(1em - 2em)")).toBe(paragraphs(paragraph("a")));
            expect(quote("-1em")).toBe(paragraphs(paragraph("a", { border: { left: red } })));
        });

        it.each([
            ["dotted", BorderStyle.DOTTED],
            ["dashed", BorderStyle.DASHED],
            ["double", BorderStyle.DOUBLE],
            ["groove", BorderStyle.THREE_D_ENGRAVE],
            ["ridge", BorderStyle.THREE_D_EMBOSS],
            ["inset", BorderStyle.INSET],
            ["outset", BorderStyle.OUTSET],
        ] as const)("writes a %s border", (css, style) => {
            expect(html(`<p style="border-bottom: 3pt ${css} blue">a</p>`)).toBe(
                paragraphs(paragraph("a", { border: { bottom: { style, size: 24, color: "0000FF", space: 0 } } })),
            );
        });

        it("writes border widths of thin, medium and thick, and leaves out borders of none and of no width", () => {
            expect(
                html('<p style="border-top: thin solid; border-bottom: thick solid red; border-left: none; border-right: 0 solid">a</p>'),
            ).toBe(
                paragraphs(
                    paragraph("a", {
                        border: {
                            top: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 0 },
                            bottom: { style: BorderStyle.SINGLE, size: 30, color: "FF0000", space: 0 },
                        },
                    }),
                ),
            );
        });

        it("writes a border in the text's colour when it has none", () => {
            expect(html('<p style="color: #00f; border-top: 1px solid">a</p>')).toBe(
                paragraphs(
                    new Paragraph({
                        border: { top: { style: BorderStyle.SINGLE, size: 6, color: "0000FF", space: 0 } },
                        children: [text("a", { color: "0000FF" })],
                    }),
                ),
            );
        });

        it("writes a right-to-left block as a bidirectional paragraph", () => {
            expect(html('<p dir="RTL">a</p><div style="direction: rtl"><p>b</p></div>')).toBe(
                paragraphs(
                    new Paragraph({ bidirectional: true, children: [text("a", { rightToLeft: true })] }),
                    new Paragraph({ bidirectional: true, children: [text("b", { rightToLeft: true })] }),
                ),
            );
        });

        it("writes a block with dir=auto in the direction of its first letter", () => {
            const rightToLeft = (value: string): Paragraph =>
                new Paragraph({ bidirectional: true, children: [text(value, { rightToLeft: true })] });
            expect(html('<p dir="auto">1. שלום a</p><p dir="AUTO">مرحبا</p><p dir="auto">a שלום</p><p dir="auto">123</p>')).toBe(
                paragraphs(rightToLeft("1. שלום a"), rightToLeft("مرحبا"), paragraph("a שלום"), paragraph("123")),
            );
            expect(html('<div dir="rtl"><p dir="auto">a</p></div>')).toBe(paragraphs(paragraph("a")));
            // A Roman numeral is written from left to right, and an Arabic letter mark is from right to left
            expect(html('<p dir="auto">Ⅰ. שלום</p>')).not.toContain("<w:bidi/>");
            expect(html('<p dir="auto">\u061C1 a</p>')).toContain("<w:bidi/>");
        });

        it("reads a dir with white space around it as no dir, as a browser does", () => {
            expect(html('<div dir="rtl"><p dir=" auto ">a</p></div>')).toContain("<w:bidi/>");
            expect(html('<p>a <bdi dir="ltr">שלום</bdi></p>')).not.toContain("<w:rtl/>");
        });

        it("finds the direction of dir=auto without the text of <bdi>s, <script>s and elements with a dir of their own", () => {
            expect(html('<p dir="auto"><script>a</script><bdi>b</bdi><span dir="ltr">c</span><b>ש</b></p>')).toMatch(
                /^<w:p><w:pPr><w:bidi\/>/,
            );
        });

        it("writes a <bdi> in the direction of its first letter", () => {
            expect(html("<p>a <bdi>שלום</bdi></p>")).toBe(
                paragraphs(new Paragraph({ children: [text("a "), text("שלום", { rightToLeft: true })] })),
            );
        });

        // Word reads the left and right of a right-to-left paragraph's indent as its start, on the right, and its end
        it.each([
            ["padding-right: 40px", { left: 600 }],
            ["margin-right: 40px", { left: 600 }],
            ["padding-left: 40px", { right: 600 }],
            ["margin-right: 40px; margin-left: 20px", { left: 600, right: 300 }],
            ["margin-inline-start: 40px", { left: 600 }],
            ["padding-inline: 40px 20px", { left: 600, right: 300 }],
            ["padding-right: 40px; padding-inline-start: 20px", { left: 300 }],
            ["padding-inline-start: 20px; padding-right: 40px", { left: 600 }],
            ["margin-right: 40px; text-indent: -20px", { left: 600, hanging: 300 }],
            ["margin-right: 40px; text-indent: 20px", { left: 600, firstLine: 300 }],
        ] as const)("indents a right-to-left block with %s from its start and end", (css, indent) => {
            expect(html(`<p dir="rtl" style="${css}">a</p>`)).toBe(
                paragraphs(new Paragraph({ bidirectional: true, indent, children: [text("a", { rightToLeft: true })] })),
            );
        });

        it("indents a block on the side of the page that the blocks it is in are indented on, whatever its direction", () => {
            expect(html('<div dir="rtl" style="padding-right: 40px"><p>a</p><p dir="ltr">b</p></div>')).toBe(
                paragraphs(
                    new Paragraph({ bidirectional: true, indent: { left: 600 }, children: [text("a", { rightToLeft: true })] }),
                    paragraph("b", { indent: { right: 600 } }),
                ),
            );
            expect(html('<div style="margin-left: 40px"><p dir="rtl">a</p><p>b</p></div>')).toBe(
                paragraphs(
                    new Paragraph({ bidirectional: true, indent: { right: 600 }, children: [text("a", { rightToLeft: true })] }),
                    paragraph("b", { indent: { left: 600 } }),
                ),
            );
        });

        it("indents a right-to-left <dd>, and Quill's right-to-left paragraphs, from the right", () => {
            expect(html('<dl dir="rtl"><dd>a</dd></dl><p class="ql-direction-rtl ql-indent-1">b</p>')).toBe(
                paragraphs(
                    new Paragraph({ bidirectional: true, indent: { left: 720 }, children: [text("a", { rightToLeft: true })] }),
                    new Paragraph({ bidirectional: true, indent: { left: 720 }, children: [text("b", { rightToLeft: true })] }),
                ),
            );
        });

        it("writes the border at the start of a right-to-left block on its right, with its padding inside it", () => {
            const border = { right: { style: BorderStyle.SINGLE, size: 24, color: "DDDDDD", space: 12 } };
            expect(html('<p dir="rtl" style="border-inline-start: 4px solid #ddd; padding-inline-start: 1em">a</p>')).toBe(
                paragraphs(new Paragraph({ bidirectional: true, border, children: [text("a", { rightToLeft: true })] })),
            );
        });

        it("keeps a block's paragraphs together with break-inside: avoid, leaving its tables as they are", () => {
            expect(html('<div style="break-inside: avoid"><table><tr><td>a</td></tr></table><p>b</p></div>')).toMatch(
                /<\/w:tbl><w:p><w:pPr><w:keepLines\/><\/w:pPr><w:r><w:t xml:space="preserve">b<\/w:t>/,
            );
        });

        it("keeps a block's paragraphs together with break-inside: avoid", () => {
            expect(html('<div style="break-inside: avoid"><p>a</p><p>b</p></div><p style="page-break-inside: avoid">c</p>')).toBe(
                paragraphs(
                    paragraph("a", { keepLines: true, keepNext: true }),
                    paragraph("b", { keepLines: true }),
                    paragraph("c", { keepLines: true }),
                ),
            );
        });
    });

    describe("blockquotes and rules", () => {
        it("indents a blockquote on both sides, and one in another more", () => {
            expect(html("<blockquote>a<blockquote>b</blockquote></blockquote>")).toBe(
                paragraphs(paragraph("a", { indent: { left: 720, right: 720 } }), paragraph("b", { indent: { left: 1440, right: 1440 } })),
            );
        });

        it("writes <hr> as Word's line across the page", () => {
            expect(html("<p>a</p><hr><p>b</p>")).toBe(paragraphs(paragraph("a"), new Paragraph({ thematicBreak: true }), paragraph("b")));
        });

        it("writes an <hr> with a border, or a background, as a line of its colour and thickness", () => {
            expect(
                html('<hr style="border: 0; border-top: 2px solid #f00"><hr style="border: none; height: 3pt; background-color: #00f">'),
            ).toBe(
                paragraphs(
                    new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: "FF0000", space: 0 } } }),
                    new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: "0000FF", space: 0 } } }),
                ),
            );
        });

        it("writes an <hr> with a background and no height a line of three-quarters of a point", () => {
            expect(html('<hr style="border: none; background: #0f0">')).toBe(
                paragraphs(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "00FF00", space: 0 } } })),
            );
        });

        it.each([
            ["both margins", "margin: 20pt 0", { before: 400, after: 400, line: 20, lineRule: LineRuleType.EXACT }],
            ["only a margin above it", "margin-top: 20pt", { before: 400, line: 20, lineRule: LineRuleType.EXACT }],
            ["only a margin below it", "margin-bottom: 20pt", { after: 400 }],
            ["margins of 0", "margin: 0 auto", { line: 20, lineRule: LineRuleType.EXACT }],
            ["a negative margin", "margin: -20pt 0 20pt", { after: 400, line: 20, lineRule: LineRuleType.EXACT }],
        ])(
            "writes the margins of an <hr> above and below its line, without the height of an empty line above it: %s",
            (_, css, spacing) => {
                expect(html(`<p>a</p><hr style="${css}"><p>b</p>`)).toBe(
                    paragraphs(paragraph("a"), new Paragraph({ thematicBreak: true, spacing }), paragraph("b")),
                );
            },
        );

        it("joins the margins of an <hr> with those of the block it is the first or last in", () => {
            const rule = (before: number, after: number): string =>
                paragraphs(new Paragraph({ thematicBreak: true, spacing: { before, after, line: 20, lineRule: LineRuleType.EXACT } }));
            expect(html('<div style="margin: 10pt 0 30pt"><hr style="margin: 20pt 0"></div>')).toBe(rule(400, 600));
            expect(html('<div style="margin: 10pt 0; padding: 5pt 0"><hr style="margin: 20pt 0"></div>')).toBe(rule(700, 700));
        });
    });

    describe("page breaks", () => {
        it("puts a page break before a block with page-break-before or break-before", () => {
            expect(html('<p>a</p><p style="page-break-before: always">b</p><p style="break-before: page">c</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true }), paragraph("c", { pageBreakBefore: true })),
            );
        });

        it("puts a page break after a block with page-break-after in the paragraph after it", () => {
            expect(html('<p style="page-break-after: always">a</p><p>b</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })),
            );
        });

        it("leaves out a page break after the last block, which would start an empty page", () => {
            expect(html('<p>a</p><p style="page-break-after: always">b</p>')).toBe(paragraphs(paragraph("a"), paragraph("b")));
        });

        it("writes a break in a <div> in a <div>", () => {
            expect(html('<p>a</p><div><div><div style="page-break-before: always"><p>b</p></div></div></div>')).toBe(
                paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })),
            );
        });

        it("writes TinyMCE's <!-- pagebreak --> as a page break", () => {
            expect(html("<p>a</p><!-- pagebreak --><p>b</p>")).toBe(paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })));
        });

        it("writes CKEditor's page break, which has nothing to show", () => {
            expect(
                html(
                    '<p>a</p><div class="page-break" style="page-break-after:always;"><span style="display:none;">&nbsp;</span></div><p>b</p>',
                ),
            ).toBe(paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })));
        });

        it("writes Word's page break, a <br> that breaks the page", () => {
            expect(html("<p>a</p><p><br clear=all style='page-break-before:always'></p><p>b</p>")).toBe(
                paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })),
            );
        });

        it("writes the page breaks of an <hr>, also of one that visibility hides", () => {
            const rule = new Paragraph({ thematicBreak: true });
            expect(html('<p>a</p><hr style="page-break-after: always"><p>b</p>')).toBe(
                paragraphs(paragraph("a"), rule, paragraph("b", { pageBreakBefore: true })),
            );
            expect(html('<p>a</p><hr style="page-break-before: always"><p>b</p>')).toBe(
                paragraphs(paragraph("a"), new Paragraph({ thematicBreak: true, pageBreakBefore: true }), paragraph("b")),
            );
            expect(html('<p>a</p><hr style="page-break-after: always; visibility: hidden"><p>b</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })),
            );
            expect(html('<p>a</p><hr style="page-break-after: always; display: none"><p>b</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b")),
            );
        });

        it("writes one page break for breaks after a block and before the next", () => {
            expect(html('<p style="break-after: page">a</p><p style="break-before: page">b</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })),
            );
        });

        it("writes a column break at the start of the paragraph after it", () => {
            expect(html('<p style="break-after: column">a</p><p>b</p>')).toBe(
                paragraphs(paragraph("a"), new Paragraph({ children: [new ColumnBreak(), text("b")] })),
            );
        });

        it("writes a page break rather than a column break where both are", () => {
            expect(html('<p style="break-after: page">a</p><p style="break-before: column">b</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b", { pageBreakBefore: true })),
            );
        });

        it("leaves out break-before: avoid and auto", () => {
            expect(html('<p style="break-before: avoid">a</p><p style="break-after: auto">b</p>')).toBe(
                paragraphs(paragraph("a"), paragraph("b")),
            );
        });
    });

    describe("style sheets", () => {
        it("uses the HTML's <style> elements, in its head and its body", () => {
            expect(
                html(
                    "<html><head><style>p { color: red }</style></head><body><style>.b { font-weight: bold }</style><p class='b'>a</p></body></html>",
                ),
            ).toBe(paragraphs(new Paragraph({ children: [text("a", { bold: true, color: "FF0000" })] })));
        });

        it("uses the stylesheet option after the HTML's own", () => {
            expect(html("<style>p { color: red }</style><p>a</p>", { stylesheet: "p { color: blue }" })).toBe(
                paragraphs(new Paragraph({ children: [text("a", { color: "0000FF" })] })),
            );
        });

        it("gives the most specific selector's value, and the last of the most specific", () => {
            const css = "#x { color: #111 } p.a { color: #222 } .a { color: #333 } p { color: #444 } p { color: #555 }";
            expect(html(`<style>${css}</style><p id="x" class="a">a</p><p class="a">b</p><p>c</p>`)).toBe(
                paragraphs(
                    new Paragraph({ children: [text("a", { color: "111111" })] }),
                    new Paragraph({ children: [text("b", { color: "222222" })] }),
                    new Paragraph({ children: [text("c", { color: "555555" })] }),
                ),
            );
        });

        it("reads the rules nested in a rule, and the rule's declarations before and after them", () => {
            const css =
                ".a { color: red; b { color: blue } font-style: italic; &.x { @media print { color: green } @media screen { color: gray } } }";
            expect(html(`<style>${css}</style><p class="a">a <b>b</b></p><p class="a x">c</p>`)).toBe(
                paragraphs(
                    new Paragraph({
                        children: [
                            text("a ", { italics: true, color: "FF0000" }),
                            text("b", { bold: true, italics: true, color: "0000FF" }),
                        ],
                    }),
                    new Paragraph({ children: [text("c", { italics: true, color: "008000" })] }),
                ),
            );
        });

        it("gives the style attribute's value over a style sheet's, and a style sheet's over a presentational attribute's", () => {
            expect(html('<style>p { text-align: left; color: red }</style><p align="right" style="color: blue">a</p>')).toBe(
                paragraphs(new Paragraph({ alignment: AlignmentType.LEFT, children: [text("a", { color: "0000FF" })] })),
            );
        });

        it("matches combinators and pseudo-classes", () => {
            const css =
                "div > p { color: red } p + p { font-weight: bold } li:first-child { font-style: italic } p:not(.x) span { color: green }";
            expect(html(`<style>${css}</style><div><p>a</p><p>b <span>c</span></p></div>`)).toBe(
                paragraphs(
                    new Paragraph({ children: [text("a", { color: "FF0000" })] }),
                    new Paragraph({ children: [text("b ", { bold: true, color: "FF0000" }), text("c", { bold: true, color: "008000" })] }),
                ),
            );
        });

        it("leaves out rules of selectors it can't match, and keeps those of other selectors of the rule", () => {
            expect(html("<style>p::before, p:hover, p:unknown(x), p, p > > a { color: red }</style><p>a</p>")).toBe(
                paragraphs(new Paragraph({ children: [text("a", { color: "FF0000" })] })),
            );
        });

        it.each([
            "<style>@media not screen { .receipt { display: block } }</style>",
            "<style>@media not screen and (color) { .receipt { display: block } }</style>",
            '<style media="not screen">.receipt { display: block }</style>',
            '<style media="not screen and (color)">.receipt { display: block }</style>',
            "<style>@media not /* comment */ screen { .receipt { display: block } }</style>",
            '<style media="not /* comment */ screen">.receipt { display: block }</style>',
            '<style media="not/**/screen">.receipt { display: block }</style>',
        ])("keeps print content revealed by %s", (printStyle) => {
            const source = `<style>.receipt { display: none }</style>${printStyle}<p>Invoice</p><p class="receipt">Total: 42</p>`;
            expect(html(source)).toBe(paragraphs(paragraph("Invoice"), paragraph("Total: 42")));
        });

        it.each(["not\u00a0screen", "not\u2003screen", "not\vscreen", "not /* comment */ print", "no/**/t screen", "not sc/**/reen"])(
            "does not reveal print content under a non-matching media query %j",
            (query) => {
                const source = `<style>.receipt { display: none }</style><style media="${query}">.receipt { display: block }</style>
                <p>Invoice</p><p class="receipt">Total: 42</p>`;
                expect(html(source)).toBe(paragraphs(paragraph("Invoice")));
            },
        );

        it("uses @media print and @media all, and @supports and @layer, but not @media screen", () => {
            const css =
                "@media screen { p { color: red } } @media print { p { font-weight: bold } } @media all { p { font-style: italic } } @supports (display: grid) { p { text-align: center } } @layer base { p { font-size: 10pt } } @media (max-width: 600px) { p { color: blue } }";
            expect(html(`<style>${css}</style><p>a</p>`)).toBe(
                paragraphs(
                    new Paragraph({ alignment: AlignmentType.CENTER, children: [text("a", { bold: true, italics: true, size: 20 })] }),
                ),
            );
        });

        it.each([
            ["a rule in no layer over one in a layer", "p { color: red } @layer a { p.x { color: blue } }"],
            ["a rule in no layer after one in a layer", "@layer a { p.x { color: blue } } p { color: red }"],
            ["the layer named last, whatever its selectors", "@layer a { #t { color: blue } } @layer b { p { color: red } }"],
            ["the order an @layer names them in", "@layer b, a; @layer a { p { color: red } } @layer b { p { color: blue } }"],
            ["a layer's own rules over those of the layers in it", "@layer a { p { color: red } @layer b { p { color: blue } } }"],
            [
                "a layer named with a dot as one in the other",
                "@layer a.b, a.c; @layer a { @layer c { p { color: red } } @layer b { p { color: blue } } }",
            ],
            ["each layer without a name as one of its own", "@layer { p.x { color: blue } } @layer { p { color: red } }"],
            ["the most specific rule in the same layer", "@layer a { p.x { color: red } } @layer a { p { color: blue } }"],
            ["the first layer for !important", "@layer a { p { color: red !important } } @layer b { p { color: blue !important } }"],
            ["a layer for !important over what is in none", "@layer a { p { color: red !important } } p { color: blue !important }"],
            ["a layer in @media print", "@layer b, a; @media print { @layer a { p { color: red } } } @layer b { p { color: blue } }"],
            ["the layers of an earlier <style>", "@layer b, a;</style><style>@layer a { p { color: red } } @layer b { p { color: blue } }"],
            ["a layer's name with its escapes read", "@layer a, b; @layer b { p { color: red } } @layer \\61 { p { color: blue } }"],
            ["an escaped dot as part of a name", "@layer a\\.b, c; @layer c { p { color: blue } } @layer a.b { p { color: red } }"],
            ["a no-break space as part of a name", "@layer b\u00a0, a; @layer a { p { color: blue } } @layer b { p { color: red } }"],
            ["a control character in a name", "@layer a, b; @layer b { p { color: blue } } @layer a\\1 { p { color: red } }"],
            ["an escaped space at the end of a name", "@layer b { p { color: blue } } @layer a\\  { p { color: red } }"],
            ["an escaped backslash at the end of a name", "@layer a, b; @layer b { p { color: blue } } @layer a\\\\ { p { color: red } }"],
        ])("uses %s", (_, css) => {
            expect(html(`<style>${css}</style><p id=t class=x>a</p>`)).toBe(
                paragraphs(new Paragraph({ children: [text("a", { color: "FF0000" })] })),
            );
        });

        it.each([
            "b, a,;",
            ", b, a;",
            "b., a;",
            "b c, b, a;",
            "1, b, a;",
            "b, a {}",
            "b, initial, a;",
            "b, a.Revert-Layer;",
            "b, \\69nherit, a;",
        ])("leaves out @layer %s, which isn't valid", (names) => {
            const css = `@layer ${names} @layer a { p { color: blue } } @layer b { p { color: red } }`;
            expect(html(`<style>${css}</style><p>a</p>`)).toBe(paragraphs(new Paragraph({ children: [text("a", { color: "FF0000" })] })));
        });

        it("leaves out the rules of an @layer that isn't valid", () => {
            const css =
                "p { color: red } @layer; @layer a, b { p { font-weight: bold } } @layer a. { p { font-style: italic } } @layer\u00a0a { p { font-size: 20pt } }";
            expect(html(`<style>${css}</style><p>a</p>`)).toBe(paragraphs(new Paragraph({ children: [text("a", { color: "FF0000" })] })));
        });

        it("reads a Windows line ending after an escape in a layer's name", () => {
            const stylesheet = "@layer \\61\r\nb { p { color: red } }";
            expect(html("<p>a</p>", { stylesheet })).toBe(paragraphs(new Paragraph({ children: [text("a", { color: "FF0000" })] })));
        });

        it("reads a layer in thousands of others", () => {
            const css = `@layer ${"a.".repeat(20000)}a { p { color: red } }`;
            expect(html(`<style>${css}</style><p>a</p>`)).toBe(paragraphs(new Paragraph({ children: [text("a", { color: "FF0000" })] })));
        });

        it("uses a <style> for print, and not one for the screen", () => {
            expect(html('<style media="screen">p { color: red }</style><style media="print">p { color: blue }</style><p>a</p>')).toBe(
                paragraphs(new Paragraph({ children: [text("a", { color: "0000FF" })] })),
            );
        });

        it("leaves out @import, @font-face and @page, and comments", () => {
            expect(
                html(
                    "<style>@import url(x.css); @font-face { font-family: X } /* p { color: red } */ @page { margin: 1in } p { color: green }</style><p>a</p>",
                ),
            ).toBe(paragraphs(new Paragraph({ children: [text("a", { color: "008000" })] })));
        });

        it("reads a style sheet in HTML comments, as old HTML wraps them", () => {
            expect(html("<style><!-- p { color: red } --></style><p>a</p>")).toBe(
                paragraphs(new Paragraph({ children: [text("a", { color: "FF0000" })] })),
            );
        });

        it("reads the style of Word's HTML: its classes, and its font shorthand", () => {
            const css =
                'p.MsoNormal { margin: 0in; font-size: 11.0pt; font-family: "Calibri", sans-serif; } span.Strong { font: italic bold 12pt/18pt Georgia, serif }';
            expect(html(`<style>${css}</style><p class=MsoNormal>a<span class=Strong>b</span><o:p></o:p></p>`)).toBe(
                paragraphs(
                    new Paragraph({
                        spacing: { before: 0, after: 0 },
                        children: [
                            text("a", { size: 22, font: "Calibri" }),
                            text("b", { bold: true, italics: true, size: 24, font: "Georgia" }),
                        ],
                    }),
                ),
            );
        });
    });

    describe("the styleMap option", () => {
        it("gives paragraphs the Word style of their selector, rather than their heading's", () => {
            // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
            expect(html('<p class="lead">a</p><h1>b</h1><p>c</p>', { styleMap: { "p.lead": "Lead", h1: "Title" } })).toBe(
                paragraphs(paragraph("a", { style: "Lead" }), paragraph("b", { style: "Title" }), paragraph("c")),
            );
        });

        it("gives inline elements the Word character style of their selector", () => {
            expect(
                html('<p>a <span class="kbd">b</span> <a href="https://example.com" class="x">c</a></p>', {
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
                    styleMap: { ".kbd": "Keyboard", "a.x": "Link" },
                }),
            ).toBe(
                paragraphs(
                    new Paragraph({
                        children: [
                            text("a "),
                            text("b", { style: "Keyboard" }),
                            text(" "),
                            new ExternalHyperlink({ link: "https://example.com", children: [text("c", { style: "Link" })] }),
                        ],
                    }),
                ),
            );
        });

        it("gives the style of the most specific selector", () => {
            // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
            expect(html('<p class="a" id="b">a</p>', { styleMap: { "#b": "Second", ".a": "First", p: "Third" } })).toBe(
                paragraphs(paragraph("a", { style: "Second" })),
            );
        });

        it("escapes quotes and backslashes in a style's id", () => {
            expect(html("<p>a</p>", { styleMap: { p: 'My "Style" \\ 2' } })).toBe(paragraphs(paragraph("a", { style: 'My "Style" \\ 2' })));
        });

        it("gives a block's paragraph style to the blocks in it", () => {
            expect(html("<blockquote><p>a</p></blockquote>", { styleMap: { blockquote: "Quote" } })).toBe(
                paragraphs(paragraph("a", { style: "Quote", indent: { left: 720, right: 720 } })),
            );
            // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
            expect(html('<div class="callout"><p>a</p>b<p>c</p></div>', { styleMap: { ".callout": "Callout" } })).toBe(
                paragraphs(
                    paragraph("a", { style: "Callout" }),
                    paragraph("b", { style: "Callout" }),
                    paragraph("c", { style: "Callout" }),
                ),
            );
        });

        it("gives a paragraph the nearest style, and the outer style again after it", () => {
            expect(
                html('<div class="outer"><p>a</p><div class="inner"><p>b</p></div><p class="own">c</p><p>d</p></div>', {
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
                    styleMap: { ".outer": "Outer", ".inner": "Inner", "p.own": "Own" },
                }),
            ).toBe(
                paragraphs(
                    paragraph("a", { style: "Outer" }),
                    paragraph("b", { style: "Inner" }),
                    paragraph("c", { style: "Own" }),
                    paragraph("d", { style: "Outer" }),
                ),
            );
        });

        it("keeps a heading's style in a styled block unless the heading has a style of its own", () => {
            expect(
                html("<blockquote><h2>a</h2><h3>b</h3><p>c</p></blockquote>", { styleMap: { blockquote: "Quote", h3: "Subtitle" } }),
            ).toBe(
                paragraphs(
                    paragraph("a", { heading: HeadingLevel.HEADING_2, indent: { left: 720, right: 720 } }),
                    paragraph("b", { style: "Subtitle", indent: { left: 720, right: 720 } }),
                    paragraph("c", { style: "Quote", indent: { left: 720, right: 720 } }),
                ),
            );
        });

        it("doesn't give a styled block's paragraph style to a block in a heading in it", () => {
            expect(html("<blockquote><h2><div>a</div></h2></blockquote>", { styleMap: { blockquote: "Quote" } })).toBe(
                paragraphs(paragraph("a", { indent: { left: 720, right: 720 } })),
            );
        });

        it("gives rules and block images the style of the block they are in, or their own", () => {
            const image = '<svg style="display: block" width="10" height="10"></svg>';
            // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
            const styleMap = { div: "Callout", ".own": "Own" };
            const styles = (source: string): readonly string[] =>
                [...html(source, { styleMap }).matchAll(/<w:p>(?:<w:pPr><w:pStyle w:val="(\w+)")?/g)].map(([, style]) => style);
            expect(styles(`<div><hr><hr class="own"></div><hr><hr class="own">`)).toEqual(["Callout", "Own", undefined, "Own"]);
            expect(styles(`<div>${image}${image.replace("<svg", '<svg class="own"')}</div>${image}`)).toEqual([
                "Callout",
                "Own",
                undefined,
            ]);
        });

        it("gives list items in a styled block its paragraph style", () => {
            expect(
                html("<blockquote><ul><li>a</li><li><p>b</p><p>c</p></li></ul></blockquote>", { styleMap: { blockquote: "Quote" } }),
            ).toBe(
                paragraphs(
                    paragraph("a", {
                        style: "Quote",
                        numbering: { reference: "list", level: 0 },
                        indent: { left: 1440, hanging: 360, right: 720 },
                    }),
                    paragraph("b", {
                        style: "Quote",
                        numbering: { reference: "list", level: 0 },
                        indent: { left: 1440, hanging: 360, right: 720 },
                    }),
                    paragraph("c", { style: "Quote", indent: { left: 1440, right: 720 } }),
                ),
            );
        });

        it("gives the style of an item to its own text, rather than to the other paragraphs in it, which a list's style has bullets for", () => {
            expect(html("<ul><li>a<p>b</p></li><li></li></ul>", { styleMap: { ul: "Bullets", li: "Bullet" } })).toBe(
                paragraphs(
                    paragraph("a", { style: "Bullet", numbering: { reference: "list", level: 0 } }),
                    paragraph("b", { indent: { left: 720 } }),
                    new Paragraph({ style: "Bullet", numbering: { reference: "list", level: 0 } }),
                ),
            );
            expect(html('<div style="mso-list: l0 level1">a<p>b</p></div>', { styleMap: { div: "Bullet" } })).toBe(
                paragraphs(
                    paragraph("a", { style: "Bullet", numbering: { reference: "list", level: 0 } }),
                    paragraph("b", { indent: { left: 720 } }),
                ),
            );
        });

        it("gives the body's paragraph style to the blocks in it", () => {
            expect(html("a<p>b</p>", { styleMap: { body: "Body" } })).toBe(
                paragraphs(paragraph("a", { style: "Body" }), paragraph("b", { style: "Body" })),
            );
        });

        it("doesn't give a styled block's paragraph style to the cells of a table in it", () => {
            expect(
                html('<div class="callout"><table><tr><td><p>a</p></td></tr></table><p>b</p></div>', {
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
                    styleMap: { ".callout": "Callout" },
                }),
            ).toBe(
                formatted([
                    new Table({ rows: [new TableRow({ children: [new TableCell({ children: [paragraph("a")] })] })] }),
                    paragraph("b", { style: "Callout" }),
                ]),
            );
        });
    });

    describe("editors' classes", () => {
        it("writes Quill's alignment, sizes, fonts and indents", () => {
            expect(
                html(
                    '<p class="ql-align-center">a</p><p class="ql-align-right">b</p><p class="ql-align-justify ql-indent-2">c</p><p><span class="ql-size-large">d</span><span class="ql-font-serif">e</span><span class="ql-font-monospace">f</span><span class="ql-size-small">g</span><span class="ql-size-huge">h</span></p>',
                ),
            ).toBe(
                paragraphs(
                    paragraph("a", { alignment: AlignmentType.CENTER }),
                    paragraph("b", { alignment: AlignmentType.RIGHT }),
                    paragraph("c", { alignment: AlignmentType.JUSTIFIED, indent: { left: 1440 } }),
                    new Paragraph({
                        children: [
                            text("d", { size: 36 }),
                            text("e", { font: "Georgia" }),
                            text("f", { font: "Monaco" }),
                            text("g", { size: 18 }),
                            text("h", { size: 60 }),
                        ],
                    }),
                ),
            );
        });

        it("writes CKEditor 5's markers, pens and text sizes", () => {
            expect(
                html(
                    '<p><mark class="marker-yellow">a</mark><mark class="marker-green">b</mark><span class="pen-red">c</span><span class="text-big">d</span><span class="text-tiny">e</span></p>',
                ),
            ).toBe(
                paragraphs(
                    new Paragraph({
                        children: [
                            text("a", { shading: { type: ShadingType.CLEAR, fill: "FDFD77", color: "auto" } }),
                            text("b", { shading: { type: ShadingType.CLEAR, fill: "62F962", color: "auto" } }),
                            text("c", { color: "E71313" }),
                            text("d", { size: 34 }),
                            text("e", { size: 17 }),
                        ],
                    }),
                ),
            );
        });
    });
});
