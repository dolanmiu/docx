import type { TextWrappingType } from "@file/drawing/text-wrap";
import { BuilderElement, type XmlComponent } from "@file/xml-components";
import { OnOffElement } from "@file/xml-components/simple-elements";
import { wholeNumber } from "@util/values";

/**
 * @publicApi
 */
export enum VerticalAnchor {
    CENTER = "ctr",
    TOP = "t",
    BOTTOM = "b",
}

export type IBodyPropertiesOptions = {
    readonly wrap?: (typeof TextWrappingType)[keyof typeof TextWrappingType];
    readonly verticalAnchor?: VerticalAnchor;
    readonly margins?: {
        readonly top?: number;
        readonly bottom?: number;
        readonly left?: number;
        readonly right?: number;
    };
    readonly noAutoFit?: boolean;
};

export const createBodyProperties = (options: IBodyPropertiesOptions = {}): XmlComponent =>
    new BuilderElement<{
        readonly lIns?: number;
        readonly rIns?: number;
        readonly tIns?: number;
        readonly bIns?: number;
        readonly anchor?: VerticalAnchor;
    }>({
        name: "wps:bodyPr",
        attributes: {
            lIns: { key: "lIns", value: wholeNumber(options.margins?.left) },
            rIns: { key: "rIns", value: wholeNumber(options.margins?.right) },
            tIns: { key: "tIns", value: wholeNumber(options.margins?.top) },
            bIns: { key: "bIns", value: wholeNumber(options.margins?.bottom) },
            anchor: { key: "anchor", value: options.verticalAnchor },
        },
        children: [...(options.noAutoFit ? [new OnOffElement("a:noAutofit", options.noAutoFit)] : [])],
    });
