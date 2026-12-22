import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { HorizontalPositionAlign, VerticalPositionAlign } from "@file/shared";

import { FrameAnchorType, createFrameProperties } from "./frame-properties";

describe("createFrameProperties", () => {
    it("should create", () => {
        const currentFrameProperties = createFrameProperties({
            type: "absolute",
            position: {
                x: 1000,
                y: 3000,
            },
            width: 4000,
            height: 1000,
            anchor: {
                horizontal: FrameAnchorType.MARGIN,
                vertical: FrameAnchorType.MARGIN,
            },
        });

        const tree = new Formatter().format(currentFrameProperties);
        expect(tree).to.deep.equal({
            "w:framePr": {
                _attr: {
                    "w:h": 1000,
                    "w:hAnchor": "margin",
                    "w:vAnchor": "margin",
                    "w:w": 4000,
                    "w:x": 1000,
                    "w:y": 3000,
                },
            },
        });
    });

    it("should omit width and height when they are not set", () => {
        const currentFrameProperties = createFrameProperties({
            type: "alignment",
            alignment: {
                x: HorizontalPositionAlign.RIGHT,
                y: VerticalPositionAlign.TOP,
            },
            anchor: {
                horizontal: FrameAnchorType.MARGIN,
                vertical: FrameAnchorType.TEXT,
            },
        });

        const tree = new Formatter().format(currentFrameProperties);
        expect(tree).to.deep.equal({
            "w:framePr": {
                _attr: {
                    "w:hAnchor": "margin",
                    "w:vAnchor": "text",
                    "w:xAlign": "right",
                    "w:yAlign": "top",
                },
            },
        });
    });

    it("should create with the space attribute", () => {
        const currentFrameProperties = createFrameProperties({
            type: "absolute",
            position: {
                x: 1000,
                y: 3000,
            },
            width: 4000,
            height: 1000,
            anchor: {
                horizontal: FrameAnchorType.MARGIN,
                vertical: FrameAnchorType.MARGIN,
            },
            space: {
                horizontal: 100,
                vertical: 200,
            },
        });

        const tree = new Formatter().format(currentFrameProperties);
        expect(tree).to.deep.equal({
            "w:framePr": {
                _attr: {
                    "w:h": 1000,
                    "w:hAnchor": "margin",
                    "w:vAnchor": "margin",
                    "w:w": 4000,
                    "w:x": 1000,
                    "w:y": 3000,
                    "w:hSpace": 100,
                    "w:vSpace": 200,
                },
            },
        });
    });

    it("should write whole numbers, as the schema's twips are integers", () => {
        const currentFrameProperties = createFrameProperties({
            type: "absolute",
            position: {
                x: 1000.5,
                y: -300.5,
            },
            width: 4000.7,
            height: 1000.2,
            anchor: {
                horizontal: FrameAnchorType.MARGIN,
                vertical: FrameAnchorType.MARGIN,
            },
            space: {
                horizontal: 100.9,
                vertical: 200.1,
            },
            lines: 3.5,
        });

        const tree = new Formatter().format(currentFrameProperties);
        expect(tree).to.deep.equal({
            "w:framePr": {
                _attr: {
                    "w:h": 1000,
                    "w:hAnchor": "margin",
                    "w:vAnchor": "margin",
                    "w:w": 4000,
                    "w:x": 1000,
                    "w:y": -301,
                    "w:hSpace": 100,
                    "w:vSpace": 200,
                    "w:lines": 3,
                },
            },
        });
    });

    it("should write strings as given, as JavaScript callers can pass them", () => {
        const currentFrameProperties = createFrameProperties({
            type: "absolute",
            position: { x: "1000", y: "-1cm" },
            width: "4000",
            height: "2in",
            anchor: {
                horizontal: FrameAnchorType.MARGIN,
                vertical: FrameAnchorType.MARGIN,
            },
            space: { horizontal: "100", vertical: "5pt" },
            lines: "3",
        } as never);

        const tree = new Formatter().format(currentFrameProperties);
        expect(tree).to.deep.equal({
            "w:framePr": {
                _attr: {
                    "w:h": "2in",
                    "w:hAnchor": "margin",
                    "w:vAnchor": "margin",
                    "w:w": "4000",
                    "w:x": "1000",
                    "w:y": "-1cm",
                    "w:hSpace": "100",
                    "w:vSpace": "5pt",
                    "w:lines": "3",
                },
            },
        });
    });

    it("should create without x and y", () => {
        const currentFrameProperties = createFrameProperties({
            type: "alignment",
            width: 4000,
            height: 1000,
            anchor: {
                horizontal: FrameAnchorType.MARGIN,
                vertical: FrameAnchorType.MARGIN,
            },
            alignment: {
                x: HorizontalPositionAlign.CENTER,
                y: VerticalPositionAlign.TOP,
            },
            space: {
                horizontal: 100,
                vertical: 200,
            },
        });

        const tree = new Formatter().format(currentFrameProperties);
        expect(tree).to.deep.equal({
            "w:framePr": {
                _attr: {
                    "w:h": 1000,
                    "w:hAnchor": "margin",
                    "w:vAnchor": "margin",
                    "w:w": 4000,
                    "w:xAlign": "center",
                    "w:yAlign": "top",
                    "w:hSpace": 100,
                    "w:vSpace": 200,
                },
            },
        });
    });

    it("should create without alignments", () => {
        const currentFrameProperties = createFrameProperties({
            type: "absolute",
            position: {
                x: 1000,
                y: 3000,
            },
            width: 4000,
            height: 1000,
            anchor: {
                horizontal: FrameAnchorType.MARGIN,
                vertical: FrameAnchorType.MARGIN,
            },
            space: {
                horizontal: 100,
                vertical: 200,
            },
        });

        const tree = new Formatter().format(currentFrameProperties);
        expect(tree).to.deep.equal({
            "w:framePr": {
                _attr: {
                    "w:h": 1000,
                    "w:hAnchor": "margin",
                    "w:vAnchor": "margin",
                    "w:w": 4000,
                    "w:x": 1000,
                    "w:y": 3000,
                    "w:hSpace": 100,
                    "w:vSpace": 200,
                },
            },
        });
    });
});
