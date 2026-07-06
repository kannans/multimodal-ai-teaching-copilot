on run argv
	set docPosix to item 1 of argv
	set pdfPosix to item 2 of argv
	tell application "Microsoft Word"
		activate
		open file name docPosix
		set vb to "Dim d As Document" & return & ¬
			"Set d = ActiveDocument" & return & ¬
			"d.Fields.Update" & return & ¬
			"On Error Resume Next" & return & ¬
			"d.TablesOfContents(1).Update" & return & ¬
			"On Error GoTo 0" & return & ¬
			"d.ExportAsFixedFormat OutputFileName:=\"" & pdfPosix & "\", ExportFormat:=17" & return & ¬
			"d.Close SaveChanges:=False"
		do Visual Basic vb
	end tell
end run
