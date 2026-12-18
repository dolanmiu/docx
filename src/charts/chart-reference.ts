/**
 * Elements that refer to a part of the package, and add it to the package when they are written.
 *
 * @module
 */
import { BuilderElement, type IContext, type IXmlableObject, type PackagePart, XmlComponent } from "docx";

/**
 * An element that refers to a part of the package by its relationship id (`r:id`), and adds the part, and the
 * relationship to it, when it is written: a chart in the document (`c:chart`), or the workbook of a chart
 * (`c:externalData`).
 */
export class PartReference extends XmlComponent {
    private readonly namespaces: Readonly<Record<string, string>>;
    private readonly children: readonly XmlComponent[];

    public constructor(
        name: string,
        private readonly part: PackagePart,
        {
            namespaces = {},
            children = [],
        }: { readonly namespaces?: Readonly<Record<string, string>>; readonly children?: readonly XmlComponent[] } = {},
    ) {
        super(name);
        this.namespaces = namespaces;
        this.children = children;
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        // The id is the one the part has in the package being written, so it is only known now: a chart that fills in a
        // document patchDocument filled in before is related by a new id there
        const id = this.part.addTo(context);
        return new BuilderElement<Record<string, string>>({
            name: this.rootKey,
            attributes: {
                ...Object.fromEntries(
                    Object.entries(this.namespaces).map(([prefix, uri]) => [prefix, { key: `xmlns:${prefix}`, value: uri }]),
                ),
                id: { key: "r:id", value: id },
            },
            children: this.children,
        }).prepForXml(context);
    }
}
