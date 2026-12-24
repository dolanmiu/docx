import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { createInline } from "./inline";

describe("Inline", () => {
    it("should create with default effect extent", () => {
        const tree = new Formatter().format(
            createInline({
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
                        x: 100,
                        y: 100,
                    },
                },
                docProperties: {
                    name: "test",
                    description: "test",
                    title: "test",
                },
                outline: { type: "solidFill", solidFillType: "rgb", value: "FFFFFF" },
            }),
        );

        expect(tree).toStrictEqual({
            "wp:inline": expect.arrayContaining([
                {
                    "wp:effectExtent": {
                        _attr: {
                            b: 19050,
                            l: 19050,
                            r: 19050,
                            t: 19050,
                        },
                    },
                },
            ]),
        });
    });

    it("should write whole numbers for the effect extent of an outline whose width isn't one", () => {
        const transform = { pixels: { x: 100, y: 100 }, emus: { x: 952500, y: 952500 } };
        const tree = new Formatter().format(
            createInline({
                mediaData: { type: "png", fileName: "test.png", data: Buffer.from(""), transformation: transform },
                transform,
                outline: { type: "noFill", width: 12700.7 },
            }),
        );

        expect(tree["wp:inline"][2]).to.deep.equal({ "wp:effectExtent": { _attr: { t: 25401, r: 25401, b: 25401, l: 25401 } } });
    });
});
