/**
 * Multiple pages module for WordprocessingML documents.
 *
 * How a document's pages are printed and bound, as Word's Page Setup offers it under Margins > Pages > Multiple pages:
 * one to a page, with mirrored margins for pages printed on both sides, two to a sheet, or folded as a booklet.
 *
 * Reference: ISO/IEC 29500-1 17.15.1.57 (mirrorMargins), 17.15.1.68 (printTwoOnOne), 17.15.1.11 to 17.15.1.13
 * (bookFoldPrinting, bookFoldPrintingSheets, bookFoldRevPrinting)
 *
 * @module
 */
import { NumberValueElement, OnOffElement, type XmlComponent } from "@file/xml-components";
import { wholeNumber } from "@util/values";

/**
 * How a document's pages are printed, as Word's Page Setup offers it under Margins > Pages > Multiple pages.
 *
 * @publicApi
 */
export const MultiplePagesType = {
    /**
     * ## Normal
     *
     * Each page printed on a sheet of its own, with the same margins on every page. Word's default, which writes nothing.
     */
    NORMAL: "normal",
    /**
     * ## Mirror margins
     *
     * Pages printed on both sides of the paper, facing each other, as in a book. The left margin and the gutter are on
     * the inside of each page: on the left of odd pages and on the right of even ones (`w:mirrorMargins`).
     */
    MIRROR_MARGINS: "mirrorMargins",
    /**
     * ## 2 pages per sheet
     *
     * Two pages printed on each sheet of paper, one above the other on a sheet the right way up (`w:printTwoOnOne`).
     * Word for Windows prints each page on half of the section's page size, and Word for Mac on the whole of it.
     */
    TWO_PAGES_PER_SHEET: "twoPagesPerSheet",
    /**
     * ## Book fold
     *
     * Pages printed two to each side of a sheet, in the order that makes a booklet when the sheets are folded in half
     * (`w:bookFoldPrinting`). Word for Windows prints each page on half of the section's page size, which it turns
     * sideways, and Word for Mac on the whole of it.
     */
    BOOK_FOLD: "bookFold",
    /**
     * ## Reverse book fold
     *
     * A booklet folded the other way round, for text that runs from right to left (`w:bookFoldRevPrinting`). Word for
     * Windows only offers it when a language written from right to left is turned on, and Word for Mac doesn't offer it.
     */
    REVERSE_BOOK_FOLD: "reverseBookFold",
} as const;

/**
 * Options for how a document's pages are printed, as Word's Page Setup offers them under Margins > Pages.
 *
 * @see {@link MultiplePagesType}
 */
export type IMultiplePagesOptions = {
    /** How the pages are printed: one to a page, with mirrored margins, two to a sheet, or folded as a booklet */
    readonly type: (typeof MultiplePagesType)[keyof typeof MultiplePagesType];
    /**
     * For a book fold, the number of pages in each booklet, from Word's "Sheets per booklet": a multiple of 4, as each
     * sheet folded in half holds four pages. A long document is printed as several booklets of this many pages, to be
     * bound one after another. Without it, all the pages are in one booklet (`w:bookFoldPrintingSheets`)
     */
    readonly sheetsPerBooklet?: number;
};

/**
 * The settings that say how a document's pages are printed, in the order the schema has them in `CT_Settings`, each
 * after the setting given beside it: `w:mirrorMargins` after `w:saveFormsData`, `w:bookFoldRevPrinting`,
 * `w:bookFoldPrinting` and `w:bookFoldPrintingSheets` after `w:evenAndOddHeaders`, and `w:printTwoOnOne` after
 * `w:characterSpacingControl`.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Settings">
 *   <xsd:sequence>
 *     <xsd:element name="mirrorMargins" type="CT_OnOff" minOccurs="0"/>
 *     <!-- ... -->
 *     <xsd:element name="evenAndOddHeaders" type="CT_OnOff" minOccurs="0"/>
 *     <xsd:element name="bookFoldRevPrinting" type="CT_OnOff" minOccurs="0"/>
 *     <xsd:element name="bookFoldPrinting" type="CT_OnOff" minOccurs="0"/>
 *     <xsd:element name="bookFoldPrintingSheets" type="CT_DecimalNumber" minOccurs="0"/>
 *     <!-- ... -->
 *     <xsd:element name="printTwoOnOne" type="CT_OnOff" minOccurs="0"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @internal
 */
export const createMultiplePages = ({
    type,
    sheetsPerBooklet,
}: IMultiplePagesOptions): {
    readonly mirrorMargins: readonly XmlComponent[];
    readonly bookFold: readonly XmlComponent[];
    readonly twoPagesPerSheet: readonly XmlComponent[];
} => {
    const bookFold = type === MultiplePagesType.BOOK_FOLD || type === MultiplePagesType.REVERSE_BOOK_FOLD;
    return {
        mirrorMargins: type === MultiplePagesType.MIRROR_MARGINS ? [new OnOffElement("w:mirrorMargins", true)] : [],
        bookFold: bookFold
            ? [
                  new OnOffElement(type === MultiplePagesType.BOOK_FOLD ? "w:bookFoldPrinting" : "w:bookFoldRevPrinting", true),
                  ...(sheetsPerBooklet === undefined
                      ? []
                      : [new NumberValueElement("w:bookFoldPrintingSheets", wholeNumber(sheetsPerBooklet))]),
              ]
            : [],
        twoPagesPerSheet: type === MultiplePagesType.TWO_PAGES_PER_SHEET ? [new OnOffElement("w:printTwoOnOne", true)] : [],
    };
};
