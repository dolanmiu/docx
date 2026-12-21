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
import { type ITableCellSpacingProperties, createTableCellSpacing } from "@file/table/table-cell-spacing";
import { type ITableBordersOptions, TableBorders } from "@file/table/table-properties/table-borders";
import { type ITableCellMarginOptions, createTableCellMargin } from "@file/table/table-properties/table-cell-margin";
import { type ITableWidthProperties, createTableWidthElement } from "@file/table/table-width";
import { IgnoreIfEmptyXmlComponent } from "@file/xml-components";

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

/**
 * Options for creating a table style.
 *
 * @property id - Unique identifier for the table style, which a `Table` gives as its `style`
 * @property paragraph - Paragraph properties of the paragraphs in the table
 * @property run - Run properties of the text in the table
 * @property table - Formatting of the table, such as its borders and cell margins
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
} & Omit<IStyleOptions, "next" | "link">;

/**
 * The table properties of a table style (`w:tblPr`), in the order of `CT_TblPrBase`, with only the elements Word allows
 * in a style.
 */
class TableStyleProperties extends IgnoreIfEmptyXmlComponent {
    public constructor({ alignment, cellSpacing, indent, borders, shading, margins }: ITableStylePropertiesOptions) {
        super("w:tblPr");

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
    public constructor({ paragraph, run, table, ...options }: ITableStyleOptions) {
        super({ type: "table", styleId: options.id }, options);

        // A style definition inherits through `basedOn`, so it must never carry the implicit `ListParagraph` reference.
        this.root.push(new ParagraphProperties(paragraph, { implicitListParagraphStyle: false, inListOrder: false }));
        this.root.push(new RunProperties(run));
        this.root.push(new TableStyleProperties(table ?? {}));
    }
}
