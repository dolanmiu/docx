/**
 * Table module for WordprocessingML documents.
 *
 * Reference: http://officeopenxml.com/WPtableGrid.php
 *
 * @module
 */
import { Body } from "@file/document/body/body";
import { FileChild } from "@file/file-child";
import { type IContext, type IXmlableObject, XmlComponent } from "@file/xml-components";
import { readNumberString } from "@util/values";

import { type AlignmentType, Paragraph } from "../paragraph";
import { DEFAULT_AVAILABLE_WIDTH, resolveColumnWidths, resolvePreferredWidth } from "./column-widths";
import { type ITableGridChangeOptions, TableGrid } from "./grid";
import { TableCell, VerticalMergeType } from "./table-cell";
import type { ITableCellSpacingProperties } from "./table-cell-spacing";
import {
    type ITableBordersOptions,
    type ITableFloatOptions,
    type ITablePropertiesChangeOptions,
    TableProperties,
} from "./table-properties";
import type { ITableCellMarginOptions } from "./table-properties/table-cell-margin";
import type { TableLayoutType } from "./table-properties/table-layout";
import type { ITableLookOptions } from "./table-properties/table-look";
import { TableRow } from "./table-row";
import type { ITableWidthProperties } from "./table-width";

/**
 * Options for creating a Table element.
 *
 * @see {@link Table}
 */
export type ITableOptions = {
    readonly rows: readonly TableRow[];
    /** Preferred width of the table. Defaults to auto. */
    readonly width?: ITableWidthProperties;
    /**
     * Widths of the grid columns (`w:tblGrid`) in twips (twentieths of a point).
     *
     * Word treats the grid as a hint and lays the table out from `width` and the cells'
     * widths, sizing columns whose cells have no width to their content, so each cell
     * without a `width` of its own is given the width of the columns it spans, scaled up
     * to the table's `width` when that is wider. Google Docs, Apple Pages and QuickLook
     * lay the table out from the grid alone and ignore percentage widths. When omitted, the grid is derived from `width`
     * and the cells' widths, resolved against the page (or, for nested tables, the
     * parent cell) when the document is packed, so the table renders the same in every
     * consumer. Supply explicit values to take full control of the grid.
     */
    readonly columnWidths?: readonly number[];
    readonly columnWidthsRevision?: ITableGridChangeOptions;
    readonly margins?: ITableCellMarginOptions;
    readonly indent?: ITableWidthProperties;
    readonly float?: ITableFloatOptions;
    readonly layout?: (typeof TableLayoutType)[keyof typeof TableLayoutType];
    /**
     * The id of a table style, such as one from `styles.tableStyles` or `externalStyles`, whose borders, shading and
     * margins the table takes.
     */
    readonly style?: string;
    /**
     * Borders of the table. Without a `style`, the sides not given are thin single lines. With a `style`, only the
     * sides given are written, and the rest come from the style.
     */
    readonly borders?: ITableBordersOptions;
    /**
     * How the table is lined up across the page (`w:jc`). A table can only be lined up at the start, center, end, left or
     * right (`ST_JcTable`). Paragraph alignments such as `JUSTIFIED` are ignored.
     */
    readonly alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    readonly visuallyRightToLeft?: boolean;
    readonly tableLook?: ITableLookOptions;
    readonly cellSpacing?: ITableCellSpacingProperties;
    /** A description of the table for screen readers, and a title, as Word's "Alt Text" in Table Properties */
    readonly altText?: { readonly description?: string; readonly title?: string };
    readonly revision?: ITablePropertiesChangeOptions;
};

type SavedWidths = Map<TableCell, XmlComponent | undefined>;

/**
 * Gives each cell without a width of its own the scaled width of its columns. While writing, take off and save
 * another table's width only the first time we see the cell, so we keep a width this table gives it.
 */
const setColumnWidths = (cells: readonly TableCell[], columnWidths: readonly number[], scale: number, saved?: SavedWidths): void => {
    let column = 0;
    for (const cell of cells) {
        const span = cell.options.columnSpan || 1;
        const spanned = columnWidths.slice(column, column + span);
        const cellWidth = Math.round(spanned.reduce((sum, columnWidth) => sum + columnWidth, 0) * scale);
        if (saved && !saved.has(cell)) {
            // A cell from an older copy of docx may not have this method.
            // eslint-disable-next-line functional/immutable-data
            saved.set(cell, cell.swapColumnWidth?.());
        }
        if (spanned.length === span && cellWidth > 0) {
            cell.setColumnWidth(cellWidth);
        }
        column += span;
    }
};

/**
 * A row as it is at one place in a table, with the cells the table adds to it below a cell with a `rowSpan`.
 *
 * The row can be in other tables too, or in the same one again, so it only holds those cells, and its cells only have the
 * widths of their columns here, while this reads or writes it. It isn't copied, as a copy of a row of a class that extends
 * `TableRow` wouldn't have the class's private fields.
 */
class RowInTable extends XmlComponent {
    private readonly row: { root: unknown[] } & Pick<
        TableRow,
        "addCellToColumnIndex" | "cells" | "columnIndexToRootIndex" | "prepForXml" | "writtenAs"
    >;
    /** What the table adds to the row here. The row's own cells aren't kept, so what is added to it later is written too */
    private readonly added: { readonly children: readonly unknown[]; readonly columnIndex: number }[] = [];
    private setWidths: (() => void) | undefined;
    /** Whether the row is being written at this place in the table */
    public isBeingWritten = false;

    public constructor(row: TableRow) {
        super("w:tr");
        this.row = row as unknown as RowInTable["row"];
    }

    public get cells(): readonly TableCell[] {
        // While being written, the row already holds its cells here, including any it adds as it is written
        return this.isBeingWritten ? this.row.cells : this.withCells(() => this.row.cells);
    }

    public addCellToColumnIndex(cell: TableCell, columnIndex: number): void {
        this.withCells(() => {
            const before = new Set(this.row.root);
            try {
                this.row.addCellToColumnIndex(cell, columnIndex);
            } finally {
                // A class that extends TableRow can add another cell in place of the one given, or fail after adding it. It
                // is only asked once, as it could add a new cell each time
                // eslint-disable-next-line functional/immutable-data
                this.added.push({ children: this.row.root.filter((child) => !before.has(child)), columnIndex });
            }
        });
    }

    public setColumnWidths(columnWidths: readonly number[], scale: number, saved?: SavedWidths): void {
        // eslint-disable-next-line functional/immutable-data
        this.setWidths = () => setColumnWidths(this.row.cells, columnWidths, scale);
        this.withCells(() => setColumnWidths(this.row.cells, columnWidths, scale, saved));
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        // eslint-disable-next-line functional/immutable-data
        this.isBeingWritten = true;
        try {
            return this.withCells(() => {
                // The cells have the widths of the last place they were given them for
                this.setWidths?.();
                const parts = this.row.writtenAs;
                // An array is written as each of its items
                return parts ? (parts.map((part) => part.prepForXml(context)) as unknown as IXmlableObject) : this.row.prepForXml(context);
            });
        } finally {
            // eslint-disable-next-line functional/immutable-data
            this.isBeingWritten = false;
        }
    }

    public isOf(row: TableRow): boolean {
        return (this.row as unknown) === row;
    }

    private withCells<T>(use: () => T): T {
        const { root } = this.row;
        try {
            for (const { children, columnIndex } of this.added) {
                root.splice(this.row.columnIndexToRootIndex(columnIndex, true), 0, ...children);
            }
            return use();
        } finally {
            // Only the table's cells are taken out, so the row keeps a cell its class adds as it is written. Its own array
            // is changed, rather than replaced, so this works for a frozen row too
            const own = this.row.root.filter((child) => !this.added.some(({ children }) => children.includes(child)));
            root.splice(0, root.length, ...own);
            // A class that extends TableRow can add a cell by giving the row a new array
            if (this.row.root !== root) {
                this.row.root = root;
            }
        }
    }
}

/**
 * Represents a table in a WordprocessingML document.
 *
 * A table is a set of paragraphs (and other block-level content) arranged in rows and columns.
 * Tables are used to organize content into a grid structure.
 *
 * Reference: http://officeopenxml.com/WPtable.php
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Tbl">
 *   <xsd:sequence>
 *     <xsd:group ref="EG_RangeMarkupElements" minOccurs="0" maxOccurs="unbounded"/>
 *     <xsd:element name="tblPr" type="CT_TblPr"/>
 *     <xsd:element name="tblGrid" type="CT_TblGrid"/>
 *     <xsd:group ref="EG_ContentRowContent" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new Table({
 *   rows: [
 *     new TableRow({
 *       children: [
 *         new TableCell({ children: [new Paragraph("Cell 1")] }),
 *         new TableCell({ children: [new Paragraph("Cell 2")] }),
 *       ],
 *     }),
 *   ],
 * });
 * ```
 */
export class Table extends FileChild {
    private readonly rows: readonly (TableRow | RowInTable)[];
    private readonly width: ITableWidthProperties;
    private readonly columnWidths: readonly number[] | undefined;
    private readonly columnWidthsRevision: ITableGridChangeOptions | undefined;
    /**
     * Grid column widths in twips: the explicit `columnWidths`, or the widths derived
     * from the table and cell widths (re-resolved against the actual page or parent
     * cell every time the table is serialized).
     */
    private resolvedColumnWidths: readonly number[];
    /** Factor by which `columnWidths` are scaled up when the table is wider than their sum. */
    private columnWidthScale = 1;

    public constructor({
        rows: givenRows,
        width,
        columnWidths,
        columnWidthsRevision,
        margins,
        indent,
        float,
        layout,
        style,
        borders,
        alignment,
        visuallyRightToLeft,
        tableLook,
        cellSpacing,
        altText,
        revision,
    }: ITableOptions) {
        super("w:tbl");

        const usedOnce = new Set<TableRow>();
        const usedAgain = new Set<TableRow>();
        for (const row of givenRows) {
            // eslint-disable-next-line functional/immutable-data
            (usedOnce.has(row) ? usedAgain : usedOnce).add(row);
        }
        const rows = givenRows.map((row): TableRow | RowInTable => (usedAgain.has(row) ? new RowInTable(row) : row));
        this.rows = rows;
        this.width = width ?? { size: 100 };
        // They are added up for the cells that span them, which strings would be joined by
        this.columnWidths = columnWidths?.map((columnWidth) => readNumberString(columnWidth));
        this.columnWidthsRevision = columnWidthsRevision;

        rows.forEach((row, rowIndex) => {
            if (rowIndex === rows.length - 1) {
                // don't process the end row
                return;
            }
            let columnIndex = 0;
            row.cells.forEach((cell) => {
                // Row Span has to be added in this method and not the constructor because it needs to know information about the column which happens after Table Cell construction
                // Row Span of 1 will crash word as it will add RESTART and not a corresponding CONTINUE
                if (cell.options.rowSpan && cell.options.rowSpan > 1) {
                    // The inserted cell is part of the merged cell, so it is formatted as the merged cell is, as Word
                    // writes the cells of a merge. Word sizes the rows below by its margins, and selecting the merged
                    // cell selects its paragraph too, which is aligned as the merged cell's last paragraph
                    const lastChild = cell.options.children[cell.options.children.length - 1];
                    const continueCell = new TableCell({
                        // the inserted CONTINUE cell has rowSpan, and will be handled when process the next row
                        rowSpan: cell.options.rowSpan - 1,
                        columnSpan: cell.options.columnSpan,
                        width: cell.options.width,
                        borders: cell.options.borders,
                        shading: cell.options.shading,
                        margins: cell.options.margins,
                        textDirection: cell.options.textDirection,
                        verticalAlign: cell.options.verticalAlign,
                        children: lastChild instanceof Paragraph ? [new Paragraph(lastChild.Alignment)] : [],
                        verticalMerge: VerticalMergeType.CONTINUE,
                    });
                    const rowBelow = rows[rowIndex + 1];
                    const rowInTable = rowBelow instanceof RowInTable ? rowBelow : new RowInTable(rowBelow);
                    rowInTable.addCellToColumnIndex(continueCell, columnIndex);
                    rows[rowIndex + 1] = rowInTable;
                }
                columnIndex += cell.options.columnSpan || 1;
            });
        });

        this.setCellWidths(DEFAULT_AVAILABLE_WIDTH);

        // The grid is derived here (against the default page) so that a table formatted
        // on its own is already sensible; it is re-resolved against the real page or
        // parent cell in prepForXml.
        this.resolvedColumnWidths =
            this.columnWidths ?? resolveColumnWidths({ rows, width: this.width, availableWidth: DEFAULT_AVAILABLE_WIDTH });

        this.root.push(
            new TableProperties({
                // Without a style, a table has thin single borders unless it is given others; with one, it has the style's
                borders: style ? borders : (borders ?? {}),
                width: this.width,
                indent,
                float,
                layout,
                style,
                alignment,
                cellMargin: margins,
                visuallyRightToLeft,
                tableLook,
                cellSpacing,
                altText,
                revision,
            }),
        );

        this.root.push(new TableGrid(this.resolvedColumnWidths, columnWidthsRevision));

        for (const row of rows) {
            this.root.push(row);
        }
    }

    /**
     * Widths of the grid columns in twips, as they will be written to `w:tblGrid`.
     *
     * These are the explicit `columnWidths` when given, otherwise the widths derived
     * from the table and cell widths. Derived widths are resolved against the page (or
     * the parent cell for nested tables) during serialization, so before that they
     * reflect the default page size.
     */
    public get ColumnWidths(): readonly number[] {
        return this.resolvedColumnWidths;
    }

    /**
     * Width in twips, according to the grid, of a cell in one of this table's rows. For a cell without a `width` of its
     * own, `columnWidths` narrower than the table are scaled up, as they are for the cells' widths.
     *
     * Used by nested tables to resolve their own widths against the cell they sit in.
     *
     * @param row - A row of this table
     * @param cell - A cell of that row
     * @returns The width of the grid columns the cell spans, or undefined if the cell cannot be located on the grid
     */
    public getCellWidth(row: TableRow, cell: TableCell): number | undefined {
        const cells = this.cellsAround(row, cell);
        const cellIndex = cells.indexOf(cell);
        if (cellIndex === -1) {
            return undefined;
        }

        const start = cells.slice(0, cellIndex).reduce((column, previous) => column + (previous.options.columnSpan || 1), 0);
        const span = cell.options.columnSpan || 1;
        const columns = this.resolvedColumnWidths.slice(start, start + span);
        if (columns.length === 0) {
            return undefined;
        }

        const width = columns.reduce((sum, columnWidth) => sum + columnWidth, 0);
        // As in setColumnWidths, only the columns of cells without a width of their own that fit on the grid are scaled
        return cell.options.width === undefined && columns.length === span ? width * this.columnWidthScale : width;
    }

    /** The cells of the row at the place in this table where it's being written, or the first place where it has the given cell. */
    private cellsAround(row: TableRow, cell: TableCell): readonly TableCell[] {
        const places = this.rows.filter((candidate) => candidate === row || (candidate instanceof RowInTable && candidate.isOf(row)));
        const written = places.filter((place) => place instanceof RowInTable && place.isBeingWritten);
        for (const { cells } of [...written, ...places]) {
            if (cells.includes(cell)) {
                return cells;
            }
        }
        return row.cells;
    }

    /**
     * Resolves derived grid column widths against the width actually available to the
     * table (the section's text width, or the parent cell for nested tables) before
     * serializing.
     */
    public prepForXml(context: IContext): IXmlableObject | undefined {
        const availableWidth = this.resolveAvailableWidth(context);
        if (this.columnWidths === undefined) {
            // eslint-disable-next-line functional/immutable-data
            this.resolvedColumnWidths = resolveColumnWidths({
                rows: this.rows,
                width: this.width,
                availableWidth,
            });
            const gridIndex = this.root.findIndex((component) => component instanceof TableGrid);
            this.root[gridIndex] = new TableGrid(this.resolvedColumnWidths, this.columnWidthsRevision);
        }

        const saved: SavedWidths = new Map();
        try {
            this.setCellWidths(availableWidth, saved);
            return super.prepForXml(context);
        } finally {
            for (const [cell, width] of saved) {
                cell.swapColumnWidth?.(width);
            }
        }
    }

    /**
     * Gives each cell without a width of its own the width of the `columnWidths` it spans, as Word sizes the columns of
     * cells without a width to their content, whatever the grid says. When the table's width is wider than the columns
     * add up to, they are scaled up to fill it, as Word and LibreOffice lay them out, so columns given as proportions
     * keep them. While writing, cells given no width lose any width from another table. It is put back afterwards
     * because the table around a nested table may still have to write the same row.
     */
    private setCellWidths(availableWidth: number, saved?: SavedWidths): void {
        if (this.columnWidths === undefined && !saved) {
            return;
        }
        const columnWidths = this.columnWidths ?? [];
        const total = columnWidths.reduce((sum, columnWidth) => sum + columnWidth, 0);
        const tableWidth = total > 0 ? (resolvePreferredWidth(this.width, availableWidth) ?? 0) : 0;
        const scale = total > 0 && tableWidth > total ? tableWidth / total : 1;
        // eslint-disable-next-line functional/immutable-data
        this.columnWidthScale = scale;
        for (const row of this.rows) {
            if (row instanceof RowInTable) {
                row.setColumnWidths(columnWidths, scale, saved);
            } else {
                setColumnWidths(row.cells, columnWidths, scale, saved);
            }
        }
    }

    /**
     * Finds the width in twips available to this table from the serialization context:
     * the parent cell for a nested table, otherwise the text width of the section the
     * table belongs to (the first section for headers, footers and other parts). Falls
     * back to the default page when the context carries no document.
     */
    private resolveAvailableWidth(context: IContext): number {
        const { stack }: { readonly stack: readonly unknown[] } = context;

        // Nested table: a table is a direct child of its cell, so the stack ends with
        // [..., parent Table, TableRow, TableCell]
        const cell = stack[stack.length - 1];
        const row = stack[stack.length - 2];
        const parentTable = stack[stack.length - 3];
        if (cell instanceof TableCell && row instanceof TableRow && parentTable instanceof Table) {
            const cellWidth = parentTable.getCellWidth(row, cell);
            if (cellWidth !== undefined) {
                return cellWidth;
            }
        }

        // Top-level table: the section is found through the body, using the body's direct
        // child that (transitively) contains this table. Headers, footers and other parts
        // are not on the body, so they resolve against the first section.
        const bodyIndex = stack.findIndex((component) => component instanceof Body);
        const documentBody = context.file?.Document?.View.Body;
        const section =
            bodyIndex >= 0
                ? (stack[bodyIndex] as Body).getSectionPropertiesFor((stack[bodyIndex + 1] as XmlComponent | undefined) ?? this)
                : documentBody?.getSectionPropertiesFor();

        return section?.AvailableTextWidth ?? DEFAULT_AVAILABLE_WIDTH;
    }
}
