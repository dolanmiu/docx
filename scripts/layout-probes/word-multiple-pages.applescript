-- Reads where Word lays out each paragraph of one of word-multiple-pages.ts's documents, open in Word, named by the first
-- argument: its first 20 characters, its page number, where its first character is across and down the page, in points
-- from the page's top left corner, and its page in the document, a line each, separated by tabs. Then the number of pages.
--
-- Usage: osascript scripts/layout-probes/word-multiple-pages.applescript word-multiple-pages-mirror.docx
on run argv
    set out to ""
    tell application "Microsoft Word"
        set d to document (item 1 of argv)
        set n to count of paragraphs of d
        repeat with i from 1 to n
            set r to text object of paragraph i of d
            set t to content of r
            if length of t > 20 then set t to text 1 thru 20 of t
            set rs to create range d start (start of content of r) end (start of content of r)
            set pg to get range information rs information type active end adjusted page number
            set x to get range information rs information type horizontal position relative to page
            set y to get range information rs information type vertical position relative to page
            set ph to get range information rs information type active end page number
            set out to out & t & tab & pg & tab & x & tab & y & tab & ph & linefeed
        end repeat
        set out to out & "pages" & tab & (get range information (text object of d) information type number of pages in document) & linefeed
    end tell
    return out
end run
