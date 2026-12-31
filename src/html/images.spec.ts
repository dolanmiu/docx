import { describe, expect, it, vi } from "vitest";

import {
    AlignmentType,
    Document,
    ExternalHyperlink,
    HorizontalPositionAlign,
    HorizontalPositionRelativeFrom,
    ImageRun,
    Packer,
    Paragraph,
    TextRun,
    TextWrappingSide,
    TextWrappingType,
    VerticalPositionRelativeFrom,
} from "docx";
import { formatted, png, pngDataUrl } from "tests/html";
import { textOf, unzip } from "tests/zip";

import { htmlToContent } from "./html-to-content";
import { DEFAULT_MAX_IMAGE_WIDTH, resolveUrl } from "./images";
import type { HtmlOptions, HtmlWarning } from "./options";

const html = (source: string, options?: HtmlOptions): string => formatted(htmlToContent(source, options));
const image = (
    data: Uint8Array,
    width: number,
    height: number,
    options: Partial<ConstructorParameters<typeof ImageRun>[0]> = {},
): ImageRun =>
    new ImageRun({ type: "png", data, transformation: { width, height }, ...options } as ConstructorParameters<typeof ImageRun>[0]);
const inParagraph = (...children: readonly ImageRun[]): string => formatted([new Paragraph({ children })]);

/** The size of the images written, in EMUs, as Word reads them */
const extentsOf = (written: string): readonly string[] =>
    [...written.matchAll(/<wp:extent cx="(\d+)" cy="(\d+)"\/>/g)].map(([, cx, cy]) => `${Number(cx) / 9525}x${Number(cy) / 9525}`);

const warningsOf = (source: string, options: HtmlOptions = {}): readonly HtmlWarning[] => {
    const onWarning = vi.fn<(warning: HtmlWarning) => void>();
    htmlToContent(source, { ...options, onWarning });
    return onWarning.mock.calls.map(([warning]) => warning);
};

/** The SVG file that the image of an <svg> in HTML is, in a document it is packed in */
const svgFileOf = async (source: string): Promise<string> => {
    const files = unzip(await Packer.toBuffer(new Document({ sections: [{ children: [...htmlToContent(source)] }] })));
    return textOf(
        files,
        [...files.keys()].find((path) => /^word\/media\/.*\.svg$/.test(path))!,
    )!;
};

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>';

describe("htmlToContent: images", () => {
    describe("data", () => {
        it("writes an image of a data URL, at its own size", () => {
            const data = png(30, 20);
            expect(html(`<p><img src="${pngDataUrl(30, 20)}"></p>`)).toBe(inParagraph(image(data, 30, 20)));
        });

        it("writes an image from the images option, by its address as it is written", () => {
            const data = png(10, 10);
            // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
            expect(html('<p><img src="photo.png"></p>', { images: { "photo.png": data } })).toBe(inParagraph(image(data, 10, 10)));
        });

        it("writes an image from the images option by its address resolved against baseUrl", () => {
            const data = png(10, 10);
            expect(
                html('<p><img src="photo.png"></p>', {
                    images: { "https://example.com/a/photo.png": data },
                    baseUrl: "https://example.com/a/",
                }),
            ).toBe(inParagraph(image(data, 10, 10)));
        });

        it("gives the images option's function each address, as written and then resolved", () => {
            const data = png(10, 10);
            const images = vi.fn((source: string) => (source.startsWith("https://") ? data : undefined));
            expect(html('<p><img src="photo.png"></p>', { images, baseUrl: "https://example.com/" })).toBe(
                inParagraph(image(data, 10, 10)),
            );
            expect(images.mock.calls).toEqual([["photo.png"], ["https://example.com/photo.png"]]);
        });

        it("reads an image given as an ArrayBuffer, as base64, or as a data URL", () => {
            const data = png(10, 10);
            const expected = inParagraph(image(data, 10, 10));
            expect(html('<p><img src="a"></p>', { images: { a: data.buffer as ArrayBuffer } })).toBe(expected);
            expect(html('<p><img src="a"></p>', { images: { a: Buffer.from(data).toString("base64") } })).toBe(expected);
            expect(html('<p><img src="a"></p>', { images: { a: pngDataUrl(10, 10) } })).toBe(expected);
            expect(html('<p><img src="a"></p>', { images: { a: { data } } })).toBe(expected);
        });

        it("reads a data URL with spaces and new lines in its base64, and an uppercase scheme", () => {
            const url = pngDataUrl(12, 6)
                .replace("data:", " DATA:")
                .replace(/(base64,.{20})/, "$1\n ");
            expect(extentsOf(html(`<p><img src="${url}"></p>`))).toEqual(["12x6"]);
        });

        it("writes images of each format Word shows, by their bytes rather than their URL's media type", () => {
            const gif = "data:image/png;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
            expect(html(`<p><img src="${gif}"></p>`)).toContain('<a:blip r:embed="rId"');
            expect(html(`<p><img src="${gif}"></p>`)).toMatch(/<wp:extent cx="9525" cy="9525"\/>/);
        });

        it("leaves out an image with no src, or whose data it can't find, with a warning", () => {
            expect(html('<p>a<img>b<img src="">c<img src="https://example.com/x.png">d</p>')).toBe(
                formatted([new Paragraph({ children: [new TextRun({ children: ["abcd"] })] })]),
            );
            expect(warningsOf('<img><img src="https://example.com/x.png">')).toEqual([
                { code: "missing-image", message: "An image has no src, so it is left out" },
                {
                    code: "missing-image",
                    message: 'The image "https://example.com/x.png" isn\'t a data URL or in the images option, so it is left out',
                },
            ]);
        });

        it("leaves out an image whose base64 isn't valid, with a warning", () => {
            expect(warningsOf('<img src="data:image/png;base64,***">').map(({ code }) => code)).toEqual(["missing-image"]);
            expect(warningsOf('<img src="a">', { images: { a: "***" } }).map(({ code }) => code)).toEqual(["missing-image"]);
        });

        it("names a long data URL by its start in a warning", () => {
            const url = `data:image/webp;base64,${Buffer.from(`RIFF\u0000\u0000\u0000\u0000WEBPVP8 ${"x".repeat(60)}`).toString("base64")}`;
            expect(warningsOf(`<img src="${url}">`)[0].message).toBe(
                `The image "${url.slice(0, 57)}..." is WEBP, which Word can't show, so it is left out`,
            );
        });

        it("leaves out an image Word can't show, such as WebP, and data that isn't an image, with a warning", () => {
            const webp = `data:image/webp;base64,${Buffer.from("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ").toString("base64")}`;
            expect(html(`<p><img src="${webp}"></p>`)).toBe(formatted([new Paragraph({})]));
            expect(warningsOf(`<img src="${webp}"><img src="data:text/plain,hello">`)).toEqual([
                { code: "unsupported-image", message: `The image "${webp}" is WEBP, which Word can't show, so it is left out` },
                {
                    code: "unsupported-image",
                    message: 'The image "data:text/plain,hello" isn\'t an image Word can show, so it is left out',
                },
            ]);
        });

        it("warns once of an image it leaves out many times", () => {
            expect(warningsOf('<img src="x.png"><img src="x.png">')).toHaveLength(1);
        });
    });

    describe("size", () => {
        it.each([
            ['width="60" height="40"', "60x40"],
            ['width="60"', "60x30"],
            ['height="10"', "20x10"],
            ['style="width: 1in"', "96x48"],
            ['style="width: 45pt; height: 30pt"', "60x40"],
            ['style="height: 2em"', "64x32"],
            ['style="width: 50%"', "301x150"],
            ['style="width: auto; height: auto"', "200x100"],
            ['style="max-width: 100px"', "100x50"],
            ['style="max-height: 50px"', "100x50"],
            ['style="min-width: 400px"', "400x200"],
            ['style="min-height: 150px"', "300x150"],
            ['width="1000"', "601x301"],
            ['style="max-width: 100%" width="2000" height="100"', "601x30"],
            ['style="width: 0.1px; height: 0.1px"', "1x1"],
            ['style="height: 50%"', "200x100"],
        ])("sizes an image of 200 by 100 with %s as %s", (attributes, size) => {
            expect(extentsOf(html(`<p><img src="${pngDataUrl(200, 100)}" ${attributes}></p>`))).toEqual([size]);
        });

        describe("in a box with a width", () => {
            const picture = (attributes = 'style="width: 100%"'): string => `<img src="${pngDataUrl(800, 400)}" ${attributes}>`;
            const sizeIn = (box: string, attributes?: string): string => extentsOf(html(box.replace("IMG", picture(attributes)))).join();

            it.each([
                ['<div style="width: 50%">IMG</div>', "301x150"],
                ['<div style="width: 200px">IMG</div>', "200x100"],
                ['<div style="max-width: 300px">IMG</div>', "300x150"],
                ['<div style="width: 10%; min-width: 120px">IMG</div>', "120x60"],
                ['<div style="width: 80%; max-width: 25%">IMG</div>', "150x75"],
                ['<div style="width: 400px"><section><div style="width: 50%">IMG</div></section></div>', "200x100"],
                ['<div style="width: 200px"><p>a <a href="https://docx.js.org">IMG</a></p></div>', "200x100"],
                ['<div style="width: 200px"><div style="width: 300px">IMG</div></div>', "300x150"],
                ['<span style="display: inline-block; width: 200px">IMG</span>', "200x100"],
            ])("takes an image's percentages of the width of the box it is in: %s", (box, size) => {
                expect(sizeIn(box)).toBe(size);
                expect(sizeIn(box, 'style="max-width: 100%"')).toBe(size);
                expect(sizeIn(box, 'width="100%"')).toBe(size);
            });

            it("does the same for an <svg>", () => {
                const svg = '<svg width="40" height="20" style="width: 100%"></svg>';
                expect(extentsOf(html(`<div style="width: 200px">${svg}</div>`))).toEqual(["200x100"]);
            });

            it("doesn't take the width of an element with no box of its own, such as a <span>, unless it is a block", () => {
                const span = (css: string): string => `<span style="width: 200px; ${css}">IMG</span>`;
                expect(sizeIn(span(""))).toBe("601x301");
                expect(sizeIn(span("display: contents"))).toBe("601x301");
                expect(sizeIn("<ruby style='width: 200px'>IMG</ruby>")).toBe("601x301");
                expect(sizeIn(span("float: left"))).toBe("200x100");
                expect(sizeIn(span("position: absolute"))).toBe("200x100");
                expect(sizeIn(`<div style="display: flex">${span("")}</div>`)).toBe("200x100");
            });

            it("takes a box wider than the page as wide as it, as its lines end there in Word", () => {
                expect(sizeIn('<div style="width: 1200px">IMG</div>', 'style="width: 50%"')).toBe("301x150");
                expect(sizeIn('<div style="min-width: 1200px">IMG</div>', 'style="width: 50%"')).toBe("301x150");
            });

            it("takes the widths of the <html> and the <body>", () => {
                expect(sizeIn('<html style="width: 300px"><body>IMG</body></html>')).toBe("300x150");
                expect(sizeIn('<html><body style="width: 300px">IMG</body></html>')).toBe("300x150");
            });

            it("sizes an image by its minimum in a box with no width", () => {
                expect(sizeIn('<div style="width: 0">IMG</div>', 'style="width: 100%; min-width: 20px"')).toBe("20x10");
                expect(sizeIn('<div style="width: 0">IMG</div>')).toBe("1x1");
                expect(sizeIn("IMG", 'style="height: 0; min-height: 20px"')).toBe("40x20");
            });

            it("keeps the shape of an image with a side under a pixel", () => {
                const thin = (css: string): string => extentsOf(html(`<img src="${pngDataUrl(2, 800)}" style="${css}">`)).join();
                expect(thin("width: 0.5px")).toBe("1x200");
                expect(thin("height: 0.5px; min-height: 100px")).toBe("1x100");
            });

            it("doesn't take the width of a table's rows, which CSS gives none", () => {
                expect(sizeIn('<table width="100%"><tr style="width: 50%"><td>IMG</td></tr></table>')).toBe("601x301");
                expect(sizeIn('<table width="100%"><tbody style="width: 50%"><tr><td>IMG</td></tr></tbody></table>')).toBe("601x301");
                expect(sizeIn('<table width="100%"><thead style="width: 50%"><tr><td>IMG</td></tr></thead></table>')).toBe("601x301");
            });

            it("takes the width of a table and of its cells", () => {
                expect(sizeIn('<table width="400"><tr><td width="50%">IMG</td><td>a</td></tr></table>')).toBe("200x100");
                expect(sizeIn('<table><tr><td width="200">IMG</td><td>a</td></tr></table>')).toBe("200x100");
                expect(sizeIn('<table width="400"><tr><td>IMG</td><td>a</td></tr></table>')).toBe("400x200");
            });

            it("takes a table's only column as wide as the table, unless it gives the table its width", () => {
                expect(sizeIn('<table width="400"><tr><td width="50%">IMG</td></tr></table>')).toBe("400x200");
                expect(sizeIn('<table width="400"><tr><td width="200">IMG</td></tr></table>')).toBe("400x200");
                expect(sizeIn('<table><tr><td width="50%">IMG</td></tr></table>')).toBe("601x301");
                expect(sizeIn('<table><tr><td width="200">IMG</td></tr></table>')).toBe("200x100");
            });
        });

        it("sizes the images that CKEditor 5 has resized as it shows them, whose width is on their <figure> or on them", () => {
            const picture = (width: number, height: number, attributes = ""): string =>
                `<img src="${pngDataUrl(width, height)}" width="${width}" height="${height}" ${attributes}>`;
            const resized = (content: string, css = "width: 50%"): readonly string[] =>
                extentsOf(html(`<figure class="image image_resized" style="${css}">${content}</figure>`));
            expect(resized(picture(800, 400))).toEqual(["301x150"]);
            expect(resized(picture(800, 400), "width: 200px")).toEqual(["200x100"]);
            expect(resized(picture(80, 40))).toEqual(["301x150"]);
            expect(resized(`<a href="https://docx.js.org">${picture(800, 400)}</a><figcaption>a</figcaption>`)).toEqual(["301x150"]);
            expect(extentsOf(html(`<p>a ${picture(800, 400, 'class="image_resized" style="width: 50%"')}</p>`))).toEqual(["301x150"]);
            // Only an image's height is that of the image before it
            const rowOf = (attributes: string): string => html(`<table><tr><td height="40"${attributes}>a</td></tr></table>`);
            expect(rowOf(' class="image_resized"')).toBe(rowOf(""));
        });

        it("scales images down to maxImageWidth", () => {
            expect(extentsOf(html(`<p><img src="${pngDataUrl(800, 400)}"></p>`, { maxImageWidth: 200 }))).toEqual(["200x100"]);
            expect(extentsOf(html(`<p><img src="${pngDataUrl(800, 400)}" width="50%"></p>`, { maxImageWidth: 200 }))).toEqual(["100x50"]);
            expect(DEFAULT_MAX_IMAGE_WIDTH).toBe(601);
        });

        it("sizes an image whose file doesn't say its size as 300 by 150, as a browser does", () => {
            const truncated = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
            expect(extentsOf(html('<p><img src="a"></p>', { images: { a: truncated } }))).toEqual(["300x150"]);
        });
    });

    describe("alt text, links and placing", () => {
        it("writes alt as the image's description, and title as its title", () => {
            const data = png(10, 10);
            expect(html(`<p><img src="${pngDataUrl(10, 10)}" alt="A chart" title="Sales"></p>`)).toBe(
                inParagraph(image(data, 10, 10, { altText: { name: "A chart", description: "A chart", title: "Sales" } })),
            );
            expect(html(`<p><img src="${pngDataUrl(10, 10)}" title="Sales"></p>`)).toBe(
                inParagraph(image(data, 10, 10, { altText: { name: "", description: "", title: "Sales" } })),
            );
        });

        it("leaves out of alt and title the characters XML doesn't allow, which would make Word say the document is unreadable", () => {
            const data = png(10, 10);
            expect(html(`<p><img src="${pngDataUrl(10, 10)}" alt="A&#xFFFE; chart\uFFFF" title="Sa&#xFFFF;les"></p>`)).toBe(
                inParagraph(image(data, 10, 10, { altText: { name: "A chart", description: "A chart", title: "Sales" } })),
            );
        });

        it("marks an image with an empty alt as decorative, as HTML means by it", () => {
            const data = png(10, 10);
            expect(html(`<p><img src="${pngDataUrl(10, 10)}" alt=""></p>`)).toBe(inParagraph(image(data, 10, 10, { decorative: true })));
        });

        it("writes an image in a link in the link", () => {
            const data = png(10, 10);
            expect(html(`<p><a href="https://example.com"><img src="${pngDataUrl(10, 10)}"></a></p>`)).toBe(
                formatted([
                    new Paragraph({ children: [new ExternalHyperlink({ link: "https://example.com", children: [image(data, 10, 10)] })] }),
                ]),
            );
        });

        it("writes the page breaks of an image that is a block, and not of an inline one, as CSS has them", () => {
            const img = (style: string): string => `<p>a</p><img src="${pngDataUrl(10, 10)}" style="${style}"><p>b</p>`;
            const [a, b] = ["a", "b"].map((value) => new Paragraph({ children: [new TextRun({ children: [value] })] }));
            expect(html(img("display: block; page-break-before: always"))).toBe(
                formatted([a, new Paragraph({ pageBreakBefore: true, children: [image(png(10, 10), 10, 10)] }), b]),
            );
            expect(html(img("page-break-before: always"))).toBe(
                formatted([a, new Paragraph({ children: [image(png(10, 10), 10, 10)] }), b]),
            );
        });

        it("writes no page break for a hidden image beside the text, which doesn't end the line", () => {
            const hidden = (style: string): string => `<p>a<img style="display: block; visibility: hidden; ${style}">b</p>`;
            const line = formatted([new Paragraph({ children: [new TextRun({ children: ["ab"] })] })]);
            for (const beside of ["float: left", "position: absolute"]) {
                expect(html(hidden(beside))).toBe(line);
                expect(html(hidden(`${beside}; break-before: page; break-after: page`))).toBe(line);
            }
            expect(html(hidden("break-before: page"))).toContain("<w:pageBreakBefore/>");
        });

        it("writes an image that is a block in a paragraph of its own, centred by its auto margins", () => {
            const data = png(10, 10);
            expect(html(`<p>a<img src="${pngDataUrl(10, 10)}" style="display: block; margin: 0 auto">b</p>`)).toBe(
                formatted([
                    new Paragraph({ children: [new TextRun({ children: ["a"] })] }),
                    new Paragraph({ alignment: AlignmentType.CENTER, children: [image(data, 10, 10)] }),
                    new Paragraph({ children: [new TextRun({ children: ["b"] })] }),
                ]),
            );
        });

        it("writes an image that is a block on the right by its auto left margin, and on its own without", () => {
            const data = png(10, 10);
            expect(html(`<div><img src="${pngDataUrl(10, 10)}" style="display: block; margin-left: auto"></div>`)).toBe(
                formatted([new Paragraph({ alignment: AlignmentType.RIGHT, children: [image(data, 10, 10)] })]),
            );
            expect(html(`<div><img src="${pngDataUrl(10, 10)}" style="display: block"></div>`)).toBe(
                formatted([new Paragraph({ children: [image(data, 10, 10)] })]),
            );
        });

        it("writes the margins above and below an image that is a block, and not those of an inline one", () => {
            const img = (style: string): string => `<img src="${pngDataUrl(10, 10)}" style="${style}">`;
            const spaced = (before: number, after: number): string =>
                formatted([new Paragraph({ spacing: { before, after }, children: [image(png(10, 10), 10, 10)] })]);
            expect(html(img("display: block; margin: 20pt 0 10pt"))).toBe(spaced(400, 200));
            // They join those of the block the image is in, as a browser's do
            expect(html(`<figure style="margin: 15pt 0">${img("display: block; margin: 20pt 0 10pt")}</figure>`)).toBe(spaced(400, 300));
            expect(html(img("margin: 20pt 0 10pt"))).toBe(inParagraph(image(png(10, 10), 10, 10)));
        });

        describe("that is a block, on the side of the page a browser puts it on", () => {
            const paragraphOf = (source: string): string | undefined =>
                /<w:p>(?:<w:pPr>((?:(?!<\/w:pPr>).)*)<\/w:pPr>)?<w:r>(?:(?!<\/w:r>).)*<w:drawing>/.exec(html(source))?.[1];
            const alignmentOf = (source: string): string | undefined => /<w:jc w:val="(\w+)"\/>/.exec(paragraphOf(source) ?? "")?.[1];
            const block = (style = ""): string => `<img src="${pngDataUrl(10, 10)}" style="display: block; ${style}">`;

            it("doesn't align it with text-align, which is only for text", () => {
                for (const align of ["center", "right", "justify", "end"]) {
                    expect(alignmentOf(`<div style="text-align: ${align}">${block()}</div>`)).toBeUndefined();
                }
                expect(alignmentOf(`<div align="center"><div style="text-align: center">${block()}</div></div>`)).toBeUndefined();
                expect(alignmentOf(`<div style="text-align: center"><img src="${pngDataUrl(10, 10)}"></div>`)).toBe("center");
                expect(
                    alignmentOf('<div style="text-align: center"><svg style="display: block" width="10" height="10"></svg></div>'),
                ).toBeUndefined();
            });

            it("aligns it with align and <center>, which align blocks too, as in emails", () => {
                expect(alignmentOf(`<table><tr><td align="center">${block()}</td></tr></table>`)).toBe("center");
                expect(alignmentOf(`<div align="right"><a href="https://a.com">x</a>${block()}</div>`)).toBe("right");
                expect(alignmentOf(`<center>${block()}</center>`)).toBe("center");
                for (const align of ["center", "right"]) {
                    expect(alignmentOf(`<p align="${align}">${block()}</p>`)).toBe(align);
                    expect(alignmentOf(`<p align="${align}"><span>${block()}</span></p>`)).toBe(align);
                    // A heading's only aligns its text
                    expect(alignmentOf(`<h1 align="${align}">${block()}</h1>`)).toBeUndefined();
                }
            });

            it.each([
                ["margin: 0 auto", "center", "center"],
                ["margin-left: auto", "right", "left"],
                ["margin-right: auto", "left", "right"],
            ])("aligns it by its own %s in any block", (margin, leftToRight, rightToLeft) => {
                for (const attributes of [
                    "",
                    'style="text-align: center"',
                    'style="text-align: right"',
                    'align="center"',
                    'align="right"',
                ]) {
                    expect(alignmentOf(`<div ${attributes}>${block(margin)}</div>`)).toBe(leftToRight);
                    // Word reads left as the start of a right-to-left paragraph, which is on the right of the page
                    expect(alignmentOf(`<div dir="rtl"><div ${attributes}>${block(margin)}</div></div>`)).toBe(rightToLeft);
                }
            });

            it("doesn't indent it with text-indent, which is only for lines of text", () => {
                expect(paragraphOf(`<p style="text-indent: 20pt">${block()}</p>`)).toBeUndefined();
                expect(paragraphOf(`<p style="text-indent: 20pt"><img src="${pngDataUrl(10, 10)}"></p>`)).toContain("w:firstLine");
            });

            it("aligns CKEditor's images as its classes say", () => {
                const figure = (name: string): string =>
                    `<style>img { display: block }</style><figure class="image ${name}">${block()}</figure>`;
                expect(alignmentOf(figure(""))).toBe("center");
                expect(alignmentOf(figure("image-style-block-align-left"))).toBe("left");
                expect(alignmentOf(figure("image-style-block-align-right"))).toBe("right");
            });
        });

        it("floats an image with float: left or right, with the text around it", () => {
            const data = png(10, 10);
            expect(html(`<p><img src="${pngDataUrl(10, 10)}" style="float: right; margin-left: 10px"></p>`)).toBe(
                inParagraph(
                    image(data, 10, 10, {
                        floating: {
                            horizontalPosition: { relative: HorizontalPositionRelativeFrom.COLUMN, align: HorizontalPositionAlign.RIGHT },
                            verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
                            wrap: { type: TextWrappingType.SQUARE, side: TextWrappingSide.BOTH_SIDES },
                            margins: { top: 0, bottom: 0, left: 95250, right: 0 },
                        },
                    }),
                ),
            );
            expect(html(`<p><img src="${pngDataUrl(10, 10)}" align="left"></p>`)).toContain("<wp:align>left</wp:align>");
            expect(html(`<p><img src="${pngDataUrl(10, 10)}" align="left"></p>`)).toContain('distR="114300"');
        });

        it("floats CKEditor's side images", () => {
            expect(html(`<figure class="image image-style-side"><img src="${pngDataUrl(10, 10)}"></figure>`)).toContain("<wp:anchor");
        });
    });

    describe("SVG", () => {
        it("writes an SVG image with a transparent picture where Word can't show SVGs", () => {
            const written = html(`<p><img src="data:image/svg+xml;utf8,${encodeURIComponent(SVG)}"></p>`);
            expect(extentsOf(written)).toEqual(["40x20"]);
            expect(written).toContain("asvg:svgBlip");
        });

        it("writes an SVG with the picture the images option gives", () => {
            const fallback = png(40, 20);
            // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
            const content = htmlToContent('<p><img src="logo.svg"></p>', { images: { "logo.svg": { data: Buffer.from(SVG), fallback } } });
            expect(formatted(content)).toContain("asvg:svgBlip");
        });

        it("writes the transparent picture when the images option's picture isn't one Word shows", () => {
            const content = htmlToContent('<p><img src="logo.svg"></p>', {
                // eslint-disable-next-line @typescript-eslint/naming-convention -- selectors and addresses, as the options are given
                images: { "logo.svg": { data: Buffer.from(SVG), fallback: Buffer.from(SVG) } },
            });
            expect(formatted(content)).toContain("asvg:svgBlip");
        });

        it("writes an <svg> in the HTML as an SVG image, with its namespaces", () => {
            const written = html('<p><svg width="30" height="15" viewBox="0 0 30 15"><use xlink:href="#a"/><circle r="5"/></svg></p>');
            expect(extentsOf(written)).toEqual(["30x15"]);
            const inline = htmlToContent('<p><svg width="30" height="15"><circle r="5"/></svg></p>');
            expect(inline).toHaveLength(1);
        });

        it("writes an <svg>'s attributes with their prefixes, its text, and no comments, as an SVG file has them", async () => {
            const svg = await svgFileOf(
                '<svg width="10" height="10"><a xlink:href="#a"><text x="1">A &amp; B &lt; "C"<!-- c --></text></a><g></g></svg>',
            );
            expect(svg).toBe(
                '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="10" height="10"><a xlink:href="#a"><text x="1">A &amp; B &lt; &quot;C&quot;</text></a><g/></svg>',
            );
        });

        it("writes an <svg> with no links without the xlink namespace", async () => {
            expect(await svgFileOf('<svg width="10" height="10"></svg>')).toBe(
                '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
            );
        });

        it("keeps the namespaces an <svg> in the HTML already has", async () => {
            expect(
                await svgFileOf(
                    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="10" height="10"><use xlink:href="#a"/></svg>',
                ),
            ).toBe(
                '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="10" height="10"><use xlink:href="#a"/></svg>',
            );
        });

        it("writes an <svg> that is a block in a paragraph of its own", () => {
            expect(html('<p>a<svg style="display: block" width="10" height="10"></svg>b</p>').match(/<w:p>/g)).toHaveLength(3);
        });
    });

    describe("resolveUrl", () => {
        it("resolves an address against a base, and leaves out one it can't", () => {
            expect(resolveUrl("b.png", "https://example.com/a/")).toBe("https://example.com/a/b.png");
            expect(resolveUrl("b.png", undefined)).toBeUndefined();
            expect(resolveUrl("b.png", "not a url")).toBeUndefined();
        });
    });
});
