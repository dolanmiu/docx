/**
 * Table style module for WordprocessingML documents.
 *
 * Table styles define the formatting of whole tables, such as their borders and cell margins, and of the text in them.
 *
 * Reference: ISO/IEC 29500-1, §17.7.6 (Table Styles)
 *
 * @module
 */
import { type AlignmentType, type IParagraphStylePropertiesOptions, ParagraphProperties, createAlignment } from "@file/paragraph";
import { type IRunStylePropertiesOptions, RunProperties } from "@file/paragraph/run/properties";
import { type IShadingAttributesProperties, createShading } from "@file/shading";
import type { ITableStyleCellBorders } from "@file/table/table-cell/table-cell-components";
import { type ITableCellPropertiesOptionsBase, TableCellProperties } from "@file/table/table-cell/table-cell-properties";
import { type ITableCellSpacingProperties, createTableCellSpacing } from "@file/table/table-cell-spacing";
import { type ITableBordersOptions, TableBorders } from "@file/table/table-properties/table-borders";
import { type ITableCellMarginOptions, createTableCellMargin } from "@file/table/table-properties/table-cell-margin";
import { type ITableWidthProperties, createTableWidthElement } from "@file/table/table-width";
import { IgnoreIfEmptyXmlComponent, NextAttributeComponent, NumberValueElement, XmlComponent } from "@file/xml-components";

import { type IStyleOptions, Style } from "./style";

/**
 * The formatting of a table that a table style can give, named as the options of `Table` are.
 *
 * Word doesn't allow the others in a style, such as `width`, `layout` and `float`, so they are set on each `Table`
 * ([MS-OI29500 §17.7.6.4](https://learn.microsoft.com/en-us/openspecs/office_standards/ms-oi29500/9110e397-e8e2-4e23-af71-2fa84eab74f5)).
 */
export type ITableStylePropertiesOptions = {
    /**
     * How the table is lined up across the page (`w:jc`). A table can only be lined up at the start, center, end, left or
     * right (`ST_JcTable`), so the alignments of paragraphs, such as `JUSTIFIED`, aren't taken
     */
    readonly alignment?: (typeof AlignmentType)["START" | "CENTER" | "END" | "LEFT" | "RIGHT"];
    /** The space between the table's cells (`w:tblCellSpacing`) */
    readonly cellSpacing?: ITableCellSpacingProperties;
    /** How far the table is indented from the margin (`w:tblInd`) */
    readonly indent?: ITableWidthProperties;
    /**
     * The table's borders (`w:tblBorders`). Only the sides given are written. Word takes a style's borders as a whole, so
     * they replace all the borders of the style it is `basedOn`, and a side that isn't given has none. Without `borders`,
     * or with `borders` that give no side, the table has the borders of the style it is `basedOn`
     */
    readonly borders?: ITableBordersOptions;
    /** The shading behind the table's cells (`w:shd`) */
    readonly shading?: IShadingAttributesProperties;
    /** The margins of the table's cells, between their borders and their text (`w:tblCellMar`) */
    readonly margins?: ITableCellMarginOptions;
};

/** The part of a table each conditional format is for, named as Word's "Apply formatting to" list has them (`ST_TblStyleOverrideType`) */
const CONDITIONS = {
    firstRow: "firstRow",
    lastRow: "lastRow",
    firstColumn: "firstCol",
    lastColumn: "lastCol",
    oddRows: "band1Horz",
    evenRows: "band2Horz",
    oddColumns: "band1Vert",
    evenColumns: "band2Vert",
    topLeftCell: "nwCell",
    topRightCell: "neCell",
    bottomLeftCell: "swCell",
    bottomRightCell: "seCell",
} as const;

/** The formatting that a table style gives one part of a table, over the formatting it gives the whole table */
export type ITableStyleConditionalFormatOptions = {
    /** Paragraph properties of the paragraphs in the part */
    readonly paragraph?: IParagraphStylePropertiesOptions;
    /** Run properties of the text in the part */
    readonly run?: IRunStylePropertiesOptions;
    /**
     * Formatting of the part's cells. Word applies `margins` and `verticalAlign` to whole rows, even those of a column or a
     * corner cell ([MS-OI29500 §17.7.6.8](https://learn.microsoft.com/en-us/openspecs/office_standards/ms-oi29500/348cf5dd-492c-4e2b-9fe3-c4996f8c52e5))
     */
    readonly cell?: Pick<ITableCellPropertiesOptionsBase, "margins" | "shading" | "verticalAlign"> & {
        readonly borders?: ITableStyleCellBorders;
    };
};

/**
 * Options for creating a table style.
 *
 * @property id - Unique identifier for the table style, which a `Table` gives as its `style`
 * @property paragraph - Paragraph properties of the paragraphs in the table
 * @property run - Run properties of the text in the table
 * @property table - Formatting of the table, such as its borders and cell margins
 * @property conditionalFormats - Formatting of parts of the table, such as its first row or every other row
 */
export type ITableStyleOptions = {
    /** Unique identifier for the table style, which a `Table` gives as its `style` */
    readonly id: string;
    /** Paragraph properties of the paragraphs in the table (alignment, spacing, indentation, etc.) */
    readonly paragraph?: IParagraphStylePropertiesOptions;
    /** Run properties of the text in the table */
    readonly run?: IRunStylePropertiesOptions;
    /** Formatting of the table, such as its borders and cell margins */
    readonly table?: ITableStylePropertiesOptions;
    /** Formatting of parts of the table, such as its first row or every other row, which a `Table`'s `tableLook` turns on */
    readonly conditionalFormats?: Readonly<Partial<Record<keyof typeof CONDITIONS, ITableStyleConditionalFormatOptions>>>;
} & Omit<IStyleOptions, "next" | "link">;

/**
 * The table properties of a table style (`w:tblPr`), in the order of `CT_TblPrBase`, with only the elements Word allows
 * in a style.
 */
class TableStyleProperties extends IgnoreIfEmptyXmlComponent {
    public constructor(
        { alignment, cellSpacing, indent, borders, shading, margins }: ITableStylePropertiesOptions,
        { oddRows, evenRows, oddColumns, evenColumns }: NonNullable<ITableStyleOptions["conditionalFormats"]>,
    ) {
        super("w:tblPr");

        // Word only bands the rows and columns of a style that says how many are in a band
        if (oddRows || evenRows) {
            this.root.push(new NumberValueElement("w:tblStyleRowBandSize", 1));
        }

        if (oddColumns || evenColumns) {
            this.root.push(new NumberValueElement("w:tblStyleColBandSize", 1));
        }

        if (alignment) {
            this.root.push(createAlignment(alignment));
        }

        if (cellSpacing) {
            this.root.push(createTableCellSpacing(cellSpacing));
        }

        if (indent) {
            this.root.push(createTableWidthElement("w:tblInd", indent));
        }

        if (borders) {
            // A side that isn't given is left out rather than given a thin single line, as a table without a style has
            this.root.push(new TableBorders(borders, { fillMissingSides: false }));
        }

        if (shading) {
            this.root.push(createShading(shading));
        }

        if (margins) {
            const cellMargin = createTableCellMargin(margins);
            if (cellMargin) {
                this.root.push(cellMargin);
            }
        }
    }
}

/**
 * The formatting of one part of a table in a table style.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_TblStylePr">
 *   <xsd:sequence>
 *     <xsd:element name="pPr" type="CT_PPrGeneral" minOccurs="0"/>
 *     <xsd:element name="rPr" type="CT_RPr" minOccurs="0"/>
 *     <xsd:element name="tblPr" type="CT_TblPrBase" minOccurs="0"/>
 *     <xsd:element name="trPr" type="CT_TrPr" minOccurs="0" maxOccurs="1"/>
 *     <xsd:element name="tcPr" type="CT_TcPr" minOccurs="0" maxOccurs="1"/>
 *   </xsd:sequence>
 *   <xsd:attribute name="type" type="ST_TblStyleOverrideType" use="required"/>
 * </xsd:complexType>
 * ```
 */
class TableStyleConditionalFormat extends XmlComponent {
    public constructor(condition: keyof typeof CONDITIONS, { paragraph, run, cell = {} }: ITableStyleConditionalFormatOptions) {
        super("w:tblStylePr");
        this.root.push(
            new NextAttributeComponent({ type: { key: "w:type", value: CONDITIONS[condition] } }),
            new ParagraphProperties(paragraph, { implicitListParagraphStyle: false, inListOrder: false }),
            new RunProperties(run),
            new TableCellProperties(cell),
        );
    }
}

/**
 * Represents a table style in a WordprocessingML document.
 *
 * Table styles format whole tables: their borders, shading, cell margins and the text in them. A `Table` takes one by
 * giving its id as `style`, so the look of every table can be changed in one place, as Word's Table Design gallery does.
 * Base one on `TableNormal` to keep the cell margins Word gives the tables it makes: without it, Word gives cells none.
 *
 * Reference: ISO/IEC 29500-1, §17.7.6 (Table Styles)
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Style">
 *   <xsd:sequence>
 *     <!-- Style elements including pPr, rPr and tblPr -->
 *     <xsd:element name="pPr" type="CT_PPrGeneral" minOccurs="0" maxOccurs="1"/>
 *     <xsd:element name="rPr" type="CT_RPr" minOccurs="0" maxOccurs="1"/>
 *     <xsd:element name="tblPr" type="CT_TblPrBase" minOccurs="0" maxOccurs="1"/>
 *     <xsd:element name="tblStylePr" type="CT_TblStylePr" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 *   <xsd:attribute name="type" type="ST_StyleType" use="optional"/>
 *   <xsd:attribute name="styleId" type="s:ST_String" use="optional"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * // Word's Table Grid: thin single borders all round and between the cells
 * const border = { style: BorderStyle.SINGLE, size: 4, color: "auto" };
 * new StyleForTable({
 *   id: "TableGrid",
 *   name: "Table Grid",
 *   basedOn: "TableNormal",
 *   table: {
 *     borders: { top: border, left: border, bottom: border, right: border, insideHorizontal: border, insideVertical: border },
 *   },
 * });
 * ```
 */
export class StyleForTable extends Style {
    public constructor({ paragraph, run, table, conditionalFormats = {}, ...options }: ITableStyleOptions) {
        super({ type: "table", styleId: options.id }, options);

        // A style definition inherits through `basedOn`, so it must never carry the implicit `ListParagraph` reference.
        this.root.push(new ParagraphProperties(paragraph, { implicitListParagraphStyle: false, inListOrder: false }));
        this.root.push(new RunProperties(run));
        this.root.push(new TableStyleProperties(table ?? {}, conditionalFormats));

        for (const condition of Object.keys(CONDITIONS) as (keyof typeof CONDITIONS)[]) {
            const format = conditionalFormats[condition];
            if (format) {
                this.root.push(new TableStyleConditionalFormat(condition, format));
            }
        }
    }
}
