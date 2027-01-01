-- cspell:ignore osascript
-- Reads the list number Word writes for each paragraph of word-custom-numbers.docx, open in Word as its active
-- document: its text, a tab and its number, a line each.
--
-- Usage: osascript scripts/layout-probes/word-custom-numbers.applescript > word-custom-numbers.tsv
on run argv
    set out to ""
    tell application "Microsoft Word"
        set d to active document
        repeat with i from 1 to count of paragraphs of d
            set r to text object of paragraph i of d
            set t to content of r
            if length of t > 1 then set t to text 1 thru -2 of t
            set out to out & t & tab & (list string of list format of r) & linefeed
        end repeat
    end tell
    return out
end run
