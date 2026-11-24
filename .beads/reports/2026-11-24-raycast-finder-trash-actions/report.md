# Native Trash Actions in the Installed Mac App

The installed extension moved **tockteam-trash-current-v1.txt** using the current Raycast action and **tockteam-trash-legacy-v1.txt** using the legacy action. Each callback acknowledged its target. After each move the verifier checked the three original paths. The third test file stayed in place with its original identity and contents. [Move results](proof.json)

The five-minute Finder checkpoint expired before a restoration was confirmed. At shutdown both moved files were absent from their original paths. The three-file API batch never started. The supervisor stopped the app and removed its temporary installation. It kept the original test folder so Finder’s **Put Back** can still restore both files. [Recorded session](evidence/native-session.json) · [Original-path check](evidence/terminal-and-origins.json)

After the operator reported using **Put Back**, the verifier checked the original folder twice. At 3:56 p.m. Shanghai time on November 24, macOS located both original file IDs in Trash with their original names. The batch file was still in the test folder. The three-file check is waiting for the first two files to return. [File location check](evidence/original-file-locations.json)
