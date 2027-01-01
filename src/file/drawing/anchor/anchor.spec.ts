import { afterEach, assert, beforeEach, describe, expect, it, vi } from "vitest";

import { Formatter } from "@export/formatter";
import * as convenienceFunctions from "@util/convenience-functions";
import { Document, ImageRun, Packer, Paragraph } from "docx";
import { Utility } from "tests/utility";
import { textOf, unzip } from "tests/zip";

import type { IDrawingOptions } from "../drawing";
import { TextWrappingType } from "../text-wrap";
import { Anchor } from "./anchor";

const createAnchor = (drawingOptions: IDrawingOptions): Anchor =>
    new Anchor({
        mediaData: {
            type: "png",
            fileName: "test.png",
            data: Buffer.from(""),
            transformation: {
                pixels: {
                    x: 0,
                    y: 0,
                },
                emus: {
                    x: 0,
                    y: 0,
                },
            },
        },
        transform: {
            pixels: {
                x: 100,
                y: 100,
            },
            emus: {
                x: 100 * 9525,
                y: 100 * 9525,
            },
        },
        drawingOptions,
    });

describe("Anchor", () => {
    beforeEach(() => {
        vi.spyOn(convenienceFunctions, "docPropertiesUniqueNumericId").mockReturnValue(1);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    let anchor: Anchor;

    describe("#constructor()", () => {
        it("should create a Drawing with correct root key", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            assert.equal(newJson.rootKey, "wp:anchor");
            assert.equal(newJson.root.length, 10);
        });

        it("should create a Drawing with all default options", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            assert.equal(newJson.root.length, 10);

            const anchorAttributes = newJson.root[0].root;
            assert.include(anchorAttributes, {
                distT: 0,
                distB: 0,
                distL: 0,
                distR: 0,
                simplePos: "0",
                allowOverlap: "1",
                behindDoc: "0",
                locked: "0",
                layoutInCell: "1",
                relativeHeight: 952500,
            });

            // 1: simple pos
            assert.equal(newJson.root[1].rootKey, "wp:simplePos");

            // 2: horizontal position
            const horizontalPosition = newJson.root[2];
            assert.equal(horizontalPosition.rootKey, "wp:positionH");

            assert.equal(horizontalPosition.root[1].rootKey, "wp:posOffset");
            assert.include(horizontalPosition.root[1].root[0], 0);

            // 3: vertical position
            const verticalPosition = newJson.root[3];
            assert.equal(verticalPosition.rootKey, "wp:positionV");

            assert.equal(verticalPosition.root[1].rootKey, "wp:posOffset");
            assert.include(verticalPosition.root[1].root[0], 0);

            // 4: extent
            const extent = newJson.root[4];
            assert.equal(extent.rootKey, "wp:extent");

            // 5: effect extent
            const effectExtent = newJson.root[5];
            assert.equal(effectExtent.rootKey, "wp:effectExtent");

            // 6 text wrap: none
            const textWrap = newJson.root[6];
            assert.equal(textWrap.rootKey, "wp:wrapNone");

            // 7: doc properties
            const docProperties = newJson.root[7];
            assert.equal(docProperties.rootKey, "wp:docPr");

            // 8: graphic frame properties
            const graphicFrame = newJson.root[8];
            assert.equal(graphicFrame.rootKey, "wp:cNvGraphicFramePr");

            // 9: graphic
            const graphic = newJson.root[9];
            assert.equal(graphic.rootKey, "a:graphic");
        });

        it("should create a Drawing with square text wrapping", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    wrap: {
                        type: TextWrappingType.SQUARE,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            assert.equal(newJson.root.length, 10);

            // 6 text wrap: square
            const textWrap = newJson.root[6];
            assert.equal(textWrap.rootKey, "wp:wrapSquare");
        });

        it("should create a Drawing with no text wrapping", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    wrap: {
                        type: TextWrappingType.NONE,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            assert.equal(newJson.root.length, 10);

            const textWrap = newJson.root[6];
            assert.equal(textWrap.rootKey, "wp:wrapNone");
        });

        it("should create a Drawing with tight text wrapping", () => {
            anchor = createAnchor({
                floating: {
                    horizontalPosition: {
                        offset: 0,
                    },
                    verticalPosition: {
                        offset: 0,
                    },
                    wrap: {
                        type: TextWrappingType.TIGHT,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            assert.equal(newJson.root.length, 10);

            const textWrap = newJson.root[6];
            assert.equal(textWrap.rootKey, "wp:wrapTight");
        });

        it("should create a Drawing with through text wrapping", () => {
            anchor = createAnchor({
                floating: {
                    horizontalPosition: {
                        offset: 0,
                    },
                    verticalPosition: {
                        offset: 0,
                    },
                    wrap: {
                        type: TextWrappingType.THROUGH,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            assert.equal(newJson.root.length, 10);

            const textWrap = newJson.root[6];
            assert.equal(textWrap.rootKey, "wp:wrapThrough");
        });

        it("should create a Drawing with top and bottom text wrapping", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    wrap: {
                        type: TextWrappingType.TOP_AND_BOTTOM,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            assert.equal(newJson.root.length, 10);

            const textWrap = newJson.root[6];
            assert.equal(textWrap.rootKey, "wp:wrapTopAndBottom");
        });

        it("should create a Drawing with a margin", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    margins: {
                        top: 10,
                        left: 10,
                        bottom: 10,
                        right: 10,
                    },
                },
            });
            const newJson = Utility.jsonify(anchor);
            const anchorAttributes = newJson.root[0].root;
            assert.include(anchorAttributes, {
                distT: 10,
                distB: 10,
                distL: 10,
                distR: 10,
            });
        });

        it("should create a Drawing with a default margin", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    margins: {},
                },
            });
            const newJson = Utility.jsonify(anchor);
            const anchorAttributes = newJson.root[0].root;
            assert.include(anchorAttributes, {
                distT: 0,
                distB: 0,
                distL: 0,
                distR: 0,
            });
        });

        it("should create a Drawing with allowOverlap being false", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    allowOverlap: false,
                },
            });
            const newJson = Utility.jsonify(anchor);
            const anchorAttributes = newJson.root[0].root;
            assert.include(anchorAttributes, {
                allowOverlap: "0",
            });
        });

        it("should create a Drawing with behindDocument being true", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    behindDocument: true,
                },
            });
            const newJson = Utility.jsonify(anchor);
            const anchorAttributes = newJson.root[0].root;
            assert.include(anchorAttributes, {
                behindDoc: "1",
            });
        });

        it("should create a Drawing with locked being true", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    lockAnchor: true,
                },
            });
            const newJson = Utility.jsonify(anchor);
            const anchorAttributes = newJson.root[0].root;
            assert.include(anchorAttributes, {
                locked: "1",
            });
        });

        it("should create a Drawing with locked being false", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    layoutInCell: false,
                },
            });
            const newJson = Utility.jsonify(anchor);
            const anchorAttributes = newJson.root[0].root;
            assert.include(anchorAttributes, {
                layoutInCell: "0",
            });
        });

        it("should create a Drawing with a certain z-index", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    zIndex: 120,
                },
            });
            const newJson = Utility.jsonify(anchor);
            const anchorAttributes = newJson.root[0].root;

            assert.include(anchorAttributes, {
                relativeHeight: 122,
            });
        });

        describe("effect extent", () => {
            const floating = { verticalPosition: { offset: 0 }, horizontalPosition: { offset: 0 } };
            const outline = { type: "solidFill", solidFillType: "rgb", value: "000000" } as const;
            const effectExtentOf = (options: IDrawingOptions): unknown =>
                new Formatter().format(createAnchor({ floating, ...options }))["wp:anchor"][5]["wp:effectExtent"]._attr;

            it("should use twice the outline width on each side", () => {
                expect(effectExtentOf({ outline: { ...outline, width: 12700 } })).to.deep.equal({
                    t: 25400,
                    r: 25400,
                    b: 25400,
                    l: 25400,
                });
            });

            it("should use twice the default outline width when no width is given", () => {
                expect(effectExtentOf({ outline })).to.deep.equal({ t: 19050, r: 19050, b: 19050, l: 19050 });
            });

            it("should use an explicit effect extent even with an outline", () => {
                expect(effectExtentOf({ outline, effectExtent: { top: 0, right: 200, bottom: 300, left: 400 } })).to.deep.equal({
                    t: 0,
                    r: 200,
                    b: 300,
                    l: 400,
                });
            });

            it("should write zero effect extent without an outline", () => {
                expect(effectExtentOf({})).to.deep.equal({ t: 0, r: 0, b: 0, l: 0 });
            });

            it("should write the outline's effect extent for a floating ImageRun", async () => {
                const image = {
                    type: "png",
                    data: Buffer.from(
                        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=",
                        "base64",
                    ),
                    transformation: { width: 100, height: 100 },
                    outline: { ...outline, width: 12700 },
                } as const;
                const document = new Document({
                    sections: [
                        {
                            children: [
                                new Paragraph({
                                    children: [
                                        new ImageRun(image),
                                        new ImageRun({ ...image, floating: { ...floating, wrap: { type: TextWrappingType.SQUARE } } }),
                                    ],
                                }),
                            ],
                        },
                    ],
                });
                const xml = textOf(unzip(await Packer.toBuffer(document)), "word/document.xml");
                const inlineXml = xml?.match(/<wp:inline\b.*?<\/wp:inline>/s)?.[0];
                const anchorXml = xml?.match(/<wp:anchor\b.*?<\/wp:anchor>/s)?.[0];
                const extent = '<wp:effectExtent t="25400" r="25400" b="25400" l="25400"/>';

                expect(inlineXml?.match(/<wp:effectExtent\b[^>]*\/>/)?.[0]).to.equal(extent);
                expect(anchorXml?.match(/<wp:effectExtent\b[^>]*\/>/)?.[0]).to.equal(extent);
            });
        });

        describe("z-index", () => {
            const position = { verticalPosition: { offset: 0 }, horizontalPosition: { offset: 0 } };
            const relativeHeightOf = (zIndex: number): unknown =>
                new Formatter().format(createAnchor({ floating: { ...position, zIndex } }))["wp:anchor"][0]._attr.relativeHeight;

            it.each([
                [0, 2],
                [1, 3],
                [2, 4],
            ])(
                "should write z-index %i as %i, as Word draws a relativeHeight of 0 or 1 in front of the others",
                (zIndex, relativeHeight) => {
                    expect(relativeHeightOf(zIndex)).to.equal(relativeHeight);
                },
            );

            it.each([4294967293, 4294967294, 4294967295, 4294967296])(
                "should write z-index %i as 4294967295, as a relativeHeight is an unsigned 32-bit integer",
                (zIndex) => {
                    expect(relativeHeightOf(zIndex)).to.equal(4294967295);
                },
            );

            it.each([
                ["0", 2],
                ["1", 3],
                ["11", 13],
            ])(
                'should write a z-index given as "%s" as %i, as the number would be, so strings and numbers keep their order',
                (zIndex, relativeHeight) => {
                    expect(relativeHeightOf(zIndex as never)).to.equal(relativeHeight);
                },
            );

            it("should write a z-index which is not a number as given", () => {
                expect(relativeHeightOf("front" as never)).to.equal("front");
            });

            it("should write a negative z-index as given, as 2 more than -1 or -2 is 1 or 0", () => {
                expect(relativeHeightOf(-1)).to.equal(-1);
            });
        });

        describe("whole numbers", () => {
            const position = { verticalPosition: { offset: 0 }, horizontalPosition: { offset: 0 } };
            const margins = { top: 114300.1, bottom: 114300.2, left: 114300.3, right: 114300.4 };

            it("should write whole numbers for margins and z-index, as the schema's are integers", () => {
                const tree = new Formatter().format(createAnchor({ floating: { ...position, margins, zIndex: 10.5 } }));

                expect(tree["wp:anchor"][0]._attr).to.include({
                    distT: 114300,
                    distB: 114300,
                    distL: 114300,
                    distR: 114300,
                    relativeHeight: 12,
                });
            });

            it("should write a margin given as a string as given, and read a z-index given as one as the number", () => {
                const tree = new Formatter().format(
                    createAnchor({ floating: { ...position, margins: { top: "114300" }, zIndex: "10" } } as never),
                );

                expect(tree["wp:anchor"][0]._attr).to.include({ distT: "114300", distB: 0, relativeHeight: 12 });
            });

            it.each([
                [
                    TextWrappingType.SQUARE,
                    "wp:wrapSquare",
                    { wrapText: "bothSides", distT: 114300, distB: 114300, distL: 114300, distR: 114300 },
                ],
                [TextWrappingType.TIGHT, "wp:wrapTight", { wrapText: "bothSides", distL: 114300, distR: 114300 }],
                [TextWrappingType.THROUGH, "wp:wrapThrough", { wrapText: "bothSides", distL: 114300, distR: 114300 }],
                [TextWrappingType.TOP_AND_BOTTOM, "wp:wrapTopAndBottom", { distT: 114300, distB: 114300 }],
            ])("should write whole numbers for the margins of text wrapping %s", (type, name, attributes) => {
                const tree = new Formatter().format(createAnchor({ floating: { ...position, margins, wrap: { type } } }));
                const wrap = tree["wp:anchor"][6][name];

                expect((wrap[0] ?? wrap)._attr).to.deep.equal(attributes);
            });
        });

        it("should create a Drawing with doc properties", () => {
            anchor = createAnchor({
                floating: {
                    verticalPosition: {
                        offset: 0,
                    },
                    horizontalPosition: {
                        offset: 0,
                    },
                    zIndex: 120,
                },
                docProperties: {
                    name: "test",
                    description: "test",
                    title: "test",
                },
            });
            const tree = new Formatter().format(anchor);
            expect(tree).to.deep.equal({
                "wp:anchor": [
                    {
                        _attr: {
                            allowOverlap: "1",
                            behindDoc: "0",
                            distB: 0,
                            distL: 0,
                            distR: 0,
                            distT: 0,
                            layoutInCell: "1",
                            locked: "0",
                            relativeHeight: 122,
                            simplePos: "0",
                        },
                    },
                    {
                        "wp:simplePos": {
                            _attr: {
                                x: 0,
                                y: 0,
                            },
                        },
                    },
                    {
                        "wp:positionH": [
                            {
                                _attr: {
                                    relativeFrom: "page",
                                },
                            },
                            {
                                "wp:posOffset": ["0"],
                            },
                        ],
                    },
                    {
                        "wp:positionV": [
                            {
                                _attr: {
                                    relativeFrom: "page",
                                },
                            },
                            {
                                "wp:posOffset": ["0"],
                            },
                        ],
                    },
                    {
                        "wp:extent": {
                            _attr: {
                                cx: 952500,
                                cy: 952500,
                            },
                        },
                    },
                    {
                        "wp:effectExtent": {
                            _attr: {
                                b: 0,
                                l: 0,
                                r: 0,
                                t: 0,
                            },
                        },
                    },
                    {
                        "wp:wrapNone": {},
                    },
                    {
                        "wp:docPr": {
                            _attr: {
                                descr: "test",
                                id: 1,
                                name: "test",
                                title: "test",
                            },
                        },
                    },
                    {
                        "wp:cNvGraphicFramePr": [
                            {
                                "a:graphicFrameLocks": {
                                    _attr: {
                                        noChangeAspect: 1,
                                        "xmlns:a": "http://schemas.openxmlformats.org/drawingml/2006/main",
                                    },
                                },
                            },
                        ],
                    },
                    {
                        "a:graphic": [
                            {
                                _attr: {
                                    "xmlns:a": "http://schemas.openxmlformats.org/drawingml/2006/main",
                                },
                            },
                            {
                                "a:graphicData": [
                                    {
                                        _attr: {
                                            uri: "http://schemas.openxmlformats.org/drawingml/2006/picture",
                                        },
                                    },
                                    {
                                        "pic:pic": [
                                            {
                                                _attr: {
                                                    "xmlns:pic": "http://schemas.openxmlformats.org/drawingml/2006/picture",
                                                },
                                            },
                                            {
                                                "pic:nvPicPr": [
                                                    {
                                                        "pic:cNvPr": {
                                                            _attr: {
                                                                descr: "",
                                                                id: 0,
                                                                name: "",
                                                            },
                                                        },
                                                    },
                                                    {
                                                        "pic:cNvPicPr": [
                                                            {
                                                                "a:picLocks": {
                                                                    _attr: {
                                                                        noChangeArrowheads: 1,
                                                                        noChangeAspect: 1,
                                                                    },
                                                                },
                                                            },
                                                        ],
                                                    },
                                                ],
                                            },
                                            {
                                                "pic:blipFill": [
                                                    {
                                                        "a:blip": {
                                                            _attr: {
                                                                cstate: "none",
                                                                "r:embed": "rId{test.png}",
                                                            },
                                                        },
                                                    },
                                                    {
                                                        "a:srcRect": {},
                                                    },
                                                    {
                                                        "a:stretch": [
                                                            {
                                                                "a:fillRect": {},
                                                            },
                                                        ],
                                                    },
                                                ],
                                            },
                                            {
                                                "pic:spPr": [
                                                    {
                                                        _attr: {
                                                            bwMode: "auto",
                                                        },
                                                    },
                                                    {
                                                        "a:xfrm": [
                                                            {
                                                                _attr: {},
                                                            },
                                                            {
                                                                "a:off": {
                                                                    _attr: {
                                                                        x: 0,
                                                                        y: 0,
                                                                    },
                                                                },
                                                            },
                                                            {
                                                                "a:ext": {
                                                                    _attr: {
                                                                        cx: 952500,
                                                                        cy: 952500,
                                                                    },
                                                                },
                                                            },
                                                        ],
                                                    },
                                                    {
                                                        "a:prstGeom": [
                                                            {
                                                                _attr: {
                                                                    prst: "rect",
                                                                },
                                                            },
                                                            {
                                                                "a:avLst": {},
                                                            },
                                                        ],
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });
    });
});
