/**
 * Content control properties module for WordprocessingML documents.
 *
 * Reference: http://www.datypic.com/sc/ooxml/e-w_sdtPr-1.html
 *
 * @module
 */
import { StructuredDocumentTagProperties } from "@file/table-of-contents/sdt-properties";
import { BuilderElement, OnOffElement, StringValueElement, type XmlComponent } from "@file/xml-components";
import { dateTimeValue } from "@util/values";

/**
 * What can't be done to a content control in Word (ST_Lock).
 *
 * @publicApi
 */
export const ContentControlLock = {
    /** The content control can't be deleted. What is in it can be edited */
    CONTROL: "sdtLocked",
    /** What is in the content control can't be edited. The content control can be deleted */
    CONTENT: "contentLocked",
    /** The content control can't be deleted, nor what is in it edited */
    CONTROL_AND_CONTENT: "sdtContentLocked",
} as const;

/** An item of the list of a content control */
export type IContentControlListItem = {
    /** The text shown in the list, and in the document when the item is chosen */
    readonly text: string;
    /** The value the item stands for, which is unique in the list. The text by default */
    readonly value?: string;
};

/** What a content control can hold, and how it is filled in */
export type ContentControlTypeOptions =
    | {
          /** Any content, which is what a content control holds by default */
          readonly type?: "richText";
      }
    | {
          /** Text with one format, and nothing else, such as a link or a picture */
          readonly type: "text";
          /** Whether the text can have line breaks */
          readonly multiLine?: boolean;
      }
    | {
          /** A date, picked from a calendar */
          readonly type: "date";
          /** The date picked. The content control's `children` are the text it is shown as */
          readonly date?: Date;
          /** How a date picked in Word is written, such as `yyyy-MM-dd` */
          readonly dateFormat?: string;
          /** The language a date picked in Word is written in, such as `en-US` */
          readonly language?: string;
      }
    | {
          /** One of a list of items, or with `comboBox`, any text too */
          readonly type: "comboBox" | "dropDownList";
          readonly items: readonly IContentControlListItem[];
      };

export type IContentControlPropertiesOptions = {
    /** The title Word shows on the content control */
    readonly alias?: string;
    /** A name for programs to find the content control by, which Word doesn't show in the document */
    readonly tag?: string;
    /** What can't be done to the content control in Word */
    readonly lock?: (typeof ContentControlLock)[keyof typeof ContentControlLock];
    /** Whether what is in the content control is a placeholder, such as "Enter your name", which is replaced when it is filled in */
    readonly showingPlaceholder?: boolean;
    /** Whether the content control is removed once what is in it is edited, leaving what is in it */
    readonly temporary?: boolean;
} & ContentControlTypeOptions;

const createType = (options: ContentControlTypeOptions): XmlComponent => {
    switch (options.type) {
        case "text":
            return new BuilderElement<{ readonly multiLine?: boolean }>({
                name: "w:text",
                attributes: { multiLine: { key: "w:multiLine", value: options.multiLine } },
            });
        case "date":
            return new BuilderElement<{ readonly fullDate?: string }>({
                name: "w:date",
                attributes: {
                    fullDate: { key: "w:fullDate", value: options.date === undefined ? undefined : dateTimeValue(options.date) },
                },
                children: [
                    ...(options.dateFormat === undefined ? [] : [new StringValueElement("w:dateFormat", options.dateFormat)]),
                    ...(options.language === undefined ? [] : [new StringValueElement("w:lid", options.language)]),
                ],
            });
        case "comboBox":
        case "dropDownList":
            return new BuilderElement({
                name: `w:${options.type}`,
                children: options.items.map(
                    ({ text, value = text }) =>
                        new BuilderElement({
                            name: "w:listItem",
                            attributes: { text: { key: "w:displayText", value: text }, value: { key: "w:value", value } },
                        }),
                ),
            });
        default:
            return new BuilderElement({ name: "w:richText" });
    }
};

/** The properties of a content control (CT_SdtPr) */
export const createContentControlProperties = (options: IContentControlPropertiesOptions): XmlComponent => {
    const properties = new StructuredDocumentTagProperties(options.alias);
    if (options.tag !== undefined) {
        properties.addChildElement(new StringValueElement("w:tag", options.tag));
    }
    if (options.lock !== undefined) {
        properties.addChildElement(new StringValueElement("w:lock", options.lock));
    }
    if (options.temporary !== undefined) {
        properties.addChildElement(new OnOffElement("w:temporary", options.temporary));
    }
    if (options.showingPlaceholder !== undefined) {
        properties.addChildElement(new OnOffElement("w:showingPlcHdr", options.showingPlaceholder));
    }
    properties.addChildElement(createType(options));
    return properties;
};
