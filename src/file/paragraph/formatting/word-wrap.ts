/**
 * Word wrap module for WordprocessingML documents.
 *
 * This module provides word wrap settings for paragraphs.
 *
 * Reference: http://officeopenxml.com/WPalignment.php
 *
 * @see http://officeopenxml.com/WPtableAlignment.php
 *
 * @module
 */
import { BuilderElement, OnOffElement, type XmlComponent } from "@file/xml-components";

/**
 * Creates word wrap settings element for a WordprocessingML document.
 *
 * The wordWrap element specifies whether lines break only between words. Off, they may also break inside the words of
 * East Asian runs.
 *
 * @param breakInsideWords - Whether lines may break inside words: `true` writes w:wordWrap off, as Word does, with
 * `w:val="0"`, and `false` writes it on, which keeps words whole where a style lets them break
 */
export const createWordWrap = (breakInsideWords: boolean): XmlComponent =>
    breakInsideWords
        ? new BuilderElement<{ readonly val: 0 }>({
              name: "w:wordWrap",
              attributes: {
                  val: { key: "w:val", value: 0 },
              },
          })
        : new OnOffElement("w:wordWrap");
