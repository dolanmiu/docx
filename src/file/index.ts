/**
 * File components module for WordprocessingML documents.
 *
 * This module exports all the building blocks needed to create DOCX documents,
 * including paragraphs, tables, styles, numbering, headers/footers, and more.
 *
 * The main `File` class (exported as `Document` from the root) coordinates all
 * these components to produce a complete OOXML document.
 *
 * @module
 */

export * from "./paragraph";
export * from "./table";
export * from "./file";
export * from "./file-child";
export * from "./numbering";
export * from "./media";
export * from "./drawing";
export * from "./document";
export * from "./shading";
export * from "./styles";
export * from "./table-of-contents";
export * from "./xml-components";
export * from "./header-wrapper";
export * from "./footer-wrapper";
export * from "./header";
export * from "./footnotes";
export * from "./endnotes";
export * from "./track-revision";
export * from "./shared";
export * from "./border";
export * from "./vertical-align";
export * from "./checkbox";
export * from "./content-control";
export * from "./fonts";
export * from "./textbox";
export * from "./theme";
export * from "./document-macros";
export * from "./document-bibliography";
// Parts that drawings add to the package when it is written, such as docx/charts' charts
export * from "./package-part";
export { type OleObjectRelationshipType, type RelationshipType } from "./relationships/relationship/relationship";
// The VML shape that text boxes are drawn with, which docx/watermarks uses too
export { type IVmlShapeOptions, type LengthUnit, type VmlShapeStyle, createVmlShape } from "./vml";
export { type IPropertiesOptions } from "./core-properties";
export { CharacterSpacingControlType } from "./settings/character-spacing-control";
export { DocumentProtectionType, type IDocumentProtectionOptions } from "./settings/document-protection";
export { type IMultiplePagesOptions, MultiplePagesType } from "./settings/multiple-pages";
export { type Zoom, ZoomType } from "./settings/zoom";
