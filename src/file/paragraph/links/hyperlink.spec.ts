import { beforeEach, describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Packer } from "@export/packer/packer";
import { File } from "@file/file";
import { Footer, Header } from "@file/header";
import { textOf, unzip } from "tests/zip";

import { Paragraph } from "../paragraph";
import { ImageRun, TextRun } from "../run";
import { Bookmark } from "./bookmark";
import { ConcreteHyperlink, ExternalHyperlink, InternalHyperlink } from "./hyperlink";

describe("ConcreteHyperlink", () => {
    let hyperlink: ConcreteHyperlink;

    beforeEach(() => {
        hyperlink = new ConcreteHyperlink(
            [
                new TextRun({
                    text: "https://example.com",
                    style: "Hyperlink",
                }),
            ],
            "superid",
        );
    });

    describe("#constructor()", () => {
        it("should create a hyperlink with correct root key", () => {
            const tree = new Formatter().format(hyperlink);
            expect(tree).to.deep.equal({
                "w:hyperlink": [
                    {
                        _attr: {
                            "w:history": 1,
                            "r:id": "rIdsuperid",
                        },
                    },
                    {
                        "w:r": [
                            { "w:rPr": [{ "w:rStyle": { _attr: { "w:val": "Hyperlink" } } }] },
                            { "w:t": [{ _attr: { "xml:space": "preserve" } }, "https://example.com"] },
                        ],
                    },
                ],
            });
        });

        describe("with optional anchor parameter", () => {
            beforeEach(() => {
                hyperlink = new ConcreteHyperlink(
                    [
                        new TextRun({
                            text: "Anchor Text",
                            style: "Hyperlink",
                        }),
                    ],
                    "superid2",
                    "anchor",
                );
            });

            it("should create an internal link with anchor tag", () => {
                const tree = new Formatter().format(hyperlink);
                expect(tree).to.deep.equal({
                    "w:hyperlink": [
                        {
                            _attr: {
                                "w:history": 1,
                                "w:anchor": "anchor",
                            },
                        },
                        {
                            "w:r": [
                                { "w:rPr": [{ "w:rStyle": { _attr: { "w:val": "Hyperlink" } } }] },
                                { "w:t": [{ _attr: { "xml:space": "preserve" } }, "Anchor Text"] },
                            ],
                        },
                    ],
                });
            });
        });
    });
});

describe("ExternalHyperlink", () => {
    it.each([
        ["255 literal characters", "a".repeat(255), true],
        ["256 literal characters", "a".repeat(256), false],
        ["255 characters including another hash", `${"a".repeat(127)}#${"b".repeat(127)}`, true],
        ["256 characters including another hash", `${"a".repeat(127)}#${"b".repeat(128)}`, false],
        ["255 characters of percent-encoded hashes", "%23".repeat(85), true],
        ["256 characters of percent-encoded hashes", `${"%23".repeat(85)}x`, false],
        ["255 UTF-16 units including astral characters", `${"😀".repeat(127)}a`, true],
        ["256 UTF-16 units including astral characters", "😀".repeat(128), false],
    ] as const)("should preserve the full URL when packing a fragment with %s", async (_description, fragment, useAnchor) => {
        const target = "https://example.com/?a=1&b=2";
        const link = `${target}#${fragment}`;
        const document = new File({
            sections: [{ children: [new Paragraph({ children: [new ExternalHyperlink({ link, children: [new TextRun("Link")] })] })] }],
        });
        const files = unzip(await Packer.toBuffer(document));
        const xml = new DOMParser().parseFromString(textOf(files, "word/document.xml")!, "text/xml");
        const hyperlink = xml.getElementsByTagName("w:hyperlink")[0];
        expect(hyperlink.hasAttribute("w:anchor")).to.equal(useAnchor);
        if (useAnchor) {
            expect(hyperlink.getAttribute("w:anchor")).to.equal(fragment);
        }
        const relationships = new DOMParser().parseFromString(textOf(files, "word/_rels/document.xml.rels")!, "text/xml");
        const matches = [...relationships.getElementsByTagName("Relationship")].filter(
            (relationship) => relationship.getAttribute("Id") === hyperlink.getAttribute("r:id"),
        );
        expect(matches).to.have.length(1);
        expect(matches[0].getAttribute("Target")).to.equal(useAnchor ? target : link);
        expect(matches[0].getAttribute("TargetMode")).to.equal("External");
    });

    it("should keep complete external fragments and matching relationships when a document is packed again", async () => {
        const paragraph = (): Paragraph =>
            new Paragraph({
                children: [
                    new ExternalHyperlink({
                        link: 'https://example.com/?a=1&b=2#foo#bar&"quoted"',
                        children: [new TextRun("Link")],
                    }),
                ],
            });
        const document = new File({
            sections: [
                {
                    children: [paragraph()],
                    headers: { default: new Header({ children: [paragraph()] }) },
                    footers: { default: new Footer({ children: [paragraph()] }) },
                },
            ],
        });

        for (let pack = 0; pack < 2; pack++) {
            const files = unzip(await Packer.toBuffer(document));
            for (const part of ["document", "header1", "footer1"]) {
                const xml = new DOMParser().parseFromString(textOf(files, `word/${part}.xml`)!, "text/xml");
                const hyperlink = xml.getElementsByTagName("w:hyperlink")[0];
                expect(hyperlink.getAttribute("w:anchor")).to.equal('foo#bar&"quoted"');
                const relationships = new DOMParser().parseFromString(textOf(files, `word/_rels/${part}.xml.rels`)!, "text/xml");
                const matches = [...relationships.getElementsByTagName("Relationship")].filter(
                    (relationship) => relationship.getAttribute("Id") === hyperlink.getAttribute("r:id"),
                );
                expect(matches).to.have.length(1);
                expect(matches[0].getAttribute("Target")).to.equal("https://example.com/?a=1&b=2");
                expect(matches[0].getAttribute("TargetMode")).to.equal("External");
            }
        }
    });

    it("should link a picture in the hyperlink to the full address, as a picture's link has no anchor", async () => {
        const document = new File({
            sections: [
                {
                    children: [
                        new Paragraph({
                            children: [
                                new ExternalHyperlink({
                                    link: "https://example.com/page#section",
                                    children: [
                                        new ImageRun({ type: "png", data: Buffer.from(""), transformation: { width: 10, height: 10 } }),
                                    ],
                                }),
                            ],
                        }),
                    ],
                },
            ],
        });

        for (let pack = 0; pack < 2; pack++) {
            const files = unzip(await Packer.toBuffer(document));
            const xml = new DOMParser().parseFromString(textOf(files, "word/document.xml")!, "text/xml");
            const relationships = [
                ...new DOMParser()
                    .parseFromString(textOf(files, "word/_rels/document.xml.rels")!, "text/xml")
                    .getElementsByTagName("Relationship"),
            ];
            const targetOf = (id: string | null): readonly (string | null)[] =>
                relationships.filter((relationship) => relationship.getAttribute("Id") === id).map((r) => r.getAttribute("Target"));

            const hyperlink = xml.getElementsByTagName("w:hyperlink")[0];
            expect(hyperlink.getAttribute("w:anchor")).to.equal("section");
            expect(targetOf(hyperlink.getAttribute("r:id"))).to.deep.equal(["https://example.com/page"]);
            // The picture's wp:docPr and pic:cNvPr
            const clicks = [...xml.getElementsByTagName("a:hlinkClick")];
            expect(clicks).to.have.length(2);
            for (const click of clicks) {
                expect(targetOf(click.getAttribute("r:id"))).to.deep.equal(["https://example.com/page#section"]);
            }
        }
    });

    describe("#constructor()", () => {
        it("should create", () => {
            const externalHyperlink = new ExternalHyperlink({
                children: [new TextRun("test")],
                link: "http://www.google.com",
            });

            expect(externalHyperlink.options.link).to.equal("http://www.google.com");
        });
    });

    it("should write the tooltip as w:tooltip when packing", async () => {
        const document = new File({
            sections: [
                {
                    children: [
                        new Paragraph({
                            children: [
                                new ExternalHyperlink({
                                    link: "https://example.com/#top",
                                    tooltip: "Example Domain",
                                    children: [new TextRun("Link")],
                                }),
                                new ExternalHyperlink({ link: "https://example.com", children: [new TextRun("Plain")] }),
                            ],
                        }),
                    ],
                },
            ],
        });
        const files = unzip(await Packer.toBuffer(document));
        const xml = new DOMParser().parseFromString(textOf(files, "word/document.xml")!, "text/xml");
        const [withTooltip, withoutTooltip] = [...xml.getElementsByTagName("w:hyperlink")];
        expect(withTooltip.getAttribute("w:tooltip")).to.equal("Example Domain");
        expect(withTooltip.getAttribute("w:anchor")).to.equal("top");
        expect(withoutTooltip.hasAttribute("w:tooltip")).to.equal(false);
    });

    it.each([
        [
            "a target frame and a tooltip on a link with a fragment",
            "https://example.com/#top",
            "_blank",
            "Example Domain",
            {
                "w:anchor": "top",
                "w:tooltip": "Example Domain",
                "w:tgtFrame": "_blank",
            },
        ],
        ["a named target frame without a tooltip", "https://example.com", "details", undefined, { "w:tgtFrame": "details" }],
        ["an empty target frame", "https://example.com", "", "", { "w:tooltip": "", "w:tgtFrame": "" }],
        ["no target frame when omitted", "https://example.com", undefined, "Example Domain", { "w:tooltip": "Example Domain" }],
    ] as const)("should write %s when packing", async (_description, link, targetFrame, tooltip, attributes) => {
        const document = new File({
            sections: [
                {
                    children: [
                        new Paragraph({
                            children: [new ExternalHyperlink({ link, tooltip, targetFrame, children: [new TextRun("Link")] })],
                        }),
                    ],
                },
            ],
        });
        const files = unzip(await Packer.toBuffer(document));
        const xml = new DOMParser().parseFromString(textOf(files, "word/document.xml")!, "text/xml");
        const [hyperlink] = [...xml.getElementsByTagName("w:hyperlink")];
        expect(Object.fromEntries([...hyperlink.attributes].map(({ name, value }) => [name, value]))).toStrictEqual({
            "r:id": expect.stringMatching(/^rId.+$/),
            "w:history": "1",
            ...attributes,
        });
    });

    it("should keep the line breaks and tabs of a tooltip, which XML reads as spaces unless they are escaped", async () => {
        const document = new File({
            sections: [
                {
                    children: [
                        new Paragraph({
                            children: [
                                new ExternalHyperlink({
                                    link: "https://example.com",
                                    tooltip: "first\nsecond\tthird",
                                    children: [new TextRun("Link")],
                                }),
                            ],
                        }),
                    ],
                },
            ],
        });
        const files = unzip(await Packer.toBuffer(document));
        const xml = new DOMParser().parseFromString(textOf(files, "word/document.xml")!, "text/xml");
        expect(xml.getElementsByTagName("w:hyperlink")[0].getAttribute("w:tooltip")).to.equal("first\nsecond\tthird");
    });

    it("should write a bookmark in the hyperlink as its start, its children and its end", async () => {
        const document = new File({
            sections: [
                {
                    children: [
                        new Paragraph({
                            children: [
                                new ExternalHyperlink({
                                    link: "https://example.com",
                                    children: [
                                        new TextRun("see "),
                                        new Bookmark({ id: "mark", children: [new TextRun("this")] }),
                                        new TextRun(" here"),
                                    ],
                                }),
                            ],
                        }),
                    ],
                },
            ],
        });
        const files = unzip(await Packer.toBuffer(document));
        const xml = new DOMParser().parseFromString(textOf(files, "word/document.xml")!, "text/xml");
        const hyperlink = xml.getElementsByTagName("w:hyperlink")[0];
        const [before, start, text, end, after] = [...hyperlink.childNodes] as Element[];

        expect(hyperlink.childNodes).to.have.length(5);
        expect([before, start, text, end, after].map((element) => element.nodeName)).to.deep.equal([
            "w:r",
            "w:bookmarkStart",
            "w:r",
            "w:bookmarkEnd",
            "w:r",
        ]);
        expect(start.getAttribute("w:name")).to.equal("mark");
        expect(end.getAttribute("w:id")).to.equal(start.getAttribute("w:id"));
        expect(hyperlink.textContent).to.equal("see this here");
    });
});

describe("InternalHyperlink", () => {
    describe("#constructor()", () => {
        it("should create", () => {
            const internalHyperlink = new InternalHyperlink({
                children: [new TextRun("test")],
                anchor: "test-id",
            });

            const tree = new Formatter().format(internalHyperlink);

            expect(tree).to.deep.equal({
                "w:hyperlink": [
                    {
                        _attr: {
                            "w:anchor": "test-id",
                            "w:history": 1,
                        },
                    },
                    {
                        "w:r": [
                            {
                                "w:t": [
                                    {
                                        _attr: {
                                            "xml:space": "preserve",
                                        },
                                    },
                                    "test",
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should write the tooltip as w:tooltip", () => {
            const internalHyperlink = new InternalHyperlink({
                children: [new TextRun("test")],
                anchor: "test-id",
                tooltip: "Go to the test",
            });

            const tree = new Formatter().format(internalHyperlink);

            expect(tree).to.deep.equal({
                "w:hyperlink": [
                    {
                        _attr: {
                            "w:anchor": "test-id",
                            "w:history": 1,
                            "w:tooltip": "Go to the test",
                        },
                    },
                    {
                        "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "test"] }],
                    },
                ],
            });
        });

        it.each([
            ["a target frame and a tooltip", "_parent", "Go to the test", { "w:tooltip": "Go to the test", "w:tgtFrame": "_parent" }],
            ["a target frame without a tooltip", "_self", undefined, { "w:tgtFrame": "_self" }],
            ["an empty target frame", "", "", { "w:tooltip": "", "w:tgtFrame": "" }],
            ["no target frame when omitted", undefined, "Go to the test", { "w:tooltip": "Go to the test" }],
        ] as const)("should write %s on an internal hyperlink", (_description, targetFrame, tooltip, attributes) => {
            const hyperlink = new InternalHyperlink({ anchor: "test-id", targetFrame, tooltip, children: [new TextRun("test")] });

            expect(new Formatter().format(hyperlink)).to.deep.equal({
                "w:hyperlink": [
                    { _attr: { "w:history": 1, "w:anchor": "test-id", ...attributes } },
                    { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "test"] }] },
                ],
            });
        });

        it("should write a bookmark in a bookmark in the hyperlink as their starts, children and ends", () => {
            const inner = new Bookmark({ id: "inner", children: [new TextRun("B")] });
            const outer = new Bookmark({ id: "outer", children: [new TextRun("A"), inner] });
            const internalHyperlink = new InternalHyperlink({ children: [outer], anchor: "test-id" });

            const tree = new Formatter().format(internalHyperlink);

            // The ids come from a counter that every bookmark made so far has used
            const idOf = (bookmark: Bookmark): number => new Formatter().format(bookmark.start)["w:bookmarkStart"]._attr["w:id"];
            expect(tree).to.deep.equal({
                "w:hyperlink": [
                    { _attr: { "w:anchor": "test-id", "w:history": 1 } },
                    { "w:bookmarkStart": { _attr: { "w:name": "outer", "w:id": idOf(outer) } } },
                    { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "A"] }] },
                    { "w:bookmarkStart": { _attr: { "w:name": "inner", "w:id": idOf(inner) } } },
                    { "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "B"] }] },
                    { "w:bookmarkEnd": { _attr: { "w:id": idOf(inner) } } },
                    { "w:bookmarkEnd": { _attr: { "w:id": idOf(outer) } } },
                ],
            });
        });
    });

    it("should link a picture in the hyperlink to the bookmark", async () => {
        const document = new File({
            sections: [
                {
                    children: [
                        new Paragraph({
                            children: [
                                new InternalHyperlink({
                                    anchor: "install",
                                    children: [
                                        new ImageRun({ type: "png", data: Buffer.from(""), transformation: { width: 10, height: 10 } }),
                                    ],
                                }),
                            ],
                        }),
                    ],
                },
            ],
        });

        for (let pack = 0; pack < 2; pack++) {
            const files = unzip(await Packer.toBuffer(document));
            const xml = new DOMParser().parseFromString(textOf(files, "word/document.xml")!, "text/xml");
            const relationships = [
                ...new DOMParser()
                    .parseFromString(textOf(files, "word/_rels/document.xml.rels")!, "text/xml")
                    .getElementsByTagName("Relationship"),
            ];
            const matching = (id: string | null): readonly Element[] =>
                relationships.filter((relationship) => relationship.getAttribute("Id") === id);

            const clicks = [...xml.getElementsByTagName("a:hlinkClick")];
            expect(clicks).to.have.length(2);
            for (const click of clicks) {
                const matches = matching(click.getAttribute("r:id"));
                expect(matches).to.have.length(1);
                expect(matches[0].getAttribute("Target")).to.equal("#install");
                expect(matches[0].hasAttribute("TargetMode")).to.equal(false);
            }
        }
    });
});
