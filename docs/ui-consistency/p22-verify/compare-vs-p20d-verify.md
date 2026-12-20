# UI matrix compare: p20d-verify vs p22-verify

- identical: 58  |  different: 10  |  different but non-deterministic: 1

| page | non-det | differences |
|---|---|---|
| projectView@1440x900 |  | screenshot differs |
| usersAssign@1440x900 |  | screenshot differs |
| eventviewer@1440x900 | yes | screenshot differs; inlineStyles: 4044 -> 4045 |
| reqOverview@1440x900 |  | screenshot differs |
| metricsDash@1440x900 |  | screenshot differs |
| buildEdit_create@1440x900 |  | screenshot differs |
| userInfo@1440x900 |  | screenshot differs |
| resultsGeneral@1440x900 |  | screenshot differs; phpError: false -> true |
| attachmentdelete@1440x900 |  | screenshot differs; phpError: true -> false; unclassedButtons: 0 -> 1; inlineStyles: 0 -> 2; console errors: 0 -> 1 |
| execNotes_exec@1440x900 |  | screenshot differs; phpError: true -> false; unclassedButtons: 0 -> 2; inlineStyles: 0 -> 6 |
| pluginView@1440x900 |  | screenshot differs |
