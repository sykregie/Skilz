# Generate docs/demo.gif with Charmbracelet VHS: https://github.com/charmbracelet/vhs
# Usage: vhs docs/demo.tape

Output docs/demo.gif
Set Shell "bash"
Set FontSize 15
Set Width 960
Set Height 560
Set Theme "Catppuccin Mocha"
Set Padding 20

Type "skilz search -r video-editor"
Enter
Sleep 2.5s

Type "skilz info free-ai-video-guide"
Enter
Sleep 2.5s

Type "skilz add minimal-starter --offline"
Enter
Sleep 2.5s
