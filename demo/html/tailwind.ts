// A page styled with Tailwind CSS 4, with the style sheet Tailwind builds for it: its rules are in cascade layers,
// whose order decides which wins (#4055), its line heights are calc()s of numbers (#4071), and its sizes, spaces and
// colours are custom properties. Items of a flex container are paragraphs of their own (#4056). See docs/usage/html.md.

// cspell:ignore oklch
import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const page = `
<article class="font-sans text-base text-slate-700">
    <img src="logo.png" alt="The company's logo" class="mx-auto w-40">
    <h1 class="text-3xl font-bold tracking-tight text-slate-900 text-center">Version 3 is here</h1>
    <p class="text-sm text-slate-500 text-center">30 December 2026</p>
    <p class="mt-4 text-lg">Everything is faster, and there is a <strong class="text-blue-600">new editor</strong>, which works without a
    connection. This is what changed, and what to do before you update.</p>
    <blockquote class="quote mt-4 text-blue-600">We rebuilt it from the ground up, and it shows.</blockquote>
    <h2 class="mt-8 text-xl font-semibold text-slate-900">In numbers</h2>
    <div class="flex justify-between">
        <span class="text-2xl font-bold text-blue-600">2.4× faster</span>
        <span class="text-2xl font-bold text-blue-600">38% smaller</span>
    </div>
    <h2 class="mt-8 text-xl font-semibold text-slate-900">Before you update</h2>
    <ul class="list-disc pl-6 leading-relaxed">
        <li>Save your work, as the first start takes a minute.</li>
        <li>Update your plugins. <span class="font-mono text-sm bg-slate-100">plugins --update</span> does it for you.</li>
    </ul>
    <p class="mt-4 p-4 bg-slate-100 text-xs uppercase tracking-wide">Version 2 is supported until June</p>
</article>
`;

// What Tailwind 4 writes for the classes above, in a style sheet of its own
const stylesheet = `
@layer theme, base, components, utilities;
@layer theme {
    :root, :host {
        --font-sans: Arial, sans-serif;
        --font-mono: "Courier New", monospace;
        --color-blue-600: oklch(54.6% .245 262.881);
        --color-slate-100: oklch(96.8% .007 247.896);
        --color-slate-500: oklch(55.4% .046 257.417);
        --color-slate-700: oklch(37.2% .044 257.287);
        --color-slate-900: oklch(20.8% .042 265.755);
        --spacing: .25rem;
        --text-xs: .75rem;
        --text-xs--line-height: calc(1 / .75);
        --text-sm: .875rem;
        --text-sm--line-height: calc(1.25 / .875);
        --text-base: 1rem;
        --text-base--line-height: calc(1.5 / 1);
        --text-lg: 1.125rem;
        --text-lg--line-height: calc(1.75 / 1.125);
        --text-xl: 1.25rem;
        --text-xl--line-height: calc(1.75 / 1.25);
        --text-2xl: 1.5rem;
        --text-2xl--line-height: calc(2 / 1.5);
        --text-3xl: 1.875rem;
        --text-3xl--line-height: calc(2.25 / 1.875);
    }
}
@layer base {
    *, ::after, ::before { box-sizing: border-box; border: 0 solid; margin: 0; padding: 0 }
    h1, h2, h3, h4, h5, h6 { font-size: inherit; font-weight: inherit }
    ol, ul, menu { list-style: none }
    img, svg, video { vertical-align: middle; display: block }
    img, video { max-width: 100%; height: auto }
}
@layer components {
    /* More specific than .text-blue-600, which still wins, as its layer comes later */
    blockquote.quote { border-left: 4px solid var(--color-blue-600); padding-left: calc(var(--spacing) * 4); color: var(--color-slate-500); font-style: italic }
}
@layer utilities {
    .mx-auto { margin-inline: auto }
    .mt-4 { margin-top: calc(var(--spacing) * 4) }
    .mt-8 { margin-top: calc(var(--spacing) * 8) }
    .flex { display: flex }
    .w-40 { width: calc(var(--spacing) * 40) }
    .list-disc { list-style-type: disc }
    .justify-between { justify-content: space-between }
    .bg-slate-100 { background-color: var(--color-slate-100) }
    .p-4 { padding: calc(var(--spacing) * 4) }
    .pl-6 { padding-left: calc(var(--spacing) * 6) }
    .text-center { text-align: center }
    .font-mono { font-family: var(--font-mono) }
    .font-sans { font-family: var(--font-sans) }
    .text-2xl { font-size: var(--text-2xl); line-height: var(--tw-leading, var(--text-2xl--line-height)) }
    .text-3xl { font-size: var(--text-3xl); line-height: var(--tw-leading, var(--text-3xl--line-height)) }
    .text-base { font-size: var(--text-base); line-height: var(--tw-leading, var(--text-base--line-height)) }
    .text-lg { font-size: var(--text-lg); line-height: var(--tw-leading, var(--text-lg--line-height)) }
    .text-sm { font-size: var(--text-sm); line-height: var(--tw-leading, var(--text-sm--line-height)) }
    .text-xl { font-size: var(--text-xl); line-height: var(--tw-leading, var(--text-xl--line-height)) }
    .text-xs { font-size: var(--text-xs); line-height: var(--tw-leading, var(--text-xs--line-height)) }
    .leading-relaxed { --tw-leading: 1.625; line-height: 1.625 }
    .font-bold { font-weight: 700 }
    .font-semibold { font-weight: 600 }
    .tracking-tight { letter-spacing: -.025em }
    .tracking-wide { letter-spacing: .025em }
    .text-blue-600 { color: var(--color-blue-600) }
    .text-slate-500 { color: var(--color-slate-500) }
    .text-slate-700 { color: var(--color-slate-700) }
    .text-slate-900 { color: var(--color-slate-900) }
    .uppercase { text-transform: uppercase }
}
`;

const doc = new Document({
    sections: [{ children: htmlToContent(page, { stylesheet, images: { "logo.png": fs.readFileSync("./demo/assets/html/logo.png") } }) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
