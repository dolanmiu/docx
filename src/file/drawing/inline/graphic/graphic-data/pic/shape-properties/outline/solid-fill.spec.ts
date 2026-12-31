import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { SchemeColor } from "./scheme-color";
import { createSolidFill } from "./solid-fill";

describe("createSolidFill", () => {
    it("should create of rgb", () => {
        const tree = new Formatter().format(createSolidFill({ type: "rgb", value: "FFFFFF" }));
        expect(tree).to.deep.equal({
            "a:solidFill": [
                {
                    "a:srgbClr": {
                        _attr: {
                            val: "FFFFFF",
                        },
                    },
                },
            ],
        });
    });

    it("should write a color without the # it's given with, as ST_HexColorRGB has no place for one", () => {
        const tree = new Formatter().format(createSolidFill({ type: "rgb", value: "#1f4E79" }));
        expect(tree).to.deep.equal({ "a:solidFill": [{ "a:srgbClr": { _attr: { val: "1f4E79" } } }] });
    });

    it.each(["red", "#F00", "FF0000FF", "##FF0000", "", "auto"])("should throw for %j, which isn't a 6-digit hex color", (value) => {
        expect(() => createSolidFill({ type: "rgb", value })).to.throw("Expected 6 digit hex value");
    });

    it("should create of scheme", () => {
        const tree = new Formatter().format(createSolidFill({ type: "scheme", value: SchemeColor.TX1 }));
        expect(tree).to.deep.equal({
            "a:solidFill": [
                {
                    "a:schemeClr": {
                        _attr: {
                            val: "tx1",
                        },
                    },
                },
            ],
        });
    });
});
