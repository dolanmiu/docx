import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { VerticalAnchor, createBodyProperties } from "./body-properties";

describe("BodyProperties", () => {
    describe("#constructor()", () => {
        it("should create with default options", () => {
            const tree = new Formatter().format(createBodyProperties());

            expect(tree).to.deep.equal({
                "wps:bodyPr": {
                    _attr: {},
                },
            });
        });

        it("should create with margins", () => {
            const tree = new Formatter().format(
                createBodyProperties({
                    margins: {
                        top: 100,
                        bottom: 200,
                        left: 300,
                        right: 400,
                    },
                }),
            );

            expect(tree).to.deep.equal({
                "wps:bodyPr": {
                    _attr: {
                        tIns: 100,
                        bIns: 200,
                        lIns: 300,
                        rIns: 400,
                    },
                },
            });
        });

        it("should write whole numbers for margins, as the schema's coordinates are integers", () => {
            const tree = new Formatter().format(createBodyProperties({ margins: { top: 100.5, bottom: 200.9, left: 300.1, right: -0.5 } }));

            expect(tree).to.deep.equal({
                "wps:bodyPr": { _attr: { tIns: 100, bIns: 200, lIns: 300, rIns: -1 } },
            });
        });

        it("should write strings for margins as given, as JavaScript callers can pass lengths", () => {
            const tree = new Formatter().format(createBodyProperties({ margins: { top: "1cm", left: "91440" } } as never));

            expect(tree).to.deep.equal({ "wps:bodyPr": { _attr: { tIns: "1cm", lIns: "91440" } } });
        });

        it("should create with vertical anchor", () => {
            const tree = new Formatter().format(
                createBodyProperties({
                    verticalAnchor: VerticalAnchor.CENTER,
                }),
            );

            expect(tree).to.deep.equal({
                "wps:bodyPr": {
                    _attr: {
                        anchor: "ctr",
                    },
                },
            });
        });

        it("should create with noAutoFit", () => {
            const tree = new Formatter().format(
                createBodyProperties({
                    noAutoFit: true,
                }),
            );

            expect(tree).to.deep.equal({
                "wps:bodyPr": [
                    {
                        _attr: {},
                    },
                    {
                        "a:noAutofit": {},
                    },
                ],
            });
        });

        it("should create with all options", () => {
            const tree = new Formatter().format(
                createBodyProperties({
                    margins: {
                        top: 10,
                        bottom: 20,
                        left: 30,
                        right: 40,
                    },
                    verticalAnchor: VerticalAnchor.BOTTOM,
                    noAutoFit: true,
                }),
            );

            expect(tree).to.deep.equal({
                "wps:bodyPr": [
                    {
                        _attr: {
                            tIns: 10,
                            bIns: 20,
                            lIns: 30,
                            rIns: 40,
                            anchor: "b",
                        },
                    },
                    {
                        "a:noAutofit": {},
                    },
                ],
            });
        });
    });
});
